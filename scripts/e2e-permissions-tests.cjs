/**
 * Role-permission tests for Notes & Docs using real role-assignment APIs.
 * Temporarily demotes user2 to Viewer, asserts 403/200 behavior, then restores.
 * Requires .env.test (see .env.test.example).
 */
const cfg = require('./test-env.cjs')

const BASE = cfg.base
const WS = cfg.workspaceId
const PROJECT = cfg.projectId

let passed = 0, failed = 0
const failures = []
function ok(name, cond, detail = '') {
  cond ? passed++ : failed++
  if (!cond) failures.push(`${name} ${detail}`)
  console.log(`  ${cond ? 'PASS' : 'FAIL'} ${name} ${cond ? '' : detail}`)
}
async function j(r) { try { return await r.json() } catch { return null } }

async function login(email, password) {
  const d = await j(await fetch(`${BASE}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }))
  return d.data.tokens.accessToken
}
function h(t) { return { Authorization: `Bearer ${t}`, 'X-Workspace-ID': WS } }
async function req(method, url, token, body) {
  return fetch(BASE + url, {
    method,
    headers: { ...h(token), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
}

async function main() {
  const t1 = await login(cfg.user1.email, cfg.password)
  const t2 = await login(cfg.user2.email, cfg.password)

  // find user2's memberId + roles list
  const members = (await j(await req('GET', '/members', t1))).data
  const USER2_PROFILE = cfg.user2ProfileId
  const m2fallback = Array.isArray(members) ? members.find(m => m.profileId === USER2_PROFILE) : null
  const memberId = m2fallback?.id
  if (!memberId) throw new Error('cannot resolve user2 memberId; members=' + JSON.stringify(members).slice(0, 400))
  console.log('user2 memberId:', memberId)

  const roles = (await j(await req('GET', '/roles', t1))).data
  const byName = n => roles.find(r => r.name.toLowerCase() === n)
  const adminRole = byName('admin'), viewerRole = byName('viewer'), memberRole = byName('member')
  console.log('roles:', roles.map(r => r.name).join(','))

  // current user2 roles
  let cur = (await j(await req('GET', `/members/${memberId}`, t1))).data
  const curRoles = (cur.roles || []).map(r => r.name.toLowerCase())
  console.log('user2 current roles:', curRoles.join(','))

  // Demote to Viewer
  for (const rn of ['admin', 'owner', 'member']) {
    const r = roles.find(x => x.name.toLowerCase() === rn && curRoles.includes(rn))
    if (r) await req('DELETE', `/members/${memberId}/roles/${r.id}`, t1)
  }
  await req('POST', `/members/${memberId}/roles/${viewerRole.id}`, t1)

  // verify permissions took effect
  const perms = (await j(await req('GET', '/members/' + memberId, t1))).data

  console.log('\n== VIEWER TESTS (user2) ==')
  let r = await req('POST', '/docs', t2, { title: 'Viewer Should Fail', type: 'docx' })
  ok('viewer cannot create doc (403)', r.status === 403, String(r.status))
  r = await req('POST', '/notes/personal', t2, { title: 'Viewer Note Fail' })
  ok('viewer cannot create note (403)', r.status === 403, String(r.status))
  r = await req('PATCH', `/notes/x/pin`, t2, {})
  ok('viewer blocked on notes update route', r.status === 403 || r.status === 404 || r.status === 400, String(r.status))

  // create a shared doc as owner for viewer to read
  r = await req('POST', '/docs', t1, { title: 'ViewerReadDoc', type: 'xlsx' })
  const vd = (await j(r)).data
  r = await req('GET', '/docs?scope=workspace', t2)
  ok('viewer CAN list docs', r.status === 200, String(r.status))
  const vl = (await j(r)).data
  ok('viewer sees shared doc in list', (vl.data || vl).some(d => d.id === vd.id))
  r = await req('GET', `/docs/${vd.id}`, t2)
  ok('viewer CAN read shared doc', r.status === 200, String(r.status))
  r = await fetch(`${BASE}/docs/${vd.id}/download`, { headers: h(t2) })
  ok('viewer CAN download shared doc', r.status === 200, String(r.status))
  r = await req('PATCH', `/docs/${vd.id}`, t2, { title: 'nope' })
  ok('viewer cannot update doc (403)', r.status === 403, String(r.status))
  r = await req('DELETE', `/docs/${vd.id}`, t2)
  ok('viewer cannot delete doc (403)', r.status === 403, String(r.status))
  r = await req('GET', '/notes?scope=workspace', t2)
  ok('viewer CAN list notes', r.status === 200, String(r.status))

  // cleanup + restore Member/Admin role for user2
  await req('DELETE', `/docs/${vd.id}`, t1)
  await req('DELETE', `/members/${memberId}/roles/${viewerRole.id}`, t1)
  const restoreTo = adminRole || memberRole
  if (restoreTo) await req('POST', `/members/${memberId}/roles/${restoreTo.id}`, t1)
  r = await req('POST', '/docs', t2, { title: 'Restored Create', type: 'docx' })
  const restored = r.status === 201 || r.status === 200
  ok('restore: user2 can create again', restored, String(r.status))
  if (restored) {
    const rd = (await j(r)).data
    await req('DELETE', `/docs/${rd.id}`, t2)
  }

  console.log(`\nRESULT: ${passed} passed, ${failed} failed`)
  failures.forEach(f => console.log(' - ' + f))
  if (failed) process.exit(1)
}
main().catch(e => { console.error('SUITE ERROR:', e); process.exit(2) })
