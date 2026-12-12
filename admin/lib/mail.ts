// Outgoing email. Every message is stored in outbox_emails first. With RESEND_API_KEY it is sent through the Resend
// REST API (plain fetch); without a key it stays as "logged" so the flow can be tested locally from the Outbox page.
import { desc, eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'

export type MailStatus = 'queued' | 'sent' | 'failed' | 'logged'
// replyTo is only used when sending through Resend; the Outbox stores the message itself.
export type Mail = { to: string; subject: string; html: string; text: string; replyTo?: string }

const RESEND_URL = 'https://api.resend.com/emails'

export const escapeHtml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

export async function sendMail({ replyTo, ...mail }: Mail): Promise<{ id: string; status: MailStatus; error: string | null }> {
  const db = getDb()
  const key = process.env.RESEND_API_KEY
  const [row] = await db
    .insert(schema.outboxEmails)
    .values({ ...mail, status: key ? 'queued' : 'logged' })
    .returning({ id: schema.outboxEmails.id })
  if (!key) return { id: row.id, status: 'logged', error: null }

  const from = process.env.MAIL_FROM || 'TarunSpeaks admin <onboarding@resend.dev>'
  let status: MailStatus = 'failed'
  let providerId: string | null = null
  let error: string | null = null
  try {
    const response = await fetch(RESEND_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, html: mail.html, text: mail.text, ...(replyTo ? { reply_to: replyTo } : {}) }),
      signal: AbortSignal.timeout(15_000),
    })
    const body = (await response.json().catch(() => ({}))) as { id?: string; message?: string }
    if (response.ok) {
      status = 'sent'
      providerId = body.id ?? null
    } else error = `Resend ${response.status}: ${body.message ?? response.statusText}`.slice(0, 500)
  } catch (e) {
    error = (e instanceof Error ? e.message : 'Send failed').slice(0, 500)
  }
  await db.update(schema.outboxEmails).set({ status, providerId, error }).where(eq(schema.outboxEmails.id, row.id))
  return { id: row.id, status, error }
}

export async function listOutbox(limit = 50) {
  return getDb()
    .select({
      id: schema.outboxEmails.id,
      to: schema.outboxEmails.to,
      subject: schema.outboxEmails.subject,
      status: schema.outboxEmails.status,
      error: schema.outboxEmails.error,
      createdAt: schema.outboxEmails.createdAt,
      html: schema.outboxEmails.html,
      text: schema.outboxEmails.text,
    })
    .from(schema.outboxEmails)
    .orderBy(desc(schema.outboxEmails.createdAt))
    .limit(Math.min(Math.max(limit, 1), 200)) as Promise<{ id: string; to: string; subject: string; status: MailStatus; error: string | null; createdAt: Date; html: string; text: string }[]>
}
