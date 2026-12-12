import 'dotenv/config'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { closeDb, getDb } from '../db'

async function main() {
  await migrate(getDb(), { migrationsFolder: './drizzle' })
  console.log('Migrations applied.')
}

main()
  .catch((error) => {
    console.error('Migration failed:', error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
  .finally(() => closeDb())
