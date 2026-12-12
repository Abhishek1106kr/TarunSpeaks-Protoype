// Staff invites: an admin creates a one-time setup link; the invitee opens it and sets a password, which creates
// their account. The token is shown once (in the link) and only its SHA-256 is stored. Valid for 72 hours, single use,
// revocable. There is still no public sign-up.
import { and, desc, eq, gt, isNull } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { MIN_PASSWORD_LENGTH, hashPassword, randomToken, sha256 } from './crypto'
import { appUrl } from './setup'

const { userInvites, users } = schema

export const INVITE_HOURS = 72
export const invitePattern = /^inv_[A-Za-z0-9_-]{43}$/

export type InviteRole = 'admin' | 'staff'
export type InviteStatus = 'pending' | 'used' | 'expired' | 'revoked'

export const inviteUrl = (token: string) => `${appUrl()}/invite/${token}`

export async function createInvite(input: { email: string; name: string; role: InviteRole }, createdBy: string) {
  const email = input.email.trim().toLowerCase()
  const db = getDb()
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email))
  if (existing) return { ok: false as const, error: 'Someone already has an account with that email.' }
  // A new link replaces any earlier unused link for the same email.
  await db.update(userInvites).set({ revokedAt: new Date() }).where(and(eq(userInvites.email, email), isNull(userInvites.usedAt), isNull(userInvites.revokedAt)))
  const token = `inv_${randomToken(32)}`
  const expiresAt = new Date(Date.now() + INVITE_HOURS * 3_600_000)
  const [row] = await db.insert(userInvites).values({ email, name: input.name.trim(), role: input.role, tokenHash: sha256(token), createdBy, expiresAt }).returning({ id: userInvites.id })
  return { ok: true as const, inviteId: row.id, token, url: inviteUrl(token), expiresAt }
}

const statusOf = (row: { usedAt: Date | null; revokedAt: Date | null; expiresAt: Date }): InviteStatus =>
  row.usedAt ? 'used' : row.revokedAt ? 'revoked' : row.expiresAt.getTime() <= Date.now() ? 'expired' : 'pending'

export async function listInvites(limit = 50) {
  const rows = await getDb()
    .select({ id: userInvites.id, email: userInvites.email, name: userInvites.name, role: userInvites.role, createdAt: userInvites.createdAt, expiresAt: userInvites.expiresAt, usedAt: userInvites.usedAt, revokedAt: userInvites.revokedAt, createdByName: users.name })
    .from(userInvites)
    .leftJoin(users, eq(users.id, userInvites.createdBy))
    .orderBy(desc(userInvites.createdAt))
    .limit(limit)
  return rows.map((row) => ({ ...row, status: statusOf(row) }))
}

export async function revokeInvite(id: string) {
  const rows = await getDb().update(userInvites).set({ revokedAt: new Date() }).where(and(eq(userInvites.id, id), isNull(userInvites.usedAt), isNull(userInvites.revokedAt))).returning({ id: userInvites.id })
  return rows.length > 0
}

// For the setup page: the invite behind a token, only while it can still be used. Never returns the hash.
export async function getValidInvite(token: string) {
  if (!invitePattern.test(token)) return null
  const [row] = await getDb()
    .select({ id: userInvites.id, email: userInvites.email, name: userInvites.name, role: userInvites.role, expiresAt: userInvites.expiresAt })
    .from(userInvites)
    .where(and(eq(userInvites.tokenHash, sha256(token)), isNull(userInvites.usedAt), isNull(userInvites.revokedAt), gt(userInvites.expiresAt, new Date())))
  return row ?? null
}

// Sets the password and creates the account. Single use: the invite is claimed in the same transaction.
export async function acceptInvite(token: string, password: string): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  if (password.length < MIN_PASSWORD_LENGTH) return { ok: false, error: `Use at least ${MIN_PASSWORD_LENGTH} characters.` }
  if (password.length > 200) return { ok: false, error: 'That password is too long.' }
  if (!invitePattern.test(token)) return { ok: false, error: 'This link is not valid.' }
  const passwordHash = await hashPassword(password)
  return getDb().transaction(async (tx) => {
    const [invite] = await tx
      .update(userInvites)
      .set({ usedAt: new Date() })
      .where(and(eq(userInvites.tokenHash, sha256(token)), isNull(userInvites.usedAt), isNull(userInvites.revokedAt), gt(userInvites.expiresAt, new Date())))
      .returning()
    if (!invite) return { ok: false as const, error: 'This link has expired, was already used or was withdrawn. Ask an admin for a new one.' }
    const [existing] = await tx.select({ id: users.id }).from(users).where(eq(users.email, invite.email))
    if (existing) {
      tx.rollback()
    }
    const [user] = await tx.insert(users).values({ email: invite.email, name: invite.name, role: invite.role, passwordHash }).returning({ id: users.id })
    await tx.update(userInvites).set({ userId: user.id }).where(eq(userInvites.id, invite.id))
    return { ok: true as const, userId: user.id }
  }).catch((error: unknown) => {
    if (error instanceof Error && /rollback/i.test(error.message)) return { ok: false as const, error: 'An account with this email already exists. Sign in instead.' }
    throw error
  })
}
