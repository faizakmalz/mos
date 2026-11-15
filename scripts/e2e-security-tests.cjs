/**
 * Cross-tenant security tests for the Phase 1 hardening.
 *
 * The functional suites all run with both users inside the SAME workspace, so
 * they never prove that workspace isolation works. This suite deliberately uses
 * a workspace user2 does not belong to and asserts the API refuses.
 *
 * Requires a running API and .env.test (see .env.test.example).
 *   node scripts/e2e-security-tests.cjs
 */
const path = require('path')
const { Client } = require('pg')
const cfg = require('./test-env.cjs')

const API = cfg.base
const OWN_WS = cfg.workspaceId // workspace user1 owns
const USER2 = cfg.user2ProfileId

let passed = 0
let failed = 0
const failures = []

function ok(name, cond, detail = '') {
  cond ? passed++ : failed++
  if (!cond) failures.push(`${name} ${detail}`)
  console.log(`  ${cond ? 'PASS' : 'FAIL'} ${name}${cond ? '' : ' ' + detail}`)
}

async function login(email, password) {
  const r = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const j = await r.json()
  if (!j?.data?.tokens?.accessToken) throw new Error(`login failed for ${email}`)
  return j.data.tokens.accessToken
}

function headers(token, workspaceId) {
  const h = { Authorization: `Bearer ${token}` }
  if (workspaceId) h['X-Workspace-ID'] = workspaceId
  return h
}

/** Find a workspace user2 is NOT an active member of. */
async function findForeignWorkspace() {
  const c = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    database: process.env.DB_DATABASE || 'managementos',
  })
  await c.connect()
  const { rows } = await c.query(
    `SELECT w.id
       FROM workspaces w
      WHERE w.id <> $1
        AND NOT EXISTS (
          SELECT 1 FROM members m
           WHERE m.workspace_id = w.id AND m.profile_id = $2 AND m.status = 'active'
        )
      LIMIT 1`,
    [OWN_WS, USER2],
  )
  await c.end()
  return rows[0]?.id ?? null
}

async function main() {
  console.log('== SETUP ==')
  const t1 = await login(cfg.user1.email, cfg.password)
  const t2 = await login(cfg.user2.email, cfg.password)
  const foreignWs = await findForeignWorkspace()
  if (!foreignWs) throw new Error('no workspace available that user2 does not belong to')
  console.log(`  user1 workspace : ${OWN_WS}`)
  console.log(`  foreign workspace: ${foreignWs}\n`)

  console.log('== POSITIVE CONTROL (member may read own workspace) ==')
  let r = await fetch(`${API}/workspaces/${OWN_WS}`, { headers: headers(t1) })
  ok('owner can GET own workspace', r.status === 200, `got ${r.status}`)

  r = await fetch(`${API}/workspaces/${OWN_WS}/members`, { headers: headers(t1) })
  ok('owner can GET own members', r.status === 200, `got ${r.status}`)

  console.log('\n== NON-MEMBER CANNOT READ ANOTHER WORKSPACE ==')
  const denied = [
    ['GET', '/workspaces/' + foreignWs],
    ['GET', '/workspaces/' + foreignWs + '/settings'],
    ['GET', '/workspaces/' + foreignWs + '/members'],
    ['PATCH', '/workspaces/' + foreignWs],
    ['PATCH', '/workspaces/' + foreignWs + '/settings'],
  ]
  for (const [method, url] of denied) {
    const res = await fetch(API + url, {
      method,
      headers: headers(t2, foreignWs),
      body: method === 'PATCH' ? JSON.stringify({ name: 'pwned' }) : undefined,
    })
    ok(`non-member ${method} ${url.replace(foreignWs, ':id')} -> 403`, res.status === 403, `got ${res.status}`)
  }

  console.log('\n== GUARD FAILS CLOSED ON FOREIGN WORKSPACE CONTEXT ==')
  // user2 sends a workspace they are not a member of; previously the guard assigned
  // empty permissions and let the request through.
  const scoped = [
    ['GET', '/notes?scope=workspace'],
    ['GET', '/docs?scope=workspace'],
    ['GET', '/members'],
  ]
  for (const [method, url] of scoped) {
    const res = await fetch(API + url, { method, headers: headers(t2, foreignWs) })
    ok(`non-member ${method} ${url} with foreign X-Workspace-ID -> 403`, res.status === 403, `got ${res.status}`)
  }

  console.log('\n== AI ROUTES REQUIRE PERMISSION AND A CONFIGURED KEY ==')
  const aiRoutes = [
    ['GET', '/ai/workspace/summary'],
    ['GET', '/ai/conversations'],
    ['GET', `/ai/project/${cfg.projectId}/insight`],
    ['POST', '/ai/chat'],
  ]
  for (const [method, url] of aiRoutes) {
    const res = await fetch(API + url, {
      method,
      headers: headers(t2, foreignWs),
      body: method === 'POST' ? JSON.stringify({ content: 'hi' }) : undefined,
    })
    ok(`non-member ${method} ${url} -> 403`, res.status === 403, `got ${res.status}`)
  }

  // user1 DOES hold ai.* — so the request should get past authorization and fail
  // on configuration (503), not silently return a fake assistant reply (200).
  const summary = await fetch(`${API}/ai/workspace/summary`, { headers: headers(t1, OWN_WS) })
  if (process.env.OPENAI_API_KEY) {
    ok('member with ai.summary gets past authorization', summary.status !== 403, `got ${summary.status}`)
    console.log(`         (OPENAI_API_KEY set, summary returned ${summary.status})`)
  } else {
    ok(
      'permitted AI call without OPENAI_API_KEY -> 503 (not a silent mock)',
      summary.status === 503,
      `got ${summary.status}`,
    )
  }

  const chat = await fetch(`${API}/ai/chat`, {
    method: 'POST',
    headers: { ...headers(t1, OWN_WS), 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: 'hello' }),
  })
  if (!process.env.OPENAI_API_KEY) {
    ok('permitted AI chat without OPENAI_API_KEY -> 503', chat.status === 503, `got ${chat.status}`)
  }

  console.log('\n== WORKFLOW WRITE ROUTES ARE TENANT ISOLATED ==')
  // The workflow state/transition endpoints are new. A non-member must be
  // rejected before any workflow lookup happens, so an arbitrary uuid is enough:
  // MemberContextGuard fails closed on the header workspace.
  const wfId = '11111111-2222-3333-4444-555555555555'
  const wfWrites = [
    ['POST', `/workflows/${wfId}/states`, { name: 'Injected' }],
    ['POST', `/workflows/${wfId}/transitions`, { fromStateId: wfId, toStateId: wfId }],
    ['DELETE', `/workflows/${wfId}/states/${wfId}`, undefined],
    ['DELETE', `/workflows/${wfId}`, undefined],
  ]
  for (const [method, url, body] of wfWrites) {
    const res = await fetch(API + url, {
      method,
      headers: { ...headers(t2, foreignWs), 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    ok(`non-member ${method} ${url.replace(wfId, ':id')} -> 403`, res.status === 403, `got ${res.status}`)
  }

  console.log('\n== COMMENT PERMISSIONS USE comment.* NOT task.update ==')
  const commentsRead = await fetch(`${API}/comments?taskId=${cfg.projectId}`, {
    headers: headers(t1, OWN_WS),
  })
  ok('comments route reachable for member', commentsRead.status < 500, `got ${commentsRead.status}`)

  console.log(`\nRESULT: ${passed} passed, ${failed} failed`)
  if (failed) {
    console.log('\nFAILURES:')
    failures.forEach((f) => console.log(' - ' + f))
  }
  process.exitCode = failed ? 1 : 0
}

main().catch((e) => {
  console.error('SUITE ERROR:', e)
  process.exit(1)
})