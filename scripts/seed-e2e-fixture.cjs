/**
 * Seeds a throwaway database for the E2E suites and writes a local `.env.test`.
 *
 * The suites expect pre-existing users, a workspace and a project whose UUIDs are
 * recorded in `.env.test`, which normally points at a developer's own database.
 * This creates an equivalent fixture set from scratch so the suites can be run
 * against any database — including CI and a clean checkout.
 *
 * Usage: node scripts/seed-e2e-fixture.cjs <outEnvFile>
 */
const fs = require('fs')
const path = require('path')

const BASE = process.env.E2E_API_BASE || 'http://localhost:8000/api/v1'
const PASSWORD = process.env.SEED_PASSWORD || 'E2eFixture#2026'
const SUFFIX = Date.now().toString(36)

async function call(method, url, { token, body, workspaceId } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  if (workspaceId) headers['X-Workspace-ID'] = workspaceId

  const res = await fetch(BASE + url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  let json = null
  try {
    json = await res.json()
  } catch {
    /* non-JSON error body */
  }
  if (!res.ok) {
    throw new Error(`${method} ${url} -> ${res.status} ${JSON.stringify(json)}`)
  }
  return json
}

/** Registers a user. Registration does not create a workspace. */
async function registerUser(label) {
  const email = `e2e.fixture.${label}.${SUFFIX}@example.test`
  const registered = await call('POST', '/auth/register', {
    body: { email, password: PASSWORD, name: `E2E ${label}` },
  })
  return { email, accessToken: registered.data.tokens.accessToken, userId: registered.data.user.id }
}

async function createWorkspace(token, label) {
  const created = await call('POST', '/workspaces', {
    token,
    body: { name: `E2E ${label}`, slug: `e2e-${label}-${SUFFIX}` },
  })
  return created.data.id
}

async function main() {
  const outFile = process.argv[2]
  if (!outFile) throw new Error('usage: node scripts/seed-e2e-fixture.cjs <outEnvFile>')

  console.log('registering user1...')
  const user1 = await registerUser('user1')

  console.log('creating workspaces for user1...')
  // Two workspaces: the api/permissions suites expect a shared workspace with
  // user2, while the security suite needs one that user2 is *not* in.
  const workspaceId = await createWorkspace(user1.accessToken, 'main')
  const foreignWorkspaceId = await createWorkspace(user1.accessToken, 'foreign')

  const project = await call('POST', '/projects', {
    token: user1.accessToken,
    workspaceId,
    body: { name: 'E2E user1 project', description: 'fixture project' },
  })

  console.log('registering user2...')
  const user2 = await registerUser('user2')

  console.log('inviting user2 into the main workspace...')
  const invited = await call('POST', '/members/invite', {
    token: user1.accessToken,
    workspaceId,
    body: { email: user2.email },
  })
  const inviteToken = invited.data.invitation?.token ?? invited.data.inviteLink?.split('/').pop()
  if (!inviteToken) throw new Error('could not read the invitation token from the response')

  await call('POST', '/members/accept-invitation', {
    token: user2.accessToken,
    body: { token: inviteToken },
  })

  // Confirm user2 really is a member, so a silent 403 here is caught at seed time
  // rather than as a confusing suite failure.
  await call('GET', '/members', { token: user2.accessToken, workspaceId })

  const contents = [
    'E2E_API_BASE=' + BASE,
    'E2E_WEB_URL=' + (process.env.E2E_WEB_URL || 'http://localhost:3000'),
    '',
    'TEST_USER1_EMAIL=' + user1.email,
    'TEST_USER2_EMAIL=' + user2.email,
    'TEST_PASSWORD=' + PASSWORD,
    '',
    'TEST_WORKSPACE_ID=' + workspaceId,
    'TEST_PROJECT_ID=' + project.data.id,
    'TEST_USER2_PROFILE_ID=' + user2.userId,
    '',
  ].join('\n')

  fs.writeFileSync(path.resolve(outFile), contents)
  console.log(`\nwrote ${outFile}`)
  console.log(`  shared workspace  : ${workspaceId}  (user1 + user2)`)
  console.log(`  project           : ${project.data.id}`)
  console.log(`  foreign workspace : ${foreignWorkspaceId}  (user1 only)`)
}

main().catch((e) => {
  console.error('SEED FAILED:', e.message)
  process.exit(1)
})