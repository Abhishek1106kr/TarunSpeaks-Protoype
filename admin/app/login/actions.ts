'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/db'
import type { ActionState } from '@/components/ActionForm'
import { createSession, destroySession } from '@/lib/auth'
import { hashPassword, randomToken, verifyPassword } from '@/lib/crypto'
import { clientIp, rateLimit } from '@/lib/ratelimit'

// A bcrypt hash of a random string, so an unknown email takes as long as a wrong password.
let dummyHash: Promise<string> | undefined
const getDummyHash = () => (dummyHash ??= hashPassword(randomToken()))

const credentials = z.object({ email: z.string().trim().toLowerCase().max(200).pipe(z.email()), password: z.string().min(1).max(200) })

export async function login(_state: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = credentials.safeParse({ email: formData.get('email'), password: formData.get('password') })
  if (!parsed.success) return { error: 'Enter your email and password.' }

  const ip = clientIp(await headers())
  const limit = rateLimit(`login:${ip}:${parsed.data.email}`, 8, 15 * 60_000)
  if (!limit.ok) return { error: `Too many attempts. Try again in ${Math.ceil(limit.retryAfter / 60)} minutes.` }

  const [user] = await getDb().select({ id: schema.users.id, passwordHash: schema.users.passwordHash }).from(schema.users).where(eq(schema.users.email, parsed.data.email))
  const valid = await verifyPassword(parsed.data.password, user?.passwordHash ?? (await getDummyHash()))
  if (!user || !valid) return { error: 'That email and password do not match an account.' }

  await createSession(user.id)
  redirect('/')
}

export async function logout() {
  await destroySession()
  redirect('/login')
}
