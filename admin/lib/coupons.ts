import 'server-only'
import { randomInt } from 'node:crypto'
import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import type { Actor } from './crm'
import { formatRupees } from './intake'
import { escapeHtml, sendMail } from './mail'

// Scholarship and discount codes for the course. The brand site checks a code through
// /api/public/coupons/validate before checkout; a verified payment that used one is counted here once.

// The courses a code can be for. The brand site sends the course id and its current fee when it checks a code,
// so a percent code follows price changes made in the Website editor; these fees are the fallback.
// Codes made before courses were added carry the digital marketing name, so they stay digital-marketing-only.
export const COURSES = [
  { id: 'rmdm', name: 'Roadmap to Digital Marketing 2.0', fee: 97_000, prefix: 'RMDM', path: (code: string) => `/courses/enrol?code=${encodeURIComponent(code)}` },
  { id: 'pbc', name: 'Personal Branding & Content Creation 101', fee: 14_999, prefix: 'PBC', path: (code: string) => `/courses/personal-branding?coupon=${encodeURIComponent(code)}` },
  { id: 'pbc-mentorship', name: 'Personal Branding & Content Creation 101: Live Cohort + Mentorship', fee: 24_999, prefix: 'PBCM', path: (code: string) => `/courses/personal-branding-mentorship?coupon=${encodeURIComponent(code)}` },
] as const
export type CourseId = (typeof COURSES)[number]['id']
export const courseOf = (idOrName: string | null | undefined) => COURSES.find((c) => c.id === idOrName || c.name === idOrName) ?? COURSES[0]
export const COURSE_NAME = COURSES[0].name
// Course fee in rupees. A percent coupon is worked out from this; no coupon takes more than the fee off.
export const COURSE_FEE: number = COURSES[0].fee
export const CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,31}$/

const { coupons, couponRecipients, couponRedemptions } = schema
type Db = ReturnType<typeof getDb>
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

export type Coupon = typeof coupons.$inferSelect
export type CouponKind = 'fixed' | 'percent'
export type CouponStatus = 'active' | 'expired' | 'used_up' | 'disabled'
export type CouponReason = 'not_found' | 'expired' | 'used_up' | 'not_for_you' | 'disabled' | 'wrong_course'

// Codes people can read aloud and type: no 0/O, 1/I/L, 5/S or 2/Z.
const ALPHABET = 'ABCDEFGHJKMNPQRTUVWXY346789'
export function generateCode(prefix = 'RMDM') {
  const block = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
  return `${prefix}-${block()}-${block()}`
}

export const normaliseCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, '')

// Rupees off the fee, rounded down, never below ₹1 or above the fee.
export function offRupees(kind: CouponKind | string, value: number, fee = COURSE_FEE) {
  const raw = kind === 'percent' ? (fee * value) / 100 : value
  return Math.min(fee, Math.max(1, Math.floor(raw)))
}

export const couponLabel = (kind: CouponKind | string, value: number, fee = COURSE_FEE) => `${formatRupees(offRupees(kind, value, fee))} off`
export const describeDiscount = (kind: CouponKind | string, value: number, fee = COURSE_FEE) => (kind === 'percent' ? `${value}% of the fee (${couponLabel(kind, value, fee)})` : couponLabel(kind, value, fee))

export function couponStatus(c: Pick<Coupon, 'disabled' | 'expiresAt' | 'uses' | 'maxUses'>, now = new Date()): CouponStatus {
  if (c.disabled) return 'disabled'
  if (c.expiresAt && c.expiresAt.getTime() <= now.getTime()) return 'expired'
  if (c.uses >= c.maxUses) return 'used_up'
  return 'active'
}

export const brandSiteUrl = () => (process.env.BRAND_SITE_URL || (process.env.NODE_ENV === 'production' ? 'https://tarunspeaks.in' : 'http://localhost:3000')).replace(/\/+$/, '')
export const enrolUrl = (code: string, course?: string | null) => `${brandSiteUrl()}${courseOf(course).path(code)}`

// ---- Validation (public endpoint) ----

export type Validation = { ok: true; code: string; offRupees: number; label: string } | { ok: false; reason: CouponReason }

export async function validateCoupon(rawCode: string, rawEmail: string, now = new Date(), opts: { course?: string; fee?: number } = {}): Promise<Validation> {
  const code = normaliseCode(rawCode)
  if (!CODE_PATTERN.test(code)) return { ok: false, reason: 'not_found' }
  const db = getDb()
  const [c] = await db.select().from(coupons).where(eq(coupons.code, code))
  if (!c) return { ok: false, reason: 'not_found' }
  const status = couponStatus(c, now)
  if (status !== 'active') return { ok: false, reason: status }
  if (c.restricted) {
    const email = rawEmail.trim().toLowerCase()
    const [mine] = email ? await db.select({ id: couponRecipients.id }).from(couponRecipients).where(and(eq(couponRecipients.couponId, c.id), eq(couponRecipients.email, email))) : []
    if (!mine) return { ok: false, reason: 'not_for_you' }
  }
  // A site that does not say which course is the digital marketing checkout (the only one before courses were added).
  const course = courseOf(c.course)
  if (course.id !== (opts.course || 'rmdm')) return { ok: false, reason: 'wrong_course' }
  const fee = opts.fee && opts.fee >= 1 && opts.fee <= 10_00_000 ? Math.floor(opts.fee) : course.fee
  const off = offRupees(c.kind, c.value, fee)
  return { ok: true, code: c.code, offRupees: off, label: `${formatRupees(off)} off` }
}

// ---- Creating and managing ----

export type RecipientInput = { email: string; name?: string | null; contactId?: string | null }
export type CouponInput = {
  code: string
  kind: CouponKind
  value: number
  expiresAt: Date | null
  maxUses: number
  note: string | null
  recipients: RecipientInput[]
  restricted: boolean
  course?: CourseId
}

export class CouponError extends Error {}

export async function createCoupon(input: CouponInput, actor: Actor): Promise<Coupon> {
  const code = normaliseCode(input.code)
  if (!CODE_PATTERN.test(code)) throw new CouponError('Use 3 to 32 letters, numbers or dashes, starting with a letter or number.')
  if (input.kind === 'percent' && (input.value <= 0 || input.value > 100)) throw new CouponError('A percentage must be between 1 and 100.')
  const course = courseOf(input.course)
  if (input.kind === 'fixed' && (input.value < 1 || input.value > course.fee)) throw new CouponError(`A fixed discount must be between ₹1 and ${formatRupees(course.fee)} (the ${course.name} fee).`)
  if (input.restricted && !input.recipients.length) throw new CouponError('Add at least one person, or make the code open to anyone.')
  const db = getDb()
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(coupons)
      .values({ code, kind: input.kind, value: input.value, course: course.name, expiresAt: input.expiresAt, maxUses: input.maxUses, restricted: input.restricted, note: input.note, createdBy: actor.userId ?? null })
      .onConflictDoNothing({ target: coupons.code })
      .returning()
    if (!row) throw new CouponError(`${code} already exists. Choose another code or generate one.`)
    const unique = [...new Map(input.recipients.map((r) => [r.email.trim().toLowerCase(), r])).entries()]
    if (unique.length) {
      await tx.insert(couponRecipients).values(unique.map(([email, r]) => ({ couponId: row.id, email, name: r.name ?? null, contactId: r.contactId ?? (null as string | null) })))
    }
    return row
  })
}

// Links recipients typed as plain emails to the people already in the CRM.
export async function matchContacts(emails: string[]) {
  if (!emails.length) return new Map<string, { id: string; name: string }>()
  const rows = await getDb().select({ id: schema.contacts.id, email: schema.contacts.email, name: schema.contacts.name }).from(schema.contacts).where(inArray(schema.contacts.email, emails))
  return new Map(rows.map((r) => [r.email, { id: r.id, name: r.name }]))
}

export async function setCouponDisabled(id: string, disabled: boolean) {
  const [row] = await getDb().update(coupons).set({ disabled }).where(eq(coupons.id, id)).returning({ id: coupons.id })
  return Boolean(row)
}

// Only a code nobody has used can be deleted, so payment history keeps its coupon.
export async function deleteCoupon(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const [row] = await getDb()
    .delete(coupons)
    .where(and(eq(coupons.id, id), eq(coupons.uses, 0), sql`not exists (select 1 from coupon_redemptions r where r.coupon_id = ${coupons.id})`))
    .returning({ id: coupons.id })
  return row ? { ok: true } : { ok: false, error: 'This code has been used, so it is kept with the payment history. Disable it instead.' }
}

export async function listCoupons() {
  const db = getDb()
  const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt)).limit(500)
  const recipients = rows.length ? await db.select().from(couponRecipients).where(inArray(couponRecipients.couponId, rows.map((r) => r.id))) : []
  const by = new Map<string, (typeof recipients)[number][]>()
  for (const r of recipients) by.set(r.couponId, [...(by.get(r.couponId) ?? []), r])
  return rows.map((c) => ({ ...c, status: couponStatus(c), recipients: by.get(c.id) ?? [] }))
}

export async function getCoupon(id: string) {
  const db = getDb()
  const [c] = await db.select().from(coupons).where(eq(coupons.id, id))
  if (!c) return null
  const [recipients, redemptions] = await Promise.all([
    db.select().from(couponRecipients).where(eq(couponRecipients.couponId, id)).orderBy(couponRecipients.createdAt),
    db.select().from(couponRedemptions).where(eq(couponRedemptions.couponId, id)).orderBy(desc(couponRedemptions.createdAt)),
  ])
  return { ...c, status: couponStatus(c), recipients, redemptions }
}

// ---- Emails ----

export function couponEmail(input: { code: string; kind: string; value: number; expiresAt: Date | null; name?: string | null; message?: string | null; course?: string | null }) {
  const course = courseOf(input.course)
  const COURSE_NAME = course.name
  const off = couponLabel(input.kind, input.value, course.fee)
  const link = enrolUrl(input.code, course.id)
  const expires = input.expiresAt ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata' }).format(input.expiresAt) : null
  const greeting = input.name ? `Hi ${input.name.split(/\s+/)[0]},` : 'Hello,'
  const subject = `Your scholarship code for ${COURSE_NAME}`
  const lines = [
    greeting,
    '',
    `Here is your scholarship code for ${COURSE_NAME}: ${input.code}`,
    `It takes ${off} the course fee${expires ? ` and can be used until ${expires}` : ''}.`,
    ...(input.message ? ['', input.message] : []),
    '',
    `Enrol with the code applied: ${link}`,
    '',
    'Team TarunSpeaks',
  ]
  const text = lines.join('\n')
  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#f3f5f9;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f9;padding:24px 0;"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td style="background:#1526b4;padding:16px 24px;color:#ffffff;font-size:15px;font-weight:bold;">#TARUNSPEAKS</td></tr>
<tr><td style="padding:24px;color:#1c2333;font-size:15px;line-height:1.6;">
<p style="margin:0 0 12px;">${escapeHtml(greeting)}</p>
<p style="margin:0 0 16px;">Here is your scholarship code for <b>${escapeHtml(COURSE_NAME)}</b>.</p>
<p style="margin:0 0 16px;text-align:center;"><span style="display:inline-block;padding:12px 20px;border:2px dashed #1526b4;border-radius:6px;font-size:22px;font-weight:bold;letter-spacing:2px;color:#1526b4;">${escapeHtml(input.code)}</span></p>
<p style="margin:0 0 16px;">It takes <b>${escapeHtml(off)}</b> the course fee${expires ? ` and can be used until <b>${escapeHtml(expires)}</b>` : ''}.</p>
${input.message ? `<p style="margin:0 0 16px;white-space:pre-wrap;">${escapeHtml(input.message)}</p>` : ''}
<p style="margin:24px 0;text-align:center;"><a href="${escapeHtml(link)}" style="display:inline-block;background:#1526b4;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold;">Enrol with your code</a></p>
<p style="margin:0;color:#4a5468;font-size:13px;">Or open ${escapeHtml(link)}</p>
<p style="margin:24px 0 0;">Team TarunSpeaks</p>
</td></tr></table></td></tr></table></body></html>`
  return { subject, text, html }
}

// Emails the code to the chosen recipients (all of them when none are named), records when, and notes it on
// each person's timeline. Without RESEND_API_KEY the emails land in the Outbox as logged.
export async function sendCouponEmails(couponId: string, opts: { recipientIds?: string[]; message?: string | null; actor: Actor }) {
  const db = getDb()
  const [c] = await db.select().from(coupons).where(eq(coupons.id, couponId))
  if (!c) throw new CouponError('That code no longer exists.')
  const where = opts.recipientIds?.length ? and(eq(couponRecipients.couponId, couponId), inArray(couponRecipients.id, opts.recipientIds)) : eq(couponRecipients.couponId, couponId)
  const recipients = await db.select().from(couponRecipients).where(where)
  const results: { email: string; status: string; error: string | null }[] = []
  for (const r of recipients) {
    const mail = couponEmail({ code: c.code, kind: c.kind, value: c.value, expiresAt: c.expiresAt, name: r.name, message: opts.message, course: c.course })
    const sent = await sendMail({ to: r.email, ...mail })
    results.push({ email: r.email, status: sent.status, error: sent.error })
    if (sent.status === 'failed') continue
    await db.update(couponRecipients).set({ sentAt: new Date(), sendCount: sql`${couponRecipients.sendCount} + 1` }).where(eq(couponRecipients.id, r.id))
    const contactId = r.contactId ?? (await matchContacts([r.email])).get(r.email)?.id ?? null
    if (contactId) {
      const [lead] = await db.select({ id: schema.leads.id }).from(schema.leads).where(eq(schema.leads.contactId, contactId)).orderBy(desc(schema.leads.createdAt)).limit(1)
      await db.insert(schema.activities).values({
        contactId,
        leadId: lead?.id ?? null,
        kind: 'note',
        body: `Code ${c.code} for ${courseOf(c.course).name} (${couponLabel(c.kind, c.value, courseOf(c.course).fee)}) ${r.sendCount ? 'emailed again' : 'emailed'}${sent.status === 'logged' ? ' (saved to the Outbox: email sending is not set up)' : ''}.`,
        userId: opts.actor.userId ?? null,
      })
    }
  }
  return results
}

// ---- Redemption (from a verified course payment; once per payment) ----

export async function redeemCoupon(tx: Tx, input: { code: string; paymentId: string; email: string; amount: number }) {
  const code = normaliseCode(input.code)
  if (!code) return { redeemed: false as const, reason: 'no_code' }
  const [c] = await tx.select().from(coupons).where(eq(coupons.code, code))
  if (!c) return { redeemed: false as const, reason: 'not_found' }
  const [claimed] = await tx
    .insert(couponRedemptions)
    .values({ couponId: c.id, paymentId: input.paymentId, email: input.email.toLowerCase(), amount: input.amount, offRupees: offRupees(c.kind, c.value, courseOf(c.course).fee) })
    .onConflictDoNothing({ target: couponRedemptions.paymentId })
    .returning({ id: couponRedemptions.id })
  if (!claimed) return { redeemed: false as const, reason: 'already_recorded' }
  // The payment is real either way, so it is always counted, even past max uses or expiry.
  await tx.update(coupons).set({ uses: sql`${coupons.uses} + 1` }).where(eq(coupons.id, c.id))
  await tx.update(couponRecipients).set({ redeemedAt: new Date() }).where(and(eq(couponRecipients.couponId, c.id), eq(couponRecipients.email, input.email.toLowerCase())))
  return { redeemed: true as const, couponId: c.id }
}
