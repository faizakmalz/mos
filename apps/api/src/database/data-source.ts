import 'reflect-metadata'
import { DataSource } from 'typeorm'
import * as dotenv from 'dotenv'
import { existsSync } from 'node:fs'
import { join, resolve } from 'path'

// Resolve env files regardless of whether invoked from repo root, apps/api, or
// inside the compiled Docker runner (/app/dist/database/data-source.js).
const cwd = process.cwd()
const isCompiled = __dirname.includes(`${join('dist', 'database')}`)
const apiRoot = isCompiled ? resolve(__dirname, '../..') : resolve(__dirname, '../..')
const projectRoot = resolve(apiRoot, '../..')

for (const envPath of [
  join(projectRoot, '.env'),
  join(cwd, '.env'),
  join(apiRoot, '.env'),
  join(apiRoot, '.env.local'),
]) {
  if (existsSync(envPath)) {
    dotenv.config({ path: envPath, override: true })
  }
}

const sslEnabled = process.env.DB_SSL === 'true'

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: parseInt(process.env.DB_PORT ?? '5432', 10),
  username: process.env.DB_USERNAME ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_DATABASE ?? 'managementos',
  ssl: sslEnabled ? { rejectUnauthorized: false } : false,
  synchronize: false,
  logging: process.env.DB_LOGGING === 'true',
  entities: [join(__dirname, '../**/*.entity.{ts,js}')],
  migrations: [join(__dirname, 'migrations/**/*.{ts,js}')],
  migrationsTableName: 'migrations',
})
