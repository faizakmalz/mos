/**
 * Shared test configuration loader for the E2E scripts.
 *
 * Reads credentials and environment-specific IDs from `.env.test` at the repo
 * root. That file is git-ignored — copy `.env.test.example` to `.env.test`
 * and fill it in before running any suite.
 *
 * Usage:
 *   const cfg = require('./test-env.cjs')
 *   const t1 = await login(cfg.user1.email, cfg.password)
 */
const path = require('path')
const fs = require('fs')

const ROOT = path.join(__dirname, '..')
const ENV_FILE = process.env.TEST_ENV_FILE || path.join(ROOT, '.env.test')

/** Minimal .env parser — avoids depending on dotenv resolution order. */
function parseEnv(text) {
  const out = {}
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eq = line.indexOf('=')
    if (eq === -1) continue
    const key = line.slice(0, eq).trim()
    let value = line.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    out[key] = value
  }
  return out
}

let fileEnv = {}
if (fs.existsSync(ENV_FILE)) {
  fileEnv = parseEnv(fs.readFileSync(ENV_FILE, 'utf8'))
} else {
  console.error(
    `\nMissing ${ENV_FILE}\n` +
      `Copy .env.test.example to .env.test and fill in the values, e.g.\n` +
      `  copy .env.test.example .env.test\n`
  )
  process.exit(1)
}

/** Precedence: real process env > .env.test > fallback. */
function get(key, fallback) {
  const value = process.env[key] || fileEnv[key] || fallback
  if (value === undefined || value === '') {
    throw new Error(`Missing required test env var: ${key} (set it in .env.test)`)
  }
  return value
}

const password = get('TEST_PASSWORD')
const base = get('E2E_API_BASE', 'http://localhost:3001/api/v1')

module.exports = {
  password,
  base,
  web: get('E2E_WEB_URL', 'http://localhost:3000'),
  api: base,
  workspaceId: get('TEST_WORKSPACE_ID'),
  projectId: get('TEST_PROJECT_ID'),
  user1: { email: get('TEST_USER1_EMAIL'), password },
  user2: { email: get('TEST_USER2_EMAIL'), password },
  user2ProfileId: get('TEST_USER2_PROFILE_ID'),
}
