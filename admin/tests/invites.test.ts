import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { eq, like } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'
import { closeDb, getDb, schema } from '@/db'
import { sha256, verifyPassword } from '@/lib/crypto'
import { acceptInvite, createInvite, getValidInvite, listInvites, revokeInvite } from '@/lib/invites'

const dbUp = await getDb()
  .select({ id: schema.users.id })
  .from(schema.users)
  .limit(1)
  .then(() => true, () => false)

describe.skipIf(!dbUp)('staff invites', () => {
  const run = randomBytes(4).toString('hex')
  const email = (n: string) => `invite-${run}-${n}@example.test`
  let adminId = ''

  afterAll(async () => {
    const db = getDb()
    await db.delete(schema.userInvites).where(like(schema.userInvites.email, `invite-${run}-%`))
    await db.delete(schema.users).where(like(schema.users.email, `invite-${run}-%`))
    await closeDb()
  })

  it('creates a 72 hour link, stores only its hash, and accepts it exactly once', async () => {
    ;[{ id: adminId }] = await getDb().select({ id: schema.users.id }).from(schema.users).limit(1)
    const created = await createInvite({ email: email('a'), name: 'Invited Person', role: 'staff' }, adminId)
    if (!created.ok) throw new Error(created.error)
    expect(created.url).toMatch(/\/invite\/inv_[A-Za-z0-9_-]{43}$/)
    const hours = (created.expiresAt.getTime() - Date.now()) / 3_600_000
    expect(hours).toBeGreaterThan(71.9)
    expect(hours).toBeLessThanOrEqual(72)

    const [row] = await getDb().select().from(schema.userInvites).where(eq(schema.userInvites.id, created.inviteId))
    expect(row.tokenHash).toBe(sha256(created.token))
    expect(JSON.stringify(row)).not.toContain(created.token)

    expect((await getValidInvite(created.token))?.email).toBe(email('a'))
    expect((await acceptInvite(created.token, 'short')).ok).toBe(false)
    const accepted = await acceptInvite(created.token, 'a-long-enough-password')
    expect(accepted.ok).toBe(true)
    const [user] = await getDb().select().from(schema.users).where(eq(schema.users.email, email('a')))
    expect(user.role).toBe('staff')
    expect(await verifyPassword('a-long-enough-password', user.passwordHash)).toBe(true)

    // Single use.
    expect((await acceptInvite(created.token, 'another-long-password')).ok).toBe(false)
    expect(await getValidInvite(created.token)).toBeNull()
    expect((await listInvites()).find((i) => i.id === created.inviteId)?.status).toBe('used')
    // No invite for an existing account.
    expect((await createInvite({ email: email('a'), name: 'Again', role: 'staff' }, adminId)).ok).toBe(false)
  })

  it('refuses revoked, replaced and expired links', async () => {
    const first = await createInvite({ email: email('b'), name: 'B', role: 'admin' }, adminId)
    const second = await createInvite({ email: email('b'), name: 'B', role: 'admin' }, adminId)
    if (!first.ok || !second.ok) throw new Error('create failed')
    expect(await getValidInvite(first.token)).toBeNull() // replaced by the newer link
    expect(await revokeInvite(second.inviteId)).toBe(true)
    expect((await acceptInvite(second.token, 'a-long-enough-password')).ok).toBe(false)

    const third = await createInvite({ email: email('c'), name: 'C', role: 'staff' }, adminId)
    if (!third.ok) throw new Error('create failed')
    await getDb().update(schema.userInvites).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(schema.userInvites.id, third.inviteId))
    expect(await getValidInvite(third.token)).toBeNull()
    expect((await acceptInvite(third.token, 'a-long-enough-password')).ok).toBe(false)
    expect((await listInvites()).find((i) => i.id === third.inviteId)?.status).toBe('expired')
    expect(await getValidInvite('inv_not-a-real-token')).toBeNull()
  })
})
