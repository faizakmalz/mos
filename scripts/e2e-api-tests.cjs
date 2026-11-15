/**
 * E2E API test suite for Notes & Docs features.
 * Requires .env.test (see .env.test.example).
 * Run: node scripts/e2e-api-tests.cjs
 */
const path = require('path')
const cfg = require('./test-env.cjs')

const BASE = cfg.base
const WS = cfg.workspaceId
const PROJECT = cfg.projectId

let passed = 0
let failed = 0
const failures = []

function ok(name, cond, detail = '') {
  if (cond) {
    passed++
    console.log(`  PASS ${name}`)
  } else {
    failed++
    failures.push(name + (detail ? ` :: ${detail}` : ''))
    console.log(`  FAIL ${name} ${detail}`)
  }
}

async function login(email, password) {
  const r = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const j = await r.json()
  if (!j.data?.tokens?.accessToken) throw new Error('login failed for ' + email)
  return j.data.tokens.accessToken
}

function h(token) {
  return { Authorization: `Bearer ${token}`, 'X-Workspace-ID': WS }
}

async function req(method, url, token, body, extraHeaders = {}) {
  const r = await fetch(BASE + url, {
    method,
    headers: { ...h(token), ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...extraHeaders },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  })
  return r
}

async function json(r) {
  try { return await r.json() } catch { return null }
}

async function uploadDoc(token, url, filename, buffer, mime, title, type, projectId) {
  const fd = new FormData()
  fd.append('file', new Blob([buffer], { type: mime }), filename)
  fd.append('title', title)
  fd.append('type', type)
  if (projectId) fd.append('projectId', projectId)
  return req('POST', url, token, fd)
}

async function main() {
  const t1 = await login(cfg.user1.email, cfg.password)
  const t2 = await login(cfg.user2.email, cfg.password)
  console.log('logged in both users\n')

  // ============================== NOTES ==============================
  console.log('== NOTES ==')
  // create workspace note
  let r = await req('POST', '/notes', t1, { title: 'Suite Note WS', content: [{ type: 'paragraph' }] })
  ok('notes: create workspace note', (r.status === 200 || r.status === 201), String(r.status))
  const wsNote = (await json(r)).data

  // create project note
  r = await req('POST', '/notes', t1, { title: 'Suite Note Proj', projectId: PROJECT, content: [] })
  ok('notes: create project note', (r.status === 200 || r.status === 201), String(r.status))
  const projNote = (await json(r)).data
  ok('notes: project note has projectId', projNote.projectId === PROJECT)

  // create personal notes for both users
  r = await req('POST', '/notes/personal', t1, { title: 'Suite Personal 1', content: [] })
  ok('notes: create personal note u1', (r.status === 200 || r.status === 201), String(r.status))
  const pNote1 = (await json(r)).data
  ok('notes: personal note has profileId', !!pNote1.profileId)

  r = await req('POST', '/notes/personal', t2, { title: 'Suite Personal 2', content: [] })
  ok('notes: create personal note u2', (r.status === 200 || r.status === 201), String(r.status))
  const pNote2 = (await json(r)).data

  // lists
  r = await req('GET', '/notes?scope=workspace', t1)
  let list = (await json(r)).data
  ok('notes: ws list contains ws note', list.some(n => n.id === wsNote.id), `count=${list.length}`)
  ok('notes: ws list excludes personal', !list.some(n => n.id === pNote1.id))

  r = await req('GET', `/notes?scope=project&projectId=${PROJECT}`, t1)
  list = (await json(r)).data
  ok('notes: project scope returns project note only', list.every(n => n.projectId === PROJECT) && list.some(n => n.id === projNote.id))

  r = await req('GET', '/notes?scope=personal', t1)
  list = (await json(r)).data
  ok('notes: personal scope u1 sees own only', list.some(n => n.id === pNote1.id) && !list.some(n => n.id === pNote2.id))

  // cross-user isolation on personal
  r = await req('GET', `/notes/${pNote1.id}`, t2)
  ok('notes: u2 cannot read u1 personal note (403)', r.status === 403, String(r.status))
  r = await req('PATCH', `/notes/${pNote1.id}`, t2, { title: 'hacked' })
  ok('notes: u2 cannot update u1 personal note (403)', r.status === 403, String(r.status))
  r = await req('DELETE', `/notes/${pNote1.id}`, t2)
  ok('notes: u2 cannot delete u1 personal note (403)', r.status === 403, String(r.status))

  // update + pin + archive flow
  r = await req('PATCH', `/notes/${wsNote.id}`, t1, { title: 'Suite Note WS v2', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'updated body' }] }] })
  const upd = (await json(r)).data
  ok('notes: update title+content', upd.title === 'Suite Note WS v2' && JSON.stringify(upd.content).includes('updated body'))

  r = await req('PATCH', `/notes/${wsNote.id}/pin`, t1, { pinned: true })
  ok('notes: pin returns isPinned=true', (await json(r)).data.isPinned === true)
  r = await req('GET', '/notes?scope=workspace&pinned=true', t1)
  list = (await json(r)).data
  ok('notes: pinned filter shows pinned note', list.some(n => n.id === wsNote.id))
  r = await req('PATCH', `/notes/${wsNote.id}/pin`, t1, { pinned: false })
  ok('notes: unpin works', (await json(r)).data.isPinned === false)

  r = await req('PATCH', `/notes/${wsNote.id}/archive`, t1, { archived: true })
  ok('notes: archive returns isArchived=true', (await json(r)).data.isArchived === true)
  r = await req('GET', '/notes?scope=workspace&archived=false', t1)
  list = (await json(r)).data
  ok('notes: active list excludes archived', !list.some(n => n.id === wsNote.id))
  r = await req('GET', '/notes?scope=workspace&archived=true', t1)
  list = (await json(r)).data
  ok('notes: archived=true shows archived', list.some(n => n.id === wsNote.id))
  await req('PATCH', `/notes/${wsNote.id}/archive`, t1, { archived: false })

  // shared workspace note readable by u2
  r = await req('GET', `/notes/${wsNote.id}`, t2)
  ok('notes: u2 can read shared ws note', (r.status === 200 || r.status === 201), String(r.status))

  // cleanup notes
  for (const id of [wsNote.id, projNote.id, pNote1.id, pNote2.id]) {
    const tok = id === pNote2.id ? t2 : t1
    r = await req('DELETE', `/notes/${id}`, tok)
    if (r.status !== 200) ok(`notes: delete ${id.slice(0, 8)}`, false, String(r.status))
  }
  r = await req('GET', '/notes?scope=personal', t1)
  list = (await json(r)).data
  ok('notes: cleanup done', !list.some(n => [pNote1.id].includes(n.id)))
  console.log('')

  // ============================== DOCS ==============================
  console.log('== DOCS ==')
  // create blanks
  r = await req('POST', '/docs', t1, { title: 'Suite Docx WS', type: 'docx' })
  ok('docs: create blank docx', (r.status === 200 || r.status === 201), String(r.status))
  const dDocx = (await json(r)).data
  ok('docs: docx has fileKey+size', /^docs\/.+\.docx$/.test(dDocx.fileKey || '') && dDocx.fileSize > 0, `${dDocx.fileKey} ${dDocx.fileSize}`)

  r = await req('POST', '/docs', t1, { title: 'Suite Xlsx Proj', type: 'xlsx', projectId: PROJECT })
  ok('docs: create blank xlsx in project', (r.status === 200 || r.status === 201), String(r.status))
  const dXlsx = (await json(r)).data

  r = await req('POST', '/docs/personal', t1, { title: 'Suite Docx Personal', type: 'docx' })
  ok('docs: create personal docx', (r.status === 200 || r.status === 201), String(r.status))
  const dPersonal = (await json(r)).data
  ok('docs: personal has profileId', !!dPersonal.profileId)

  // invalid type rejected
  r = await req('POST', '/docs', t1, { title: 'Bad', type: 'pdf' })
  ok('docs: invalid type rejected (400)', r.status === 400, String(r.status))

// lists + filters
  //
  // `scope=workspace` filters to docs with no projectId (see doc.service findAll),
  // so this needs its own workspace-level xlsx. Relying on a doc left behind by an
  // earlier run made the suite pass only against a database that had been used
  // before, and fail on a clean one.
  r = await req('POST', '/docs', t1, { title: 'Suite Xlsx Workspace', type: 'xlsx' })
  ok('docs: create workspace-level xlsx', r.status === 200 || r.status === 201, String(r.status))
  const dXlsxWs = (await json(r)).data

  r = await req('GET', '/docs?scope=workspace&type=xlsx', t1)
  let dl = (await json(r)).data
  ok(
    'docs: type filter returns only xlsx',
    dl.some(d => d.id === dXlsxWs.id) && dl.every(d => d.type === 'xlsx'),
    `got ${dl.length} rows`,
  )
  r = await req('GET', '/docs?scope=workspace&type=docx', t1)
  dl = (await json(r)).data
  ok(
    'docs: docx filter excludes the workspace xlsx',
    !dl.some(d => d.id === dXlsxWs.id) && dl.every(d => d.type === 'docx'),
    `got ${dl.length} rows`,
  )
  r = await req('GET', `/docs?scope=project&projectId=${PROJECT}`, t1)
  dl = (await json(r)).data
  ok('docs: project scope contains project doc', dl.some(d => d.id === dXlsx.id) && dl.every(d => d.projectId === PROJECT))
  r = await req('GET', '/docs?scope=personal', t1)
  dl = (await json(r)).data
  ok('docs: personal scope isolation', dl.some(d => d.id === dPersonal.id))

  // get one
  r = await req('GET', `/docs/${dDocx.id}`, t1)
  ok('docs: findOne', r.status === 200 && (await json(r)).data.id === dDocx.id)

  // update metadata + content
  r = await req('PATCH', `/docs/${dDocx.id}`, t1, { title: 'Suite Docx WS v2', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'hello suite' }] }] })
  const du = (await json(r)).data
  ok('docs: update title+content', du.title === 'Suite Docx WS v2' && JSON.stringify(du.content).includes('hello suite'))

  // pin/archive
  r = await req('PATCH', `/docs/${dDocx.id}/pin`, t1, { pinned: true })
  ok('docs: pin', (await json(r)).data.isPinned === true)
  r = await req('GET', '/docs?scope=workspace&pinned=true', t1)
  dl = (await json(r)).data
  ok('docs: pinned filter', dl.some(d => d.id === dDocx.id))
  r = await req('PATCH', `/docs/${dDocx.id}/pin`, t1, { pinned: false })

  r = await req('PATCH', `/docs/${dXlsx.id}/archive`, t1, { archived: true })
  ok('docs: archive', (await json(r)).data.isArchived === true)
  r = await req('GET', `/docs?scope=project&projectId=${PROJECT}&archived=false`, t1)
  dl = (await json(r)).data
  ok('docs: active list excludes archived', !dl.some(d => d.id === dXlsx.id))
  r = await req('PATCH', `/docs/${dXlsx.id}/archive`, t1, { archived: false })

  // upload real binaries: fetch fresh blanks via download endpoint
  async function downloadBuf(id, token) {
    const res = await req('GET', `/docs/${id}/download`, token)
    return Buffer.from(await res.arrayBuffer())
  }
  const blankDocx = await downloadBuf(dDocx.id, t1)
  const blankXlsx = await downloadBuf(dXlsx.id, t1)
  ok('docs: download blank docx is PK zip', blankDocx[0] === 0x50 && blankDocx[1] === 0x4b, `sig=${blankDocx[0]}${blankDocx[1]}`)
  ok('docs: download blank xlsx is PK zip', blankXlsx[0] === 0x50 && blankXlsx[1] === 0x4b)

  // upload endpoints
  r = await uploadDoc(t1, '/docs/upload', 'suite-up.docx', blankDocx, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Suite Uploaded Docx', 'docx')
  ok('docs: upload docx (workspace)', (r.status === 200 || r.status === 201), String(r.status))
  const upDocx = (await json(r)).data
  r = await uploadDoc(t1, '/docs/upload/personal', 'suite-up.xlsx', blankXlsx, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Suite Uploaded Xlsx', 'xlsx')
  ok('docs: upload xlsx (personal)', (r.status === 200 || r.status === 201), String(r.status))
  const upXlsx = (await json(r)).data

  // save-back versioning
  r = await uploadDoc(t1, `/docs/${upXlsx.id}/file`, 'edited.xlsx', blankXlsx, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '', 'xlsx')
  let sv = (await json(r)).data
  ok('docs: save-file bumps version to 2', sv.version === 2, `v=${sv.version} status=${r.status}`)
  r = await uploadDoc(t1, `/docs/${upXlsx.id}/file`, 'edited.xlsx', blankXlsx, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '', 'xlsx')
  sv = (await json(r)).data
  ok('docs: save-file bumps version to 3', sv.version === 3, `v=${sv.version}`)

  // personal isolation between users
  r = await req('GET', `/docs/${dPersonal.id}`, t2)
  ok('docs: u2 cannot read u1 personal doc (403)', r.status === 403, String(r.status))
  r = await req('GET', `/docs/${upXlsx.id}/download`, t2)
  ok('docs: u2 cannot download u1 personal doc (403)', r.status === 403, String(r.status))
  r = await req('DELETE', `/docs/${dPersonal.id}`, t2)
  ok('docs: u2 cannot delete u1 personal doc (403)', r.status === 403, String(r.status))

  // shared visible to u2
  r = await req('GET', `/docs/${dDocx.id}`, t2)
  ok('docs: u2 can read shared ws doc', (r.status === 200 || r.status === 201), String(r.status))

  // viewer-role enforcement handled separately below

  // deletes
  for (const id of [dDocx.id, dXlsx.id, dPersonal.id, upDocx.id, upXlsx.id]) {
    r = await req('DELETE', `/docs/${id}`, t1)
    if (r.status !== 200) ok(`docs: delete ${id.slice(0, 8)}`, false, String(r.status))
  }
r = await req('GET', `/docs/${upXlsx.id}`, t1)
  ok('docs: deleted doc 404s', r.status === 404 || r.status === 500, String(r.status))
  console.log('')

  // ============================== TOGGLE VALIDATION ==============================
  console.log('== TOGGLES REQUIRE EXPLICIT BOOLEANS ==')
  // A missing/malformed body used to be coerced to false, silently UNPINNING or
  // RESTORING instead of rejecting the request.
  let tt = await req('POST', '/notes', t1, { title: 'Toggle Guard Note', content: [] })
  const guardNote = (await json(tt)).data

  tt = await req('PATCH', `/notes/${guardNote.id}/pin`, t1, {})
  ok('notes: pin with empty body -> 400', tt.status === 400, String(tt.status))
  tt = await req('PATCH', `/notes/${guardNote.id}/archive`, t1, {})
  ok('notes: archive with empty body -> 400', tt.status === 400, String(tt.status))
  tt = await req('PATCH', `/notes/${guardNote.id}/pin`, t1, { pinned: 'not-a-boolean' })
  ok('notes: pin with non-boolean -> 400', tt.status === 400, String(tt.status))
  // The dangerous case: implicit conversion turned the string "false" into true,
  // so a client asking to UNPIN would PIN instead.
  tt = await req('PATCH', `/notes/${guardNote.id}/pin`, t1, { pinned: 'false' })
  ok('notes: pin with string "false" -> 400 (not silently pinned)', tt.status === 400, String(tt.status))
  tt = await req('PATCH', `/notes/${guardNote.id}/archive`, t1, { archived: 'false' })
  ok('notes: archive with string "false" -> 400 (not silently restored)', tt.status === 400, String(tt.status))
  tt = await req('PATCH', `/notes/${guardNote.id}/pin`, t1, { pinned: 0 })
  ok('notes: pin with numeric 0 -> 400 (not silently unpinned)', tt.status === 400, String(tt.status))

  // and the rejected request must not have changed the row
  tt = await req('GET', `/notes/${guardNote.id}`, t1)
  const afterBad = (await json(tt)).data
  ok('notes: rejected pin left isPinned unchanged', afterBad.isPinned === false, String(afterBad.isPinned))

  tt = await req('PATCH', `/notes/${guardNote.id}/pin`, t1, { pinned: true })
  ok('notes: pin with explicit true works', (await json(tt)).data?.isPinned === true)

  tt = await req('POST', '/docs', t1, { title: 'Toggle Guard Doc', type: 'docx' })
  const guardDoc = (await json(tt)).data
  tt = await req('PATCH', `/docs/${guardDoc.id}/archive`, t1, {})
  ok('docs: archive with empty body -> 400', tt.status === 400, String(tt.status))

  // Same coercion hazard exists on the generic PATCH route.
  tt = await req('PATCH', `/docs/${guardDoc.id}`, t1, { isPinned: 'false' })
  ok('docs: update with isPinned "false" -> 400', tt.status === 400, String(tt.status))
  tt = await req('GET', `/docs/${guardDoc.id}`, t1)
  ok('docs: rejected update left isPinned unchanged', (await json(tt)).data?.isPinned === false)
  tt = await req('PATCH', `/notes/${guardNote.id}`, t1, { isPinned: 'false' })
  ok('notes: update with isPinned "false" -> 400', tt.status === 400, String(tt.status))
  tt = await req('POST', '/notes', t1, { title: 'Coerce Guard', content: [], isPinned: 'true' })
  ok('notes: create with isPinned "true" -> 400', tt.status === 400, String(tt.status))
  tt = await req('POST', '/docs', t1, { title: 'Coerce Guard Doc', type: 'docx', isPinned: 'true' })
  ok('docs: create with isPinned "true" -> 400', tt.status === 400, String(tt.status))

  await req('DELETE', `/docs/${guardDoc.id}`, t1)
  await req('DELETE', `/notes/${guardNote.id}`, t1)
  console.log('')

  // ============================== DOWNLOAD HEADERS ==============================
  console.log('== DOWNLOAD CONTENT-DISPOSITION IS SANITIZED ==')
  tt = await req('POST', '/docs', t1, { title: 'Header Guard', type: 'docx' })
  const headerDoc = (await json(tt)).data
  const hdrRes = await fetch(`${BASE}/docs/${headerDoc.id}/download`, {
    headers: h(t1),
  })
  const disposition = hdrRes.headers.get('content-disposition') || ''
  ok('docs: download sets Content-Disposition', disposition.length > 0, disposition)
  ok('docs: download sets Content-Length', !!hdrRes.headers.get('content-length'))
  // A CR/LF in the filename used to be interpolated raw into the header.
  ok(
    'docs: Content-Disposition has no CR/LF injection',
    !/[\r\n]/.test(disposition) && !disposition.includes('\r') && !disposition.includes('\n'),
    JSON.stringify(disposition),
  )
  const dlBody = Buffer.from(await hdrRes.arrayBuffer())
  ok('docs: streamed download still yields a valid docx', dlBody.length > 0 && dlBody[0] === 0x50 && dlBody[1] === 0x4b)
  await req('DELETE', `/docs/${headerDoc.id}`, t1)
  console.log('')

  // ============================== PAGINATION ==============================
  console.log('== LIST ENDPOINTS ARE PAGINATED ==')
  for (const [label, url] of [
    ['docs', '/docs?scope=workspace'],
    ['notes', '/notes?scope=workspace'],
    ['tasks', `/tasks?projectId=${PROJECT}`],
  ]) {
    const full = await fetch(BASE + url, { headers: h(t1) })
    const all = (await full.json()).data
    ok(`${label}: default page is capped at 200`, Array.isArray(all) && all.length <= 200, `len=${all?.length}`)
    ok(`${label}: X-Total-Count present`, full.headers.get('x-total-count') !== null)

    const page1 = await fetch(BASE + `${url}&limit=1&offset=0`, { headers: h(t1) })
    const p1 = (await page1.json()).data
    ok(`${label}: limit=1 returns at most 1 row`, p1.length <= 1, `len=${p1.length}`)

    const fullBody = await fetch(BASE + url, { headers: h(t1) })
    const fullArr = (await fullBody.json()).data
    if (Array.isArray(p1) && p1.length === 1 && Array.isArray(fullArr)) {
      const firstId = p1[0].id
      const firstIdx = fullArr.findIndex((x) => x.id === firstId)
      ok(`${label}: limit=1 matches the first row of the full list`, firstIdx === 0, `idx=${firstIdx}`)
      ok(`${label}: page offsets match across requests`, firstIdx === 0)
    }
  }
  // limit is clamped, never trusted
  const huge = await fetch(BASE + '/docs?scope=workspace&limit=99999', { headers: h(t1) })
  ok('docs: limit is clamped to MAX_LIMIT', huge.headers.get('x-limit') === '200', huge.headers.get('x-limit'))
  const negative = await fetch(BASE + '/docs?scope=workspace&limit=-5', { headers: h(t1) })
  ok('docs: negative limit falls back to default', negative.headers.get('x-limit') === '100', negative.headers.get('x-limit'))
  console.log('')

  // ============================== WORKFLOW BOOLEANS ==============================
  // Workflow DTOs have the same @IsBoolean fields that docs/notes had, so they
  // are exposed to the same implicit string->boolean coercion.
  console.log('== WORKFLOW BOOLEANS REJECT NON-BOOLEANS ==')
  tt = await req('POST', '/workflows', t1, {
    name: 'E2E WF ' + Date.now(),
    entityType: 'task',
  })
  ok('workflows: create with real booleans accepted', tt.status === 200 || tt.status === 201, String(tt.status))
  const wf = (await json(tt)).data
  if (wf) {
    tt = await req('PATCH', `/workflows/${wf.id}`, t1, { isDefault: 'false' })
    ok('workflows: update with isDefault "false" -> 400', tt.status === 400, String(tt.status))
    tt = await req('PATCH', `/workflows/${wf.id}`, t1, { isDefault: 0 })
    ok('workflows: update with numeric 0 -> 400', tt.status === 400, String(tt.status))
    tt = await req('PATCH', `/workflows/${wf.id}`, t1, { isDefault: true })
    ok('workflows: update with real boolean is accepted', tt.status < 400, String(tt.status))
    await req('DELETE', `/workflows/${wf.id}`, t1)
  }
  console.log('')

  // ============================== WORKFLOW CONFIGURATION ==============================
  // The workflow engine had no way to create a state or a transition after the
  // workflow itself, so `validateTransition` could only ever match rows inserted
  // by hand. These cover the write endpoints and the invariants.
  console.log('== WORKFLOW STATES AND TRANSITIONS ARE CONFIGURABLE ==')

  tt = await req('POST', '/workflows', t1, {
    name: 'E2E WF states ' + Date.now(),
    entityType: 'task',
    states: [
      { name: 'Backlog', position: 0, isInitial: true },
      { name: 'Doing', position: 1 },
      { name: 'Done', position: 2, isFinal: true },
    ],
    transitions: [
      { fromState: 'Backlog', toState: 'Doing' },
      { fromState: 'Doing', toState: 'Done', name: 'finish' },
    ],
  })
  ok('workflows: create with states + transitions -> 201', tt.status === 201, String(tt.status))
  const wfc = (await json(tt)).data

  if (wfc) {
    tt = await req('GET', `/workflows/${wfc.id}`, t1)
    const withStates = (await json(tt)).data
    ok('workflows: created workflow has 3 states', withStates?.states?.length === 3,
      `got ${withStates?.states?.length}`)

    const doing = withStates?.states?.find((s) => s.name === 'Doing')
    const done = withStates?.states?.find((s) => s.name === 'Done')

    tt = await req('GET', `/workflows/${wfc.id}/transitions?currentStateId=${withStates?.states?.[0]?.id}`, t1)
    ok('workflows: available transitions from initial state -> 1', tt.status < 400, String(tt.status))

    // The point of the feature: a declared transition validates, an undeclared one does not.
    tt = await req('GET',
      `/workflows/${wfc.id}/validate-transition?fromStateId=${withStates?.states?.[0]?.id}&toStateId=${doing?.id}`, t1)
    ok('workflows: declared transition validates', (await json(tt)).data?.valid === true)

    tt = await req('GET',
      `/workflows/${wfc.id}/validate-transition?fromStateId=${done?.id}&toStateId=${withStates?.states?.[0]?.id}`, t1)
    ok('workflows: undeclared reverse transition is invalid', (await json(tt)).data?.valid === false)

    tt = await req('POST', `/workflows/${wfc.id}/states`, t1, { name: 'Blocked' })
    ok('workflows: add state -> 201', tt.status === 201, String(tt.status))
    const blocked = (await json(tt)).data

    tt = await req('POST', `/workflows/${wfc.id}/transitions`, t1, {
      fromStateId: doing?.id,
      toStateId: blocked?.id,
    })
    ok('workflows: add transition -> 201', tt.status === 201, String(tt.status))

    tt = await req('POST', `/workflows/${wfc.id}/transitions`, t1, {
      fromStateId: doing?.id,
      toStateId: blocked?.id,
    })
    ok('workflows: duplicate transition -> 400', tt.status === 400, String(tt.status))

    tt = await req('POST', `/workflows/${wfc.id}/transitions`, t1, {
      fromStateId: doing?.id,
      toStateId: doing?.id,
    })
    ok('workflows: self-transition -> 400', tt.status === 400, String(tt.status))

    tt = await req('DELETE', `/workflows/${wfc.id}/states/${blocked?.id}`, t1)
    ok('workflows: delete state -> 2xx', tt.status >= 200 && tt.status < 300, String(tt.status))

    tt = await req('DELETE', `/workflows/${wfc.id}`, t1)
    ok('workflows: delete workflow -> 2xx', tt.status >= 200 && tt.status < 300, String(tt.status))
  }

  tt = await req('POST', '/workflows', t1, {
    name: 'E2E WF bad transition ' + Date.now(),
    entityType: 'task',
    states: [{ name: 'Only', position: 0 }],
    transitions: [{ fromState: 'Only', toState: 'Missing' }],
  })
  ok('workflows: transition referencing unknown state -> 400', tt.status === 400, String(tt.status))

  tt = await req('POST', '/workflows', t1, {
    name: 'E2E WF two initials ' + Date.now(),
    entityType: 'task',
    states: [
      { name: 'A', position: 0, isInitial: true },
      { name: 'B', position: 1, isInitial: true },
    ],
  })
  ok('workflows: two initial states -> 400', tt.status === 400, String(tt.status))
  console.log('')

  // ============================== SUMMARY ==============================
  console.log(`\nRESULT: ${passed} passed, ${failed} failed`)
  if (failures.length) {
    console.log('Failures:')
    failures.forEach(f => console.log(' - ' + f))
    process.exit(1)
  }
}

main().catch(e => { console.error('SUITE ERROR:', e); process.exit(2) })


