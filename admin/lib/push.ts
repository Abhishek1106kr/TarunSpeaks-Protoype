import 'server-only'
// Web push through Firebase Cloud Messaging. Every function here is safe to call when push is not set up: it does
// nothing. Sending never throws into the caller; failures are logged and dead tokens are removed.
import { and, eq, inArray } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { runAfterResponse } from './background'
import { readPushConfig, type ServiceAccount } from './push-config'

const { pushTokens, users } = schema

export type PushMessage = { title: string; body: string; link: string }
export type PushResult = { sent: number; failed: number; removed: number; skipped?: 'not-configured' | 'no-devices' }

// FCM's per-token errors that mean the token will never work again.
const DEAD_TOKEN_CODES = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'])
// Also reported for a malformed token, but equally for a malformed message: only trusted when another token in the
// same batch went through (so the message itself was fine).
const INVALID_ARGUMENT = 'messaging/invalid-argument'
const BATCH = 500
const APP_NAME = 'tarunspeaks-push'

const log = (what: string, error: unknown) => console.error(`Push: ${what}:`, error instanceof Error ? error.message : error)

async function messagingFor(account: ServiceAccount) {
  const { cert, getApps, initializeApp } = await import('firebase-admin/app')
  const { getMessaging } = await import('firebase-admin/messaging')
  const app = getApps().find((a) => a.name === APP_NAME) ?? initializeApp({ credential: cert(account), projectId: account.projectId }, APP_NAME)
  return getMessaging(app)
}

const appOrigin = () => (process.env.APP_URL || '').replace(/\/+$/, '')

// Same-origin paths only: the service worker resolves the link against its own origin.
const safePath = (link: string) => (link.startsWith('/') && !link.startsWith('//') ? link : '/')

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

export async function notifyUsers(userIds: string[], message: PushMessage): Promise<PushResult> {
  const result: PushResult = { sent: 0, failed: 0, removed: 0 }
  const config = readPushConfig()
  if (!config.configured) return { ...result, skipped: 'not-configured' }
  const ids = [...new Set(userIds)].filter(Boolean)
  if (!ids.length) return { ...result, skipped: 'no-devices' }
  try {
    const db = getDb()
    const rows = await db.select({ id: pushTokens.id, token: pushTokens.token }).from(pushTokens).where(inArray(pushTokens.userId, ids))
    if (!rows.length) return { ...result, skipped: 'no-devices' }
    const messaging = await messagingFor(config.serviceAccount)
    const link = safePath(message.link)
    const origin = appOrigin()
    const data = { title: clip(message.title, 120), body: clip(message.body, 400), link }

    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH)
      try {
        // Data-only: the service worker draws the notification (so it never shows twice) and opens `link` on click.
        // fcmOptions.link must be HTTPS, so it is only set when APP_URL is.
        const response = await messaging.sendEachForMulticast({
          tokens: batch.map((r) => r.token),
          data,
          webpush: { headers: { Urgency: 'high', TTL: String(24 * 3600) }, ...(origin.startsWith('https://') ? { fcmOptions: { link: `${origin}${link}` } } : {}) },
        })
        const anyOk = response.responses.some((r) => r.success)
        const ok: string[] = []
        const dead: string[] = []
        response.responses.forEach((r, n) => {
          const row = batch[n]
          if (!row) return
          if (r.success) return void ok.push(row.id)
          const code = r.error?.code ?? ''
          if (DEAD_TOKEN_CODES.has(code) || (code === INVALID_ARGUMENT && anyOk)) dead.push(row.id)
          else log(`send failed (${code || 'unknown'})`, r.error)
        })
        result.sent += ok.length
        result.failed += batch.length - ok.length
        if (dead.length) {
          await db.delete(pushTokens).where(inArray(pushTokens.id, dead))
          result.removed += dead.length
        }
        if (ok.length) await db.update(pushTokens).set({ lastSeenAt: new Date() }).where(inArray(pushTokens.id, ok))
      } catch (error) {
        result.failed += batch.length
        log('batch failed', error)
      }
    }
  } catch (error) {
    log('notify failed', error)
  }
  return result
}

// Same people as the CMS approval emails: OWNER_EMAIL users who have an account, otherwise every admin.
export async function approverUserIds(): Promise<string[]> {
  const db = getDb()
  const owner = (process.env.OWNER_EMAIL ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
  if (owner.length) {
    const rows = await db.select({ id: users.id }).from(users).where(inArray(users.email, owner))
    if (rows.length) return rows.map((r) => r.id)
  }
  return adminUserIds()
}

export async function adminUserIds(): Promise<string[]> {
  const rows = await getDb().select({ id: users.id }).from(users).where(eq(users.role, 'admin'))
  return rows.map((r) => r.id)
}

export async function notifyApprovers(message: PushMessage): Promise<PushResult> {
  if (!readPushConfig().configured) return { sent: 0, failed: 0, removed: 0, skipped: 'not-configured' }
  try {
    return await notifyUsers(await approverUserIds(), message)
  } catch (error) {
    log('approvers lookup failed', error)
    return { sent: 0, failed: 0, removed: 0 }
  }
}

export async function notifyAdmins(message: PushMessage): Promise<PushResult> {
  if (!readPushConfig().configured) return { sent: 0, failed: 0, removed: 0, skipped: 'not-configured' }
  try {
    return await notifyUsers(await adminUserIds(), message)
  } catch (error) {
    log('admins lookup failed', error)
    return { sent: 0, failed: 0, removed: 0 }
  }
}

// Fire-and-forget: inside a request, after the response is sent (next/server `after`); elsewhere (scheduled agents,
// scripts, tests) as a detached promise. Returns at once and never throws.
export function inBackground(task: () => Promise<unknown>) {
  if (!readPushConfig().configured) return
  runAfterResponse('Push: background task failed', task)
}

// ---------- Devices (Settings) ----------

export type PushDevice = { id: string; label: string; createdAt: Date; lastSeenAt: Date; tail: string }

export async function listPushDevices(userId: string): Promise<PushDevice[]> {
  const rows = await getDb()
    .select({ id: pushTokens.id, label: pushTokens.label, token: pushTokens.token, createdAt: pushTokens.createdAt, lastSeenAt: pushTokens.lastSeenAt })
    .from(pushTokens)
    .where(eq(pushTokens.userId, userId))
    .orderBy(pushTokens.createdAt)
  // Only the token's last characters leave the server, enough for the browser to recognise itself.
  return rows.map(({ token, ...row }) => ({ ...row, tail: token.slice(-16) }))
}

// A token belongs to one browser profile; if another person signs in there, it moves to them.
export async function savePushToken(userId: string, token: string, label: string) {
  const now = new Date()
  await getDb()
    .insert(pushTokens)
    .values({ userId, token, label: label.slice(0, 120), lastSeenAt: now })
    .onConflictDoUpdate({ target: pushTokens.token, set: { userId, label: label.slice(0, 120), lastSeenAt: now } })
}

export async function removePushToken(userId: string, by: { token: string } | { id: string }): Promise<boolean> {
  const match = 'token' in by ? eq(pushTokens.token, by.token) : eq(pushTokens.id, by.id)
  const rows = await getDb()
    .delete(pushTokens)
    .where(and(eq(pushTokens.userId, userId), match))
    .returning({ id: pushTokens.id })
  return rows.length > 0
}
