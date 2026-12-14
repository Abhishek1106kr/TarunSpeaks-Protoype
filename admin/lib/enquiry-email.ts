// The "new website enquiry" email and its recipient rules. Pure (no database), so tests check the fallback and the
// escaping directly (tests/enquiry-email.test.ts).
import type { MappedIntake } from './intake'
import { escapeHtml } from './mail'

const BLUE = '#1526b4'
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const isEmail = (value: string) => value.length <= 200 && EMAIL.test(value)

export const parseEmailList = (value: string | undefined | null) => [
  ...new Set(
    (value ?? '')
      .split(/[,;\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(isEmail),
  ),
]

export type RecipientSource = 'settings' | 'owner' | 'admins'

// Saved list first; when it is empty, OWNER_EMAIL; when that is empty too, every admin.
export function resolveRecipients(saved: string[], ownerEnv: string | undefined, adminEmails: string[]): { emails: string[]; source: RecipientSource } {
  const list = parseEmailList(saved.join(','))
  if (list.length) return { emails: list, source: 'settings' }
  const owner = parseEmailList(ownerEnv)
  if (owner.length) return { emails: owner, source: 'owner' }
  return { emails: parseEmailList(adminEmails.join(',')), source: 'admins' }
}

// 'live': RESEND_API_KEY and MAIL_FROM set. 'test-sender': key only (Resend's test sender, which delivers only to the
// Resend account's own address). 'logging': no key, emails are only stored in the Outbox.
export type MailMode = 'live' | 'test-sender' | 'logging'
export function mailMode(env: Record<string, string | undefined> = process.env): MailMode {
  if (!env.RESEND_API_KEY?.trim()) return 'logging'
  return env.MAIL_FROM?.trim() ? 'live' : 'test-sender'
}

const str = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

// Every submitted field worth reading, in a fixed order, empty ones left out.
export function enquiryFields(mapped: MappedIntake, payload: Record<string, unknown>): [string, string][] {
  const p = (key: string) => str(payload[key])
  const label = (key: string) => p(`${key}Label`) || p(key)
  const details = mapped.lead.details as Record<string, unknown>
  const rows: [string, string][] = [
    ['Name', mapped.contact.name],
    ['Email', mapped.contact.email],
    ['Phone', mapped.contact.phone ?? ''],
    ['Organisation', mapped.organisation ?? ''],
    ['Role', mapped.contact.jobTitle ?? ''],
  ]
  if (mapped.source === 'company-enquiry') {
    rows.push(
      ['Interest', mapped.lead.interest ?? ''],
      ['Request type', label('request')],
      ['Preferred way to talk', label('contactMethod')],
      ['Best time to call', label('callTime')],
      ['Team size', str(details.teamSize)],
      ['Timeline', str(details.timeline)],
      ['Message', p('message')],
    )
  } else if (mapped.source === 'portfolio-invite') {
    rows.push(['Format', p('format')], ['When and where', p('when')], ['Message', p('message')])
  } else if (mapped.source === 'course-payment') {
    rows.push(
      ['Course', str(details.course)],
      ['Batch', str(details.batch)],
      ['Amount paid', str(details.amount)],
      ['Scholarship', str(details.scholarship)],
      ['Scholarship code', str(details.couponCode)],
      ['Payment ID', str(details.paymentId)],
      ['Order ID', str(details.orderId)],
      ['Confirmed by', p('via') === 'webhook' ? 'Razorpay webhook' : p('via') === 'checkout' ? 'Checkout confirmation' : p('via')],
    )
  } else if (mapped.source === 'callback-request') {
    rows.push(
      ['Phone', mapped.contact.phone ?? ''],
      ['Name', mapped.contact.name],
      ['Course', str(details.course)],
      ['Price shown', str(details.priceShown)],
      ['Code applied', str(details.couponCode)],
      ['Question', p('question')],
      ['Page', str(details.page)],
    )
  } else {
    rows.push(['Captured from', str(details.sourceLabel)])
  }
  return rows.filter(([, value]) => value)
}

export function enquirySubject(mapped: MappedIntake, payload: Record<string, unknown>) {
  const org = mapped.organisation ?? ''
  const join = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(', ')
  let subject: string
  if (mapped.source === 'portfolio-invite') subject = `New speaking invitation: ${join(str(payload.format) || 'format not given', org)}`
  else if (mapped.source === 'lead-email') subject = `New email lead: ${mapped.contact.email}`
  else if (mapped.source === 'callback-request') subject = `Call back ${mapped.contact.phone ?? ''} about ${mapped.lead.interest || 'a course'}`
  else if (mapped.source === 'course-payment') subject = `New course payment: ${str(mapped.lead.details.amount)} from ${mapped.contact.name || mapped.contact.email}`
  else subject = `${str(payload.request) === 'consultation' ? 'New consultation request' : 'New enquiry'}: ${join(mapped.lead.interest || 'general', org)}`
  return subject.replace(/[\r\n]+/g, ' ').slice(0, 180)
}

export function enquiryEmail(input: { mapped: MappedIntake; payload: Record<string, unknown>; inboxUrl: string; isNewLead: boolean }) {
  const { mapped, payload } = input
  const subject = enquirySubject(mapped, payload)
  const fields = enquiryFields(mapped, payload)
  const site = mapped.source === 'portfolio-invite' ? 'Tarun Makhija website' : 'TarunSpeaks website'
  const intro =
    mapped.source === 'course-payment'
      ? input.isNewLead
        ? 'A course payment was confirmed by Razorpay and recorded as a won lead.'
        : 'A course payment was confirmed by Razorpay; the buyer’s open lead is now marked won.'
      : input.isNewLead
        ? 'A new enquiry arrived and was added to the pipeline as a lead.'
        : 'This was added to the sender’s open lead.'
  const cell = 'padding:9px 12px;border-top:1px solid #e3e6ee;vertical-align:top;font-size:14px;line-height:1.5;color:#1c2333;'
  const rows = fields
    .map(
      ([k, v]) => `<tr>
<th align="left" scope="row" style="${cell}width:34%;font-weight:bold;color:#4a5468;">${escapeHtml(k)}</th>
<td style="${cell}white-space:pre-wrap;">${escapeHtml(v)}</td>
</tr>`,
    )
    .join('\n')
  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#f3f5f9;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f9;padding:24px 0;"><tr><td align="center">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td style="background:${BLUE};padding:16px 24px;color:#ffffff;font-size:15px;font-weight:bold;">${escapeHtml(site)}</td></tr>
<tr><td style="padding:22px 24px 8px 24px;color:#1c2333;">
<h1 style="margin:0 0 8px 0;font-size:20px;line-height:1.3;">${escapeHtml(subject)}</h1>
<p style="margin:0;font-size:14px;color:#4a5468;">${escapeHtml(intro)} Reply to this email to answer ${escapeHtml(mapped.contact.name || mapped.contact.email)} directly.</p>
</td></tr>
<tr><td style="padding:12px 24px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e3e6ee;border-collapse:collapse;">
${rows}
</table>
</td></tr>
<tr><td style="padding:12px 24px 24px 24px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${BLUE};border-radius:6px;">
<a href="${escapeHtml(input.inboxUrl)}" style="display:inline-block;padding:11px 22px;color:#ffffff;font-size:14px;font-weight:bold;text-decoration:none;">Open in the inbox</a>
</td></tr></table>
</td></tr>
</table>
</td></tr></table>
</body></html>`
  const width = Math.max(...fields.map(([k]) => k.length), 0)
  const text = [subject, '', intro, '', ...fields.map(([k, v]) => `${`${k}:`.padEnd(width + 2)}${v}`), '', `Open in the inbox: ${input.inboxUrl}`].join('\n')
  return { subject, html, text }
}
