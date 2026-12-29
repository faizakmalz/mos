/**
 * Playwright E2E tests for Notes & Docs frontend flows.
 * Requires .env.test (see .env.test.example).
 * Run: node scripts/e2e-ui-tests.js   (from apps/web so playwright resolves;
 *   defaults to Playwright's bundled Chromium, override with E2E_BROWSER_CHANNEL=msedge)
 */
const path = require('path')
const fs = require('fs')
const cfg = require('./test-env.cjs')

const WEB = cfg.web
const API = cfg.base
const WS = cfg.workspaceId
const PROJECT = cfg.projectId
const EMAIL = cfg.user1.email
const PASSWORD = cfg.password

let passed = 0, failed = 0
const failures = []
function ok(name, cond, detail) {
  cond ? passed++ : failed++
  if (!cond) failures.push(name + ' :: ' + (detail || ''))
  console.log('  ' + (cond ? 'PASS' : 'FAIL') + ' ' + name + (cond ? '' : ' ' + (detail || '')))
}

async function apiLogin() {
  const r = await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: EMAIL, password: PASSWORD }) })
  return (await r.json()).data.tokens.accessToken
}
function ah(token) { return { Authorization: 'Bearer ' + token, 'X-Workspace-ID': WS } }
async function apiGet(token, url) {
  const r = await fetch(API + url, { headers: ah(token) })
  return (await r.json()).data
}
async function apiDelete(token, kind, id) {
  await fetch(API + '/' + kind + '/' + id, { method: 'DELETE', headers: ah(token) })
}
async function makeRealDocx(title, text) {
  const docx = require(path.join(__dirname, '..', 'node_modules', 'docx', 'build', 'index.cjs'))
  const { Document, Packer, Paragraph, TextRun } = docx
  const heading = docx.HeadingLevel || (docx.default && docx.default.HeadingLevel)
  const H = heading ? { heading: heading.HEADING_1 } : {}
  const doc = new Document({ sections: [{ children: [
    new Paragraph(Object.assign({}, H, { children: [new TextRun(title)] })),
    new Paragraph({ children: [new TextRun(text)] }),
  ] }] })
  return Packer.toBuffer(doc)
}

/**
 * Polls until the note has both the expected title and body on the server.
 *
 * The editor saves on a debounce (400ms title / 600ms body), so closing the sheet
 * on a fixed timer can beat the flush. Returns the persisted note, or null.
 */
async function waitForNotePersisted(token, title, bodyText, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const list = await apiGet(token, '/notes?scope=workspace')
    const hit = list.find(function (n) { return n.title === title })
    if (hit && JSON.stringify(hit.content || []).indexOf(bodyText) >= 0) return hit
    await new Promise(function (r) { setTimeout(r, 400) })
  }
  return null
}

async function main() {
  const token = await apiLogin()

  const uploadPath = path.join(process.env.TEMP || '/tmp', 'e2e-upload-' + Date.now() + '.docx')
  fs.writeFileSync(uploadPath, await makeRealDocx('E2E Upload Doc', 'This paragraph came from a real uploaded file.'))

  const richPath = path.join(process.env.TEMP || '/tmp', 'e2e-rich-' + Date.now() + '.docx')
  const docx2 = require(path.join(__dirname, '..', 'node_modules', 'docx', 'build', 'index.cjs'))
  const { Document: D2, Packer: P2, Paragraph: P2P, TextRun: TR2, Header: H2, Footer: F2 } = docx2
  const HL = docx2.HeadingLevel || (docx2.default && docx2.default.HeadingLevel)
  const richDoc = new D2({ sections: [{
    headers: { default: new H2({ children: [new P2P('Corporate Header E2E')] }) },
    footers: { default: new F2({ children: [new P2P('Confidential Footer E2E')] }) },
    children: [
      new P2P({ heading: HL ? HL.HEADING_1 : undefined, children: [new TR2('Rich Heading')] }),
      new P2P({ children: [new TR2({ text: 'Bold text', bold: true }), new TR2(' and '), new TR2({ text: 'italic', italics: true })] }),
      new P2P({ children: [new TR2('Third paragraph with numbers: 12345')] }),
    ],
  }] })
  fs.writeFileSync(richPath, await P2.toBuffer(richDoc))

  let r = await fetch(API + '/docs', { method: 'POST', headers: Object.assign({}, ah(token), { 'Content-Type': 'application/json' }), body: JSON.stringify({ title: 'E2E UI Xlsx', type: 'xlsx' }) })
  const seedXlsx = (await r.json()).data
  const xlsxBytes = Buffer.from(await (await fetch(API + '/docs/' + seedXlsx.id + '/download', { headers: ah(token) })).arrayBuffer())
  const blankXlsxPath = path.join(process.env.TEMP || '/tmp', 'e2e-sheet-' + Date.now() + '.xlsx')
  fs.writeFileSync(blankXlsxPath, xlsxBytes)
  await apiDelete(token, 'docs', seedXlsx.id)

  const { chromium } = require('playwright')
  // The channel is overridable because the previous hard-coded `msedge` only exists
  // on machines with Edge installed, which made the suite unrunnable on Linux and
  // in CI. Empty E2E_BROWSER_CHANNEL uses Playwright's bundled Chromium.
  const channel = process.env.E2E_BROWSER_CHANNEL || undefined
  const browser = await chromium.launch({ channel, headless: true })
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await ctx.newPage()
  // Generous default: against `next dev` each route compiles on demand and the
  // Univer bundle is large, so a cold first navigation can exceed 20s. Override
  // with E2E_TIMEOUT_MS when running against a production build.
  page.setDefaultTimeout(parseInt(process.env.E2E_TIMEOUT_MS || '60000', 10))

  await page.addInitScript(function(wsid) { try { localStorage.setItem('mos_workspace_id', wsid) } catch(e) {} }, WS)

  const createdDocIds = []
  const createdNoteIds = []

  try {
    console.log('== LOGIN ==')
    await page.goto(WEB + '/login')
    await page.fill('#email', EMAIL)
    await page.fill('#password', PASSWORD)
    await page.click('button[type="submit"]')
    await page.waitForURL(/dashboard/, { timeout: 30000 }).catch(function() {})
    ok('login lands on dashboard/app', !page.url().includes('/login'), page.url())

    console.log('== DOCS: create & edit docx ==')
    await page.goto(WEB + '/docs')
    await page.waitForSelector('text=Documents in this workspace')

    await page.click('button:has-text("New Document")')
    await page.locator('button', { hasText: 'Create' }).last().click()
    await page.waitForURL(/\/docs\/[0-9a-f-]+/i, { timeout: 20000 })
    await page.waitForSelector('input[placeholder="Document title"]')
    ok('full-page editor opens after create', true)

    var titleInput = page.locator('input[placeholder="Document title"]')
    var newTitle = 'E2E Docx ' + Date.now()
    await titleInput.fill(newTitle)

    // Verify clicking anywhere on blank A4 paper focuses editor with no blue ring container
    var paperBox = await page.locator('.mos-doc-paper').boundingBox()
    await page.mouse.click(paperBox.x + 20, paperBox.y + 420)
    var focusInfo = await page.evaluate(function() {
      var pm = document.querySelector('.mos-doc-paper .ProseMirror')
      var st = pm ? window.getComputedStyle(pm) : null
      return {
        focused: !!pm && (document.activeElement === pm || pm.contains(document.activeElement)),
        outlineStyle: st ? st.outlineStyle : null,
        boxShadow: st ? st.boxShadow : null,
      }
    })
    ok(
      'clicking empty paper area focuses editor without blue focus ring',
      focusInfo.focused && (focusInfo.boxShadow === 'none' || !focusInfo.boxShadow),
      JSON.stringify(focusInfo),
    )

    await page.click('.ProseMirror')
    await page.keyboard.type('Hello from Playwright E2E editing session.')
    // Insert PageBreak (Ctrl+Enter) and verify page 2 spawns visually
    await page.keyboard.press('Control+Enter')
    await page.keyboard.type('Second page paragraph.')
    await page.waitForSelector('text=Halaman 2 dari 2', { timeout: 10000 })
    ok('inserting page break spawns Page 2 sheet cleanly', true)

    // Edit document header & verify OOXML header syncs on save
    await page.locator('button[title="Klik untuk edit Header dokumen"]').first().click()
    await page.locator('input[aria-label="Header dokumen"]').first().fill('PT Acme Indonesia')
    await page.locator('button:has-text("Selesai")').first().click()

    // Insert 120x80 PNG via DataTransfer paste and verify Wrap Kiri (float left) works
    await page.evaluate(async function() {
      var pm = document.querySelector('.mos-doc-paper .ProseMirror')
      if (!pm) return
      var canvas = document.createElement('canvas')
      canvas.width = 120
      canvas.height = 80
      var ctx = canvas.getContext('2d')
      ctx.fillStyle = '#4F46E5'
      ctx.fillRect(0, 0, 120, 80)
      var blob = await new Promise(function(res) { canvas.toBlob(res, 'image/png') })
      var file = new File([blob], 'sample.png', { type: 'image/png' })
      var dt = new DataTransfer()
      dt.items.add(file)
      pm.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
    })
    await page.waitForSelector('.mos-doc-paper figure img', { timeout: 10000 })
    await page.locator('.mos-doc-paper figure img').first().click()
    await page.locator('button:has-text("Wrap Kiri")').first().click()
    var wrapFloat = await page.evaluate(function() {
      var fig = document.querySelector('.mos-doc-paper figure[data-wrap-mode="wrap-left"]')
      return fig ? window.getComputedStyle(fig).float : null
    })
    ok('image Wrap Kiri applies float left for text wrapping', wrapFloat === 'left', String(wrapFloat))

    await page.locator('button:has-text("Di Belakang Teks")').first().click()
    var behindLayer = await page.evaluate(function() {
      var fig = document.querySelector('.mos-doc-paper figure[data-wrap-mode="behind-text"]')
      var img = fig ? fig.querySelector('img') : null
      var p = document.querySelector('.mos-doc-paper .ProseMirror > p')
      return fig && img && p
        ? {
            imgZ: Number(window.getComputedStyle(img).zIndex),
            pZ: Number(window.getComputedStyle(p).zIndex),
            figH: fig.getBoundingClientRect().height,
          }
        : null
    })
    ok(
      'image Behind Text layers below text with zero flow height',
      !!behindLayer && behindLayer.figH === 0 && behindLayer.imgZ < behindLayer.pZ,
      JSON.stringify(behindLayer),
    )

    await page.locator('button:has-text("Di Depan Teks")').first().click()
    var inFrontLayer = await page.evaluate(function() {
      var img = document.querySelector('.mos-doc-paper figure[data-wrap-mode="in-front"] img')
      var p = document.querySelector('.mos-doc-paper .ProseMirror > p')
      return img && p
        ? { imgZ: Number(window.getComputedStyle(img).zIndex), pZ: Number(window.getComputedStyle(p).zIndex) }
        : null
    })
    ok(
      'image In Front of Text layers above text',
      !!inFrontLayer && inFrontLayer.imgZ > inFrontLayer.pZ,
      JSON.stringify(inFrontLayer),
    )

    // Restore Wrap Kiri before saving so wrapSquare assertion stays covered too
    await page.locator('button:has-text("Wrap Kiri")').first().click()
    await page.waitForTimeout(450)

    // Verify local-first browser draft survives reload before manual server Save
    await page.reload()
    await page.waitForSelector('input[placeholder="Document title"]')
    await page.locator('.ProseMirror', { hasText: 'Playwright E2E' }).first().waitFor({ timeout: 20000 })
    var restoredTitle = await page.locator('input[placeholder="Document title"]').inputValue()
    ok('local browser draft survives reload before save', restoredTitle === newTitle, 'got "' + restoredTitle + '"')

    // Manual Save to API
    await page.click('button[aria-label="Simpan dokumen"]')
    await page.waitForSelector('text=Tersimpan ke server', { timeout: 20000 })
    ok('manual save commits doc to server', true)

    await page.click('button[aria-label="Kembali ke daftar dokumen"]')
    await page.waitForURL(/\/docs$/, { timeout: 15000 })

    var row = page.locator('div.group', { hasText: newTitle }).first()
    await row.waitFor()
    ok('doc appears in list after edit', await row.isVisible())

    await row.click()
    await page.waitForURL(/\/docs\/[0-9a-f-]+/i, { timeout: 20000 })
    await page.waitForSelector('input[placeholder="Document title"]')
    var tv = await page.locator('input[placeholder="Document title"]').inputValue()
    ok('title persisted in editor', tv === newTitle, 'got "' + tv + '"')
    var bodyOk = true, bodyText = ''
    try {
      await page.locator('.ProseMirror', { hasText: 'Playwright E2E' }).first().waitFor({ timeout: 25000 })
      bodyText = await page.locator('.ProseMirror').innerText()
    } catch(e) {
      bodyOk = false
      bodyText = await page.locator('.ProseMirror').innerText().catch(function() { return '<none>' })
    }
    ok('content persisted in editor', bodyOk && bodyText.indexOf('Playwright E2E') >= 0, JSON.stringify(bodyText.slice(0, 80)))

    var docsList = await apiGet(token, '/docs?scope=workspace')
    var mine = docsList.find(function(d) { return d.title === newTitle })
    createdDocIds.push(mine.id)

    // Verify downloaded .docx binary actually embeds the edited text
    var docxBuf = Buffer.from(await (await fetch(API + '/docs/' + mine.id + '/download', { headers: ah(token) })).arrayBuffer())
    var fflateDocx = require(path.join(__dirname, '..', 'node_modules', 'fflate'))
    var docxXml = ''
    var headerXml = ''
    try {
      var uzip = fflateDocx.unzipSync(docxBuf)
      docxXml = Buffer.from(uzip['word/document.xml'] || []).toString('utf8')
      headerXml = Object.keys(uzip).filter(function(k) { return /word\/header.*\.xml$/.test(k) }).map(function(k) { return Buffer.from(uzip[k]).toString('utf8') }).join('')
    } catch(e) {}
    ok('downloaded .docx binary syncs edited content', docxXml.indexOf('Playwright E2E editing session') >= 0)
    ok('downloaded .docx binary syncs header xml', headerXml.indexOf('PT Acme Indonesia') >= 0)
    ok('downloaded .docx binary syncs wrapped image wrapSquare', docxXml.indexOf('wrapSquare') >= 0)

    console.log('== DOCS: pin/unpin ==')
    await page.click('button[aria-label="Kembali ke daftar dokumen"]')
    await page.waitForURL(/\/docs$/, { timeout: 15000 })
    row = page.locator('div.group', { hasText: newTitle }).first()
    await row.waitFor()
    await row.hover()
    await row.locator('[title="Pin"]').click()
    await row.locator('text=Pinned').first().waitFor()
    ok('Pinned badge shows in list', true)
    var pinnedNow = await apiGet(token, '/docs?scope=workspace&pinned=true')
    ok('pinned filter contains doc (server)', pinnedNow.some(function(d) { return d.id === mine.id }))
    await row.hover()
    await row.locator('[title="Unpin"]').click()
    await row.locator('text=Pinned').first().waitFor({ state: 'detached' })
    ok('unpin removes badge', true)

    console.log('== DOCS: archive ==')
    await row.hover()
    await row.locator('[title="Archive"]').click()
    await row.waitFor({ state: 'detached' })
    ok('archived doc leaves active list', true)
    var active = await apiGet(token, '/docs?scope=workspace&archived=false')
    ok('active list excludes archived (server)', !active.some(function(d) { return d.id === mine.id }))

    console.log('== DOCS: upload docx -> editable content ==')
    await page.setInputFiles('input[type="file"]', uploadPath)
    var upRow = page.locator('div.group', { hasText: /e2e-upload-\d+/ }).first()
    await upRow.waitFor()
    ok('uploaded docx appears in list', true)
    var upDocs = await apiGet(token, '/docs?scope=workspace')
    var upDoc = upDocs.filter(function(d) { return d.title.startsWith('e2e-upload-') }).sort(function(a, b) { return (b.createdAt || '').localeCompare(a.createdAt || '') })[0]
    createdDocIds.push(upDoc.id)
    await upRow.click()
    await page.waitForSelector('.ProseMirror')
    await page.waitForFunction(function() {
      var el = document.querySelector('.ProseMirror')
      return el && el.textContent.indexOf('real uploaded file') >= 0
    }, undefined, { timeout: 15000 })
    ok('mammoth conversion renders uploaded content in editor', true)
    await page.click('button[aria-label="Kembali ke daftar dokumen"]')
    await page.waitForURL(/\/docs$/, { timeout: 15000 })

    console.log('== DOCS: rich docx preview ==')
    await page.setInputFiles('input[type="file"]', richPath)
    var richRow = page.locator('div.group', { hasText: /e2e-rich-\d+/ }).first()
    await richRow.waitFor()
    ok('rich docx appears in list', true)
    var richDocsList = await apiGet(token, '/docs?scope=workspace')
    var richDocEntry = richDocsList.filter(function(d) { return d.title.startsWith('e2e-rich-') }).sort(function(a, b) { return (b.createdAt || '').localeCompare(a.createdAt || '') })[0]
    createdDocIds.push(richDocEntry.id)
    await richRow.click()
    await page.waitForSelector('.ProseMirror')
    await page.waitForFunction(function() {
      var el = document.querySelector('.ProseMirror')
      return el && (el.textContent.indexOf('Rich Heading') >= 0 || el.textContent.indexOf('Bold text') >= 0)
    }, undefined, { timeout: 15000 })
    var richText = await page.locator('.ProseMirror').innerText()
    ok('rich docx renders heading', richText.indexOf('Rich Heading') >= 0)
    ok('rich docx renders bold/italic text', richText.indexOf('Bold text') >= 0)
    var hasUploadedHeader = await page.locator('text=Corporate Header E2E').first().isVisible().catch(function() { return false })
    var hasUploadedFooter = await page.locator('text=Confidential Footer E2E').first().isVisible().catch(function() { return false })
    ok('uploaded .docx header renders in editor', hasUploadedHeader)
    ok('uploaded .docx footer renders in editor', hasUploadedFooter)
    await page.click('button[aria-label="Kembali ke daftar dokumen"]')
    await page.waitForURL(/\/docs$/, { timeout: 15000 })

    console.log('== DOCS: xlsx via Univer ==')
    await page.setInputFiles('input[type="file"]', blankXlsxPath)
    var xlsxTitle = path.basename(blankXlsxPath).replace(/\.xlsx$/i, '')
    // Match the exact uploaded title. A loose /e2e-sheet-\d+/ regex also matches
    // rows left over from earlier runs, and .first() then opened an old document
    // -- so the edit and save were applied to a different doc than the one the
    // assertions read.
    var xr = page.locator('div.group', { hasText: xlsxTitle }).first()
    await xr.waitFor()
    var xlsDocs = await apiGet(token, '/docs?scope=workspace')
    var xlsDoc = xlsDocs.filter(function(d) { return d.type === 'xlsx' && d.title === xlsxTitle })[0]
    if (!xlsDoc) throw new Error('uploaded xlsx not found; titles=' + JSON.stringify(xlsDocs.map(function(d) { return d.title })))
    createdDocIds.push(xlsDoc.id)
    await xr.click()
    await page.waitForFunction(function() { return !!window.__univerAPI }, undefined, { timeout: 30000 })
    await page.waitForTimeout(3000)
    ok('Univer spreadsheet canvas loads', true)

    var cellEditResult = await page.evaluate(function() {
      var api = window.__univerAPI
      var wb = api.getActiveWorkbook()
      if (!wb) return { ok: false, reason: 'no active workbook' }
      var sheet = wb.getActiveSheet()
      var range = sheet.getRange('A1')
      try {
        range.setValue(42)
        var val = range.getValue()
        return { ok: val === 42, val: val }
      } catch (e) {
        return { ok: false, reason: String(e).slice(0, 120) }
      }
    })
    ok('programmatic cell edit sets A1=42', cellEditResult.ok, JSON.stringify(cellEditResult))

    await page.click('button[aria-label="Simpan dokumen"]')
    await page.waitForTimeout(4000)

    var freshXls = await apiGet(token, '/docs/' + xlsDoc.id)
    ok('save bumps version to >=2', freshXls.version >= 2, 'v=' + freshXls.version)

    var buf = Buffer.from(await (await fetch(API + '/docs/' + xlsDoc.id + '/download', { headers: ah(token) })).arrayBuffer())
    var fflatePath = path.join(__dirname, '..', 'node_modules', 'fflate')
    var fflate = require(fflatePath)
    var sheetXml = ''
    try {
      var files = fflate.unzipSync(buf)
      sheetXml = Buffer.from(files['xl/worksheets/sheet1.xml'] || []).toString('utf8')
    } catch(e) {}
    ok('saved workbook contains typed value 42', sheetXml.indexOf('>42<') >= 0, sheetXml.slice(0, 200))

    await page.click('button[aria-label="Kembali ke daftar dokumen"]')
    await page.waitForURL(/\/docs$/, { timeout: 15000 })

    console.log('== PROJECT DOCS ==')
    var projUpload = path.join(process.env.TEMP || '/tmp', 'e2e-proj-' + Date.now() + '.xlsx')
    fs.writeFileSync(projUpload, xlsxBytes)
    await page.goto(WEB + '/projects/' + PROJECT + '/docs')
    await page.waitForSelector('input[type="file"]', { state: 'attached' })
    await page.setInputFiles('input[type="file"]', projUpload)
    var projRow = page.locator('div.group', { hasText: new RegExp('e2e-proj-\\d+') }).first()
    await projRow.waitFor()
    ok('project upload appears on project docs page', true)
    var projDocs = await apiGet(token, '/docs?scope=project&projectId=' + PROJECT)
    createdDocIds.push.apply(createdDocIds, projDocs.filter(function(d) { return d.title.startsWith('e2e-proj-') }).map(function(d) { return d.id }))
    var wsDocs2 = await apiGet(token, '/docs?scope=workspace&archived=false')
    ok('project doc NOT in workspace scope', !wsDocs2.some(function(d) { return d.title.startsWith('e2e-proj-') }))

    await page.goto(WEB + '/projects/' + PROJECT)
    await page.locator('a[href="/projects/' + PROJECT + '/docs"]').first().waitFor({ timeout: 20000 })
    var hasLink = await page.locator('a[href="/projects/' + PROJECT + '/docs"]').count()
    ok('project page links to Docs tab', hasLink > 0, String(hasLink))

    console.log('== DOCS: personal scope ==')
    var personalDoc = await fetch(API + '/docs/personal', {
      method: 'POST',
      headers: Object.assign({}, ah(token), { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ title: 'E2E Personal Doc ' + Date.now(), type: 'docx' })
    }).then(function(r) { return r.json() }).then(function(j) { return j.data })
    createdDocIds.push(personalDoc.id)
    await page.goto(WEB + '/docs/personal')
    await page.waitForSelector('h1')
    await page.locator('div.group', { hasText: personalDoc.title }).first().waitFor({ timeout: 20000 })
    var personalVisible = await page.locator('div.group', { hasText: personalDoc.title }).first().isVisible().catch(function() { return false })
    ok('personal doc visible on /docs/personal', personalVisible)
    await page.goto(WEB + '/docs')
    var wsList = await apiGet(token, '/docs?scope=workspace')
    ok('personal doc NOT in workspace scope', !wsList.some(function(d) { return d.id === personalDoc.id }))

    console.log('== NOTES: create, edit, pin, archive ==')
    await page.goto(WEB + '/notes')
    await page.waitForSelector('button:has-text("New Note")')
    await page.click('button:has-text("New Note")')
    await page.waitForSelector('.ProseMirror')
    var noteTitle = 'E2E Note ' + Date.now()
    var nti = page.locator('input[placeholder*="itle" i]').first()
    await nti.fill(noteTitle)
    await page.click('.ProseMirror')
    await page.keyboard.type('Note body typed by E2E.')
    // Both the title (400ms) and body (600ms) saves are debounced, so a fixed
    // sleep can close the sheet before either has flushed. That was the source of
    // an intermittent failure: the note was saved as "Untitled note" with null
    // content. Poll the server instead of guessing.
    await waitForNotePersisted(token, noteTitle, 'Note body typed by E2E.')
    await page.keyboard.press('Escape')
    await page.waitForSelector('.ProseMirror', { state: 'detached' })
    var nRow = page.locator('div.group', { hasText: noteTitle }).first()
    await nRow.waitFor()
    ok('note appears in list', true)
    var notesList = await apiGet(token, '/notes?scope=workspace')
    var myNote = notesList.find(function(n) { return n.title === noteTitle })
    if (myNote) createdNoteIds.push(myNote.id)
    ok('note content persisted server-side',
      !!myNote && JSON.stringify(myNote.content).indexOf('Note body typed by E2E.') >= 0,
      myNote ? JSON.stringify(myNote.content).slice(0, 100) : 'note not found')

    await nRow.hover()
    await nRow.locator('[title="Pin"]').click()
    await nRow.locator('text=Pinned').first().waitFor()
    ok('note Pinned badge shows', true)

    await nRow.hover()
    await nRow.locator('[title="Unpin"]').click()
    await nRow.locator('text=Pinned').first().waitFor({ state: 'detached' })
    ok('note unpin removes badge', true)

    await nRow.hover()
    await nRow.locator('[title="Archive"]').click()
    await nRow.waitFor({ state: 'detached' })
    ok('note archive removes from list', true)
    var activeNotes = await apiGet(token, '/notes?scope=workspace&archived=false')
    ok('archived note excluded from active (server)', !activeNotes.some(function(n) { return n.id === myNote.id }))

    console.log('== NOTES: personal scope ==')
    await page.goto(WEB + '/notes/personal')
    await page.waitForSelector('h1')
    var personalNoteTitle = 'E2E Personal Note ' + Date.now()
    await page.click('button:has-text("New List")')
    await page.waitForSelector('.ProseMirror')
    var pnti = page.locator('input[placeholder*="itle" i]').first()
    await pnti.fill(personalNoteTitle)
    await page.click('.ProseMirror')
    await page.keyboard.type('Personal todo item')
    await page.waitForTimeout(900)
    await page.keyboard.press('Escape')
    await page.waitForSelector('.ProseMirror', { state: 'detached' })
    var personalNoteRow = page.locator('div.group', { hasText: personalNoteTitle }).first()
    await personalNoteRow.waitFor()
    ok('personal note appears on /notes/personal', true)
    var personalNotes = await apiGet(token, '/notes?scope=personal')
    var pNote = personalNotes.find(function(n) { return n.title === personalNoteTitle })
    if (pNote) createdNoteIds.push(pNote.id)
    ok('personal note NOT in workspace scope', pNote ? !pNote.workspaceId || pNote.profileId !== null : true)

    console.log('== DOCS: download preview ==')
    await page.goto(WEB + '/docs')
    var dlDocs = await apiGet(token, '/docs?scope=workspace')
    var dlDoc = dlDocs.find(function(d) { return d.title.indexOf('e2e-upload-') >= 0 })
    if (dlDoc) {
      await page.locator('div.group', { hasText: dlDoc.title }).first().click()
      await page.waitForSelector('input[placeholder="Document title"]')
      var hasDownload = await page.locator('button:has-text("Download")').count()
      ok('download button visible in editor', hasDownload > 0)
      await page.click('button[aria-label="Kembali ke daftar dokumen"]')
      await page.waitForURL(/\/docs$/, { timeout: 15000 })
    } else {
      ok('download button visible in editor', false, 'no upload doc found')
    }

    // ------------------------------------------------------------------ //
    // Phase 3 coverage: archived view, delete confirmation, nav, upload.
    // ------------------------------------------------------------------ //

    console.log('== UPLOAD VALIDATION ==')
    var txtPath = path.join(process.env.TEMP || '/tmp', 'e2e-not-a-doc-' + Date.now() + '.txt')
    fs.writeFileSync(txtPath, 'this is not a document')
    await page.goto(WEB + '/docs')
    await page.setInputFiles('input[type="file"]', txtPath)
    var alertVisible = await page.locator('[role="alert"]').first().isVisible().catch(function() { return false })
    ok('rejects a non-docx/xlsx upload with a visible message', alertVisible)
    var alertText = alertVisible ? await page.locator('[role="alert"]').first().innerText() : ''
    ok('upload rejection explains why', /docx|xlsx/i.test(alertText), alertText.slice(0, 80))
    var afterReject = await apiGet(token, '/docs?scope=workspace')
    ok('rejected upload created no document',
      !afterReject.some(function(d) { return d.title.indexOf('e2e-not-a-doc') >= 0 }))
    // Uppercase extension must be accepted, not misclassified as docx.
    var upperPath = path.join(process.env.TEMP || '/tmp', 'e2e-sheet-' + Date.now() + '.XLSX')
    fs.copyFileSync(blankXlsxPath, upperPath)
    await page.setInputFiles('input[type="file"]', upperPath)
    var upperTitle = path.basename(upperPath).replace(/\.[^.]+$/, '')
    var upperRow = page.locator('div.group', { hasText: upperTitle }).first()
    var upperOk = await upperRow.waitFor({ timeout: 15000 }).then(function() { return true }).catch(function() { return false })
    ok('uppercase .XLSX upload is accepted', upperOk, upperTitle)
    if (upperOk) {
      var upperDocs = await apiGet(token, '/docs?scope=workspace')
      var upperDoc = upperDocs.find(function(d) { return d.title === upperTitle })
      if (upperDoc) createdDocIds.push(upperDoc.id)
      ok('uppercase .XLSX stored as type xlsx', !!upperDoc && upperDoc.type === 'xlsx',
        upperDoc ? upperDoc.type : 'not found')
    }
    // Dismiss the validation banner if present.
    var dismiss = page.locator('[role="alert"] button', { hasText: 'Dismiss' })
    if (await dismiss.count()) await dismiss.first().click()

    console.log('== ARCHIVED VIEW ==')
    await page.goto(WEB + '/docs')
    await page.locator('button', { hasText: 'Archived' }).first().waitFor()
    ok('docs: archived toggle present', true)
    await page.locator('button', { hasText: 'Archived' }).first().click()
    await page.waitForTimeout(1200)
    var archivedList = await apiGet(token, '/docs?scope=workspace&archived=true')
    var archivedRows = await page.locator('div.group').count()
    ok('docs: archived view lists only archived docs',
      archivedRows === archivedList.length, `rows=${archivedRows} server=${archivedList.length}`)
    // Restore something if present, proving the restore path exists in the UI.
    if (archivedRows > 0) {
      var restoreBtn = page.locator('div.group').first().locator('[title="Restore"]')
      if (await restoreBtn.count()) {
        await restoreBtn.first().click()
        await page.waitForTimeout(1200)
        ok('docs: restore action available in archived view', true)
      }
    }
    await page.locator('button', { hasText: 'Archived' }).first().click()
    await page.waitForTimeout(800)

    await page.goto(WEB + '/notes')
    await page.locator('button', { hasText: 'Archived' }).first().waitFor()
    ok('notes: archived toggle present', true)
    await page.locator('button', { hasText: 'Archived' }).first().click()
    await page.waitForTimeout(1000)
    var noteArchived = await apiGet(token, '/notes?scope=workspace&archived=true')
    var noteRows = await page.locator('div.group').count()
    ok('notes: archived view lists only archived notes',
      noteRows === noteArchived.length, `rows=${noteRows} server=${noteArchived.length}`)
    await page.locator('button', { hasText: 'Archived' }).first().click()
    await page.waitForTimeout(800)

    console.log('== DELETE CONFIRMATION ==')
    var delTitle = 'E2E Delete Me ' + Date.now()
    var delDoc = await (await fetch(API + '/docs', {
      method: 'POST',
      headers: Object.assign({}, ah(token), { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ title: delTitle, type: 'docx' }),
    })).json()
    delDoc = delDoc.data
    createdDocIds.push(delDoc.id)
    await page.goto(WEB + '/docs')
    var delRow = page.locator('div.group', { hasText: delTitle }).first()
    await delRow.waitFor()
    await delRow.hover()
    await delRow.locator('[title="Delete"]').click()
    await page.locator('text=Delete this document?').waitFor({ timeout: 10000 })
    ok('delete asks for confirmation', true)
    // Cancel must not delete.
    await page.locator('button', { hasText: 'Cancel' }).last().click()
    await page.waitForTimeout(1200)
    var stillThere = await page.getByText(delTitle).count()
    ok('cancelling the confirmation keeps the document', stillThere > 0)
    // Confirm must delete.
    var delRow2 = page.locator('div.group', { hasText: delTitle }).first()
    await delRow2.hover()
    await delRow2.locator('[title="Delete"]').click()
    await page.locator('text=Delete this document?').waitFor({ timeout: 10000 })
    await page.locator('button', { hasText: /^Delete$/ }).last().click()
    await page.waitForTimeout(1500)
    var goneNow = await page.getByText(delTitle).count()
    ok('confirming the deletion removes the document', goneNow === 0, 'still ' + goneNow)

    console.log('== PERSONAL NAV LINKS ==')
    await page.goto(WEB + '/docs')
    var myNotes = page.locator('a[href="/notes/personal"]')
    var myDocs = page.locator('a[href="/docs/personal"]')
    ok('sidebar links to /notes/personal', (await myNotes.count()) > 0)
    ok('sidebar links to /docs/personal', (await myDocs.count()) > 0)
    await myDocs.first().click()
    await page.waitForURL('**/docs/personal')
    ok('My Docs navigates to the personal docs route', page.url().indexOf('/docs/personal') > -1)
    // Parent must not also be highlighted on the sub-route.
    var parentActive = await page.locator('a.bg-sidebar-accent[href="/docs"]').count()
    ok('sub-route highlights only the specific nav item', parentActive === 0, 'parent active=' + parentActive)

    console.log('== ERROR STATE ==')
    // A failed list query previously rendered the "no documents yet" empty state,
    // which looks identical to a genuinely empty workspace. Abort the request so
    // the error branch is exercised deterministically.
    // React Query retries a failure 3x with exponential backoff (~7s) before it
    // reports the error, so this has to wait well past that.
    var RETRY_TIMEOUT = 25000
    await page.route('**/api/v1/docs**', function(route) { return route.abort('failed') })
    await page.goto(WEB + '/docs')
    var docsErr = page.locator('text=Could not load documents')
    var errorShown = await docsErr.waitFor({ timeout: RETRY_TIMEOUT }).then(function() { return true }).catch(function() { return false })
    ok('docs: failed query renders an error, not an empty list', errorShown)
    var emptyShown = await page.locator('text=No documents yet').count()
    ok('docs: error state replaces the empty state', emptyShown === 0, 'empty=' + emptyShown)
    var retryShown = await page.locator('button', { hasText: 'Try again' }).count()
    ok('docs: error state offers a retry', retryShown > 0)
    await page.unroute('**/api/v1/docs**')

    await page.route('**/api/v1/notes**', function(route) { return route.abort('failed') })
    await page.goto(WEB + '/notes')
    var noteErr = page.locator('text=Could not load notes')
    var noteErrShown = await noteErr.waitFor({ timeout: RETRY_TIMEOUT }).then(function() { return true }).catch(function() { return false })
    ok('notes: failed query renders an error', noteErrShown)
    await page.unroute('**/api/v1/notes**')
  } finally {
    for (var i = 0; i < createdNoteIds.length; i++) await apiDelete(token, 'notes', createdNoteIds[i])
    for (var j = 0; j < createdDocIds.length; j++) await apiDelete(token, 'docs', createdDocIds[j])
    console.log('cleanup: ' + createdNoteIds.length + ' notes, ' + createdDocIds.length + ' docs deleted')
    await browser.close()
  }

  console.log('\nUI RESULT: ' + passed + ' passed, ' + failed + ' failed')
  failures.forEach(function(f) { console.log(' - ' + f) })
  if (failed) process.exit(1)
}

main().catch(function(e) { console.error('UI SUITE ERROR:', e); process.exit(2) })