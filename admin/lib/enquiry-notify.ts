// Who is emailed about new website enquiries (a saved list in app_settings), and the email itself.
import { eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { runAfterResponse } from './background'
import { enquiryEmail, isEmail, resolveRecipients, type RecipientSource } from './enquiry-email'
import type { MappedIntake } from './intake'
import { sendMail } from './mail'
import { appUrl } from './setup'

export const ENQUIRY_RECIPIENTS_KEY = 'enquiry_recipients'
export const MAX_RECIPIENTS = 20

const { appSettings, users } = schema

export type RecipientsSetting = {
  saved: string[]
  updatedAt: Date | null
  updatedByName: string | null
  // What is used right now: the saved list, or the fallback when it is empty.
  effective: string[]
  source: RecipientSource
}

async function adminEmails() {
  const rows = await getDb().select({ email: users.email }).from(users).where(eq(users.role, 'admin'))
  return rows.map((r) => r.email)
}

export async function getEnquiryRecipients(): Promise<RecipientsSetting> {
  const [row] = await getDb()
    .select({ value: appSettings.value, updatedAt: appSettings.updatedAt, name: users.name, email: users.email })
    .from(appSettings)
    .leftJoin(users, eq(users.id, appSettings.updatedBy))
    .where(eq(appSettings.key, ENQUIRY_RECIPIENTS_KEY))
  const saved = Array.isArray(row?.value) ? (row.value as unknown[]).filter((v): v is string => typeof v === 'string') : []
  // The admin lookup only runs when neither the saved list nor OWNER_EMAIL decides.
  const decided = resolveRecipients(saved, process.env.OWNER_EMAIL, [])
  const { emails, source } = decided.emails.length ? decided : resolveRecipients(saved, process.env.OWNER_EMAIL, await adminEmails())
  return { saved, updatedAt: row?.updatedAt ?? null, updatedByName: row ? row.name || row.email || null : null, effective: emails, source }
}

export async function saveEnquiryRecipients(emails: string[], userId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const clean = [...new Set(emails.map((e) => e.trim().toLowerCase()))]
  const bad = clean.find((e) => !isEmail(e))
  if (bad) return { ok: false, error: `"${bad}" is not a valid email address.` }
  if (clean.length > MAX_RECIPIENTS) return { ok: false, error: `At most ${MAX_RECIPIENTS} addresses.` }
  const now = new Date()
  await getDb()
    .insert(appSettings)
    .values({ key: ENQUIRY_RECIPIENTS_KEY, value: clean, updatedAt: now, updatedBy: userId })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: clean, updatedAt: now, updatedBy: userId } })
  return { ok: true }
}

// Emails every recipient about one intake. Never throws; returns how many emails were stored or sent.
export async function emailEnquiry(input: { mapped: MappedIntake; payload: unknown; inboxItemId?: string | null; isNewLead: boolean }) {
  let count = 0
  try {
    const { effective } = await getEnquiryRecipients()
    if (!effective.length) return 0
    const payload = input.payload && typeof input.payload === 'object' && !Array.isArray(input.payload) ? (input.payload as Record<string, unknown>) : {}
    const inboxUrl = `${appUrl()}/inbox${input.inboxItemId ? `?item=${encodeURIComponent(input.inboxItemId)}` : ''}`
    const mail = enquiryEmail({ mapped: input.mapped, payload, inboxUrl, isNewLead: input.isNewLead })
    for (const to of effective) {
      const sent = await sendMail({ to, ...mail, replyTo: input.mapped.contact.email })
      if (sent.status !== 'failed') count++
      else console.error('Enquiry email failed:', sent.error)
    }
  } catch (error) {
    console.error('Enquiry email failed:', error instanceof Error ? error.message : error)
  }
  return count
}

// After the intake response is sent.
export function emailEnquiryLater(input: Parameters<typeof emailEnquiry>[0]) {
  runAfterResponse('Enquiry email failed', () => emailEnquiry(input))
}
