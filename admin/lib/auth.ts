import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { and, eq, gt } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { randomToken, sha256 } from './crypto'

export const SESSION_COOKIE = 'ts_admin_session'

const sessionDays = () => Math.min(Math.max(Number(process.env.SESSION_DAYS) || 14, 1), 90)

export type SessionUser = { id: string; email: string; name: string; role: 'admin' | 'staff' }

export async function createSession(userId: string) {
  const token = randomToken()
  const expiresAt = new Date(Date.now() + sessionDays() * 86_400_000)
  await getDb().insert(schema.sessions).values({ id: sha256(token), userId, expiresAt })
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  })
}

export async function destroySession() {
  const jar = await cookies()
  const token = jar.get(SESSION_COOKIE)?.value
  if (token) await getDb().delete(schema.sessions).where(eq(schema.sessions.id, sha256(token)))
  jar.delete(SESSION_COOKIE)
}

// Cached per request, so layouts and pages share one lookup.
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  if (!token) return null
  const [row] = await getDb()
    .select({ id: schema.users.id, email: schema.users.email, name: schema.users.name, role: schema.users.role })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, sha256(token)), gt(schema.sessions.expiresAt, new Date())))
  return row ?? null
})

export async function requireUser() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  return user
}

export async function requireAdmin() {
  const user = await requireUser()
  if (user.role !== 'admin') redirect('/?denied=1')
  return user
}
