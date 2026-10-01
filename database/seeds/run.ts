/**
 * Seed runner — executes all seed files in order.
 * Usage: npm run db:seed (from apps/api)
 *
 * Seeds are for development only and must be idempotent.
 */
import 'reflect-metadata'
import { AppDataSource } from '../../apps/api/src/database/data-source'

async function runSeeds() {
  console.log('Connecting to database...')
  await AppDataSource.initialize()
  console.log('Database connected.')

  try {
    // Seed files will be imported here as phases are implemented
    // Example:
    // const { seedUsers } = await import('./001-users.seed')
    // await seedUsers(AppDataSource)

    console.log('Seeds completed successfully.')
  } catch (error) {
    console.error('Seed failed:', error)
    process.exit(1)
  } finally {
    await AppDataSource.destroy()
  }
}

runSeeds()
