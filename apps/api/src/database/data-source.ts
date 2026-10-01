import 'reflect-metadata'
import { DataSource } from 'typeorm'
import * as dotenv from 'dotenv'
import { join, resolve } from 'path'

// Load env — tries apps/api/.env first, then project root .env
// This covers both: running from apps/api AND from project root
const apiRoot = process.cwd()
const projectRoot = resolve(apiRoot, '../../')

dotenv.config({ path: join(projectRoot, '.env') })         // root .env (lowest priority)
dotenv.config({ path: join(apiRoot, '.env'), override: true })         // apps/api/.env
dotenv.config({ path: join(apiRoot, '.env.local'), override: true })   // local overrides (highest)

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
  entities: [join(apiRoot, 'src/**/*.entity.{ts,js}')],
  migrations: [join(apiRoot, 'src/database/migrations/**/*.{ts,js}')],
  migrationsTableName: 'migrations',
})
