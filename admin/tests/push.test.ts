import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { eq, inArray, like } from 'drizzle-orm'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { closeDb, getDb, schema } from '@/db'
import { deviceLabel, parseServiceAccount, PUSH_ENV_VARS, readPushConfig } from '@/lib/push-config'

// firebase-admin is mocked: no network, and each test decides what FCM answers per token.
type FakeResponse = { success: true; messageId: string } | { success: false; error: { code: string; message: string } }
const fcm = vi.hoisted(() => ({
  answer: (token: string): FakeResponse => ({ success: true, messageId: `m-${token}` }),
  sent: [] as { tokens: string[]; data?: Record<string, string>; webpush?: unknown }[],
  throwAll: false,
}))
vi.mock('firebase-admin/app', () => ({
  getApps: () => [],
  cert: (account: unknown) => ({ account }),
  initializeApp: (_options: unknown, name: string) => ({ name }),
}))
vi.mock('firebase-admin/messaging', () => ({
  getMessaging: () => ({
    sendEachForMulticast: async (message: { tokens: string[]; data?: Record<string, string>; webpush?: unknown }) => {
      fcm.sent.push(message)
      if (fcm.throwAll) throw new Error('network down')
      const responses = message.tokens.map((t) => fcm.answer(t))
      return { responses, successCount: responses.filter((r) => r.success).length, failureCount: responses.filter((r) => !r.success).length }
    },
  }),
}))

const { notifyUsers } = await import('@/lib/push')
const { onApprovalQueued, onEnquiryReceived, onSiteChangeProposed } = await import('@/lib/push-triggers')

const account = { type: 'service_account', project_id: 'demo-project', client_email: 'push@demo-project.iam.gserviceaccount.com', private_key: '-----BEGIN PRIVATE KEY-----\\nabc\\n-----END PRIVATE KEY-----\\n' }
const fullEnv = {
  NEXT_PUBLIC_FIREBASE_API_KEY: 'api-key',
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: 'demo-project.firebaseapp.com',
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: 'demo-project',
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '1234567890',
  NEXT_PUBLIC_FIREBASE_APP_ID: '1:1234567890:web:abc',
  NEXT_PUBLIC_FIREBASE_VAPID_KEY: 'vapid-public-key',
  FIREBASE_SERVICE_ACCOUNT: JSON.stringify(account),
}

function setPushEnv(on: boolean) {
  for (const name of PUSH_ENV_VARS) {
    if (on) process.env[name] = fullEnv[name]
    else delete process.env[name]
  }
}

describe('push configuration', () => {
  it('is configured only when every value is set and the service account parses', () => {
    const ok = readPushConfig(fullEnv)
    expect(ok.configured).toBe(true)
    if (ok.configured) {
      expect(ok.web.vapidKey).toBe('vapid-public-key')
      expect(ok.serviceAccount.privateKey).toContain('\n')
    }
    expect(readPushConfig({})).toMatchObject({ configured: false, missing: expect.arrayContaining([...PUSH_ENV_VARS]) })
    expect(readPushConfig({ ...fullEnv, NEXT_PUBLIC_FIREBASE_VAPID_KEY: ' ' })).toMatchObject({ configured: false, missing: ['NEXT_PUBLIC_FIREBASE_VAPID_KEY'] })
    expect(readPushConfig({ ...fullEnv, FIREBASE_SERVICE_ACCOUNT: '{not json' })).toMatchObject({ configured: false, missing: ['FIREBASE_SERVICE_ACCOUNT'] })
  })

  it('accepts the service account raw or base64, and rejects incomplete ones', () => {
    expect(parseServiceAccount(JSON.stringify(account))?.projectId).toBe('demo-project')
    expect(parseServiceAccount(Buffer.from(JSON.stringify(account)).toString('base64'))?.clientEmail).toBe(account.client_email)
    expect(parseServiceAccount(JSON.stringify({ ...account, private_key: '' }))).toBeNull()
    expect(parseServiceAccount('')).toBeNull()
    expect(parseServiceAccount('bm90IGpzb24=')).toBeNull()
  })

  it('names devices from the user agent', () => {
    expect(deviceLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36')).toBe('Chrome on Windows')
    expect(deviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1')).toBe('Safari on iPhone')
    expect(deviceLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0')).toBe('Edge on Windows')
    expect(deviceLabel(null)).toBe('Unknown browser')
  })
})

describe('push when not set up', () => {
  beforeEach(() => {
    setPushEnv(false)
    fcm.sent = []
  })

  it('notifyUsers is a no-op that never touches FCM', async () => {
    expect(await notifyUsers(['00000000-0000-0000-0000-000000000000'], { title: 't', body: 'b', link: '/' })).toEqual({ sent: 0, failed: 0, removed: 0, skipped: 'not-configured' })
    expect(fcm.sent).toHaveLength(0)
  })

  it('the triggers return at once without throwing', async () => {
    expect(() => onSiteChangeProposed({ id: 'x', site: 'brand', title: 'Hero copy', author: async () => 'Someone' })).not.toThrow()
    expect(() => onEnquiryReceived({ inboxItemId: null, subject: 'Enquiry', from: 'A Person' })).not.toThrow()
    expect(() => onApprovalQueued({ id: 'x', agentName: 'Agent', summary: 'Move lead' })).not.toThrow()
    await new Promise((r) => setTimeout(r, 50))
    expect(fcm.sent).toHaveLength(0)
  })
})

const dbUp = await getDb()
  .select({ id: schema.users.id })
  .from(schema.users)
  .limit(1)
  .then(() => true, () => false)

describe.skipIf(!dbUp)('push delivery and token clean-up', () => {
  const run = randomBytes(4).toString('hex')
  const tok = (name: string) => `test-${run}-${name}-${'x'.repeat(40)}`
  const saved = { ...process.env }
  let userId = ''

  beforeEach(async () => {
    setPushEnv(true)
    process.env.APP_URL = 'https://admin.example.test'
    fcm.sent = []
    fcm.throwAll = false
    fcm.answer = (token) => ({ success: true, messageId: `m-${token}` })
    if (!userId) {
      // An admin, so the admin-wide triggers reach this user too.
      ;[{ id: userId }] = await getDb()
        .insert(schema.users)
        .values({ email: `push-${run}@example.test`, name: 'Push Test', passwordHash: 'x', role: 'admin' })
        .returning({ id: schema.users.id })
    }
    await getDb().delete(schema.pushTokens).where(eq(schema.pushTokens.userId, userId))
  })

  afterEach(() => {
    for (const name of [...PUSH_ENV_VARS, 'APP_URL']) {
      if (saved[name] === undefined) delete process.env[name]
      else process.env[name] = saved[name]
    }
  })

  afterAll(async () => {
    const db = getDb()
    await db.delete(schema.pushTokens).where(like(schema.pushTokens.token, `test-${run}-%`))
    await db.delete(schema.users).where(eq(schema.users.email, `push-${run}@example.test`))
    await closeDb()
  })

  async function addTokens(names: string[]) {
    const old = new Date(Date.now() - 86_400_000)
    await getDb()
      .insert(schema.pushTokens)
      .values(names.map((n) => ({ userId, token: tok(n), label: 'Test', lastSeenAt: old })))
  }
  const remaining = async () => (await getDb().select({ token: schema.pushTokens.token, lastSeenAt: schema.pushTokens.lastSeenAt }).from(schema.pushTokens).where(eq(schema.pushTokens.userId, userId))).sort((a, b) => a.token.localeCompare(b.token))

  it('deletes tokens FCM reports dead, keeps the rest, and marks delivered ones as seen', async () => {
    await addTokens(['good', 'gone', 'bad', 'flaky'])
    fcm.answer = (token) =>
      token.includes('-gone-')
        ? { success: false, error: { code: 'messaging/registration-token-not-registered', message: 'gone' } }
        : token.includes('-bad-')
          ? { success: false, error: { code: 'messaging/invalid-argument', message: 'bad token' } }
          : token.includes('-flaky-')
            ? { success: false, error: { code: 'messaging/internal-error', message: 'try later' } }
            : { success: true, messageId: 'ok' }
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    const result = await notifyUsers([userId], { title: 'Hello', body: 'World', link: '/inbox?item=1' })
    errors.mockRestore()
    expect(result).toEqual({ sent: 1, failed: 3, removed: 2 })

    const rows = await remaining()
    expect(rows.map((r) => r.token)).toEqual([tok('flaky'), tok('good')])
    const good = rows.find((r) => r.token === tok('good'))!
    expect(Date.now() - good.lastSeenAt.getTime()).toBeLessThan(60_000)
    const flaky = rows.find((r) => r.token === tok('flaky'))!
    expect(Date.now() - flaky.lastSeenAt.getTime()).toBeGreaterThan(3_600_000)

    // Data-only message with a same-origin path; the HTTPS link for FCM is absolute.
    expect(fcm.sent[0].data).toEqual({ title: 'Hello', body: 'World', link: '/inbox?item=1' })
    expect(fcm.sent[0].webpush).toMatchObject({ fcmOptions: { link: 'https://admin.example.test/inbox?item=1' } })
  })

  it('keeps tokens on invalid-argument when nothing in the batch went through (the message may be at fault)', async () => {
    await addTokens(['a', 'b'])
    fcm.answer = () => ({ success: false, error: { code: 'messaging/invalid-argument', message: 'bad' } })
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await notifyUsers([userId], { title: 't', body: 'b', link: '/' })).toEqual({ sent: 0, failed: 2, removed: 0 })
    errors.mockRestore()
    expect(await remaining()).toHaveLength(2)
  })

  it('never throws when FCM itself fails, and refuses off-site links', async () => {
    await addTokens(['c'])
    fcm.throwAll = true
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(notifyUsers([userId], { title: 't', body: 'b', link: 'https://evil.example/' })).resolves.toEqual({ sent: 0, failed: 1, removed: 0 })
    errors.mockRestore()
    expect(fcm.sent[0].data?.link).toBe('/')
    expect(await remaining()).toHaveLength(1)
  })

  it('a trigger outside a request sends in the background', async () => {
    await addTokens(['d'])
    onApprovalQueued({ id: 'x', agentName: 'Test agent', summary: 'Move a lead to proposal' })
    await vi.waitFor(() => expect(fcm.sent.some((m) => m.tokens.includes(tok('d')))).toBe(true), { timeout: 15_000 })
    const message = fcm.sent.find((m) => m.tokens.includes(tok('d')))!
    expect(message.data).toMatchObject({ title: 'Approval needed: Test agent', link: '/approvals' })
    // Let the background update finish before the next test clears the rows.
    await vi.waitFor(async () => expect((await remaining())[0].lastSeenAt.getTime()).toBeGreaterThan(Date.now() - 60_000))
  })

  it('removes nothing for users without devices', async () => {
    const result = await notifyUsers([userId], { title: 't', body: 'b', link: '/' })
    expect(result.skipped).toBe('no-devices')
    expect(await getDb().select().from(schema.pushTokens).where(inArray(schema.pushTokens.userId, [userId]))).toHaveLength(0)
  })
})
