const path = require('path')
const apiRoot = path.resolve(__dirname, '..')
const projectRoot = path.resolve(apiRoot, '../..')

// Load env FIRST before anything else — order: root .env → api .env → api .env.local
const dotenv = require('dotenv')
dotenv.config({ path: path.join(projectRoot, '.env') })
dotenv.config({ path: path.join(apiRoot, '.env'), override: true })
dotenv.config({ path: path.join(apiRoot, '.env.local'), override: true })

// Verify it worked
if (!process.env.DB_HOST) {
  console.error('WARNING: DB_HOST not set — check your .env file')
}

// Register ts-node with API tsconfig (transpileOnly = no type-check, faster)
require('ts-node').register({
  project: path.join(apiRoot, 'tsconfig.json'),
  transpileOnly: true,
})

// Register tsconfig path aliases
const tsconfig = require(path.join(apiRoot, 'tsconfig.json'))
require('tsconfig-paths').register({
  baseUrl: apiRoot,
  paths: tsconfig.compilerOptions.paths || {},
})

// Hand off to TypeORM CLI
require(path.resolve(projectRoot, 'node_modules/typeorm/cli'))
