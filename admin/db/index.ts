import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

type Db = ReturnType<typeof drizzle<typeof schema>>

// One pool per process, reused across hot reloads in development.
const globalForDb = globalThis as unknown as { __adminSql?: postgres.Sql; __adminDb?: Db }

// Transaction poolers (Supabase on port 6543, PgBouncer in transaction mode) do not support prepared statements.
export function preparedStatementsAllowed(url: string, flag = process.env.DB_PREPARE) {
  if (flag?.trim().toLowerCase() === 'false') return false
  try {
    return new URL(url).port !== '6543'
  } catch {
    return true
  }
}

function connect() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.')
  // DB_POOL_MAX: connections per process. Keep it small on hosted poolers (Supabase free: use 5 on the session pooler).
  const max = Math.min(Math.max(Number(process.env.DB_POOL_MAX) || 10, 1), 50)
  // Release idle connections quickly on Vercel: each warm function instance keeps its own pool, and Supabase's session
  // pooler allows only 15 clients in total (shared with any local dev server). DB_IDLE_TIMEOUT overrides, in seconds.
  const idle = Number(process.env.DB_IDLE_TIMEOUT) || (process.env.VERCEL ? 3 : 20)
  const client = postgres(url, { max, idle_timeout: idle, max_lifetime: 60 * 5, onnotice: () => {}, prepare: preparedStatementsAllowed(url) })
  globalForDb.__adminSql = client
  globalForDb.__adminDb = drizzle(client, { schema })
  return globalForDb.__adminDb
}

export function getDb(): Db {
  return globalForDb.__adminDb ?? connect()
}

export async function closeDb() {
  await globalForDb.__adminSql?.end({ timeout: 5 })
  globalForDb.__adminSql = undefined
  globalForDb.__adminDb = undefined
}

export { schema }
