'use server'

// Server Actions for Coupons (scholarship codes). Admins create, send, disable and delete; staff can view.
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getDb, schema } from '@/db'
import type { ActionState } from '@/components/ActionForm'
import { requireAdmin } from '../auth'
import { listContacts } from '../crm'
import { COURSES, courseOf, CouponError, createCoupon, deleteCoupon, generateCode, matchContacts, sendCouponEmails, setCouponDisabled, type RecipientInput } from '../coupons'
import { eq } from 'drizzle-orm'

const uuid = z.uuid()
const emailSchema = z.email()

// Recipients come as `recipient` JSON values from the picker ({ email, name, contactId }) plus a free
// `emails` box (comma, space or new line separated).
function readRecipients(formData: FormData): { recipients: RecipientInput[]; error?: string } {
  const out: RecipientInput[] = []
  for (const raw of formData.getAll('recipient')) {
    try {
      const r = JSON.parse(String(raw)) as { email?: unknown; name?: unknown; contactId?: unknown }
      const email = String(r.email ?? '').trim().toLowerCase()
      if (!emailSchema.safeParse(email).success) continue
      out.push({ email, name: typeof r.name === 'string' && r.name ? r.name : null, contactId: typeof r.contactId === 'string' && uuid.safeParse(r.contactId).success ? r.contactId : null })
    } catch {
      // ignore a malformed picker value
    }
  }
  const typed = String(formData.get('emails') ?? '')
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
  for (const email of typed) {
    if (!emailSchema.safeParse(email).success) return { recipients: [], error: `${email} is not a valid email address.` }
    out.push({ email })
  }
  const unique = [...new Map(out.map((r) => [r.email, r])).values()]
  if (unique.length > 200) return { recipients: [], error: 'Send to at most 200 people at a time.' }
  return { recipients: unique }
}

export async function generateCodeAction(course?: string): Promise<string> {
  await requireAdmin()
  const prefix = courseOf(course).prefix
  const db = getDb()
  for (let i = 0; i < 5; i++) {
    const code = generateCode(prefix)
    const [taken] = await db.select({ id: schema.coupons.id }).from(schema.coupons).where(eq(schema.coupons.code, code))
    if (!taken) return code
  }
  return generateCode(prefix)
}

export async function searchPeopleAction(q: string) {
  await requireAdmin()
  const rows = await listContacts(String(q ?? '').slice(0, 100))
  return rows.slice(0, 8).map((r) => ({ contactId: r.id, email: r.email, name: r.name, organisation: r.organisationName }))
}

const createSchema = z.object({
  code: z.string().trim().min(1, 'Enter a code or generate one.').max(32),
  kind: z.enum(['fixed', 'percent']),
  value: z.coerce.number({ message: 'Enter the discount.' }).positive('Enter the discount.'),
  expires: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  maxUses: z.coerce.number().int().min(1, 'Allow at least one use.').max(10_000),
  note: z.string().max(500),
  message: z.string().max(2000),
  course: z.enum(COURSES.map((c) => c.id) as [string, ...string[]]),
})

export async function createCouponAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin()
  const parsed = createSchema.safeParse({
    code: formData.get('code') ?? '',
    kind: formData.get('kind') ?? 'fixed',
    value: formData.get('value') ?? '',
    expires: formData.get('expires') ?? '',
    maxUses: formData.get('maxUses') || 1,
    note: formData.get('note') ?? '',
    message: formData.get('message') ?? '',
    course: formData.get('course') || 'rmdm',
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the form.' }
  const v = parsed.data
  const { recipients, error } = readRecipients(formData)
  if (error) return { error }
  const open = formData.get('open') === 'on'
  // Typed emails that belong to someone in the CRM are linked to that person.
  const known = await matchContacts(recipients.filter((r) => !r.contactId).map((r) => r.email))
  for (const r of recipients) {
    const hit = !r.contactId ? known.get(r.email) : undefined
    if (hit) Object.assign(r, { contactId: hit.id, name: r.name ?? hit.name })
  }
  // The code works until the end of the chosen day, Indian time.
  const expiresAt = v.expires ? new Date(`${v.expires}T23:59:59+05:30`) : null
  if (expiresAt && expiresAt.getTime() < Date.now()) return { error: 'The expiry date is in the past.' }
  try {
    const coupon = await createCoupon({ code: v.code, kind: v.kind, value: v.value, expiresAt, maxUses: v.maxUses, note: v.note.trim() || null, recipients, restricted: !open, course: courseOf(v.course).id }, { userId: admin.id })
    let sent = 0
    if (formData.get('sendNow') === 'on' && recipients.length) {
      const results = await sendCouponEmails(coupon.id, { message: v.message.trim() || null, actor: { userId: admin.id } })
      sent = results.filter((r) => r.status !== 'failed').length
    }
    revalidatePath('/coupons')
    return { ok: true, at: Date.now(), message: `${coupon.code} created${sent ? `, emailed to ${sent} ${sent === 1 ? 'person' : 'people'}` : ''}.` }
  } catch (e) {
    if (e instanceof CouponError) return { error: e.message }
    throw e
  }
}

export async function addRecipientsAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin()
  const couponId = String(formData.get('couponId') ?? '')
  if (!uuid.safeParse(couponId).success) return { error: 'Unknown code.' }
  const { recipients, error } = readRecipients(formData)
  if (error) return { error }
  if (!recipients.length) return { error: 'Choose someone or type an email.' }
  const known = await matchContacts(recipients.filter((r) => !r.contactId).map((r) => r.email))
  const db = getDb()
  const added = await db
    .insert(schema.couponRecipients)
    .values(recipients.map((r) => ({ couponId, email: r.email, name: r.name ?? known.get(r.email)?.name ?? null, contactId: r.contactId ?? known.get(r.email)?.id ?? null })))
    .onConflictDoNothing()
    .returning({ id: schema.couponRecipients.id })
  if (added.length && formData.get('sendNow') === 'on') {
    await sendCouponEmails(couponId, { recipientIds: added.map((a) => a.id), message: String(formData.get('message') ?? '').trim().slice(0, 2000) || null, actor: { userId: admin.id } })
  }
  revalidatePath(`/coupons/${couponId}`)
  return { ok: true, at: Date.now(), message: added.length ? `Added ${added.length}.` : 'They already had this code.' }
}

export async function resendCouponAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin()
  const couponId = String(formData.get('couponId') ?? '')
  if (!uuid.safeParse(couponId).success) return { error: 'Unknown code.' }
  const recipientIds = formData.getAll('recipientId').map(String).filter((id) => uuid.safeParse(id).success)
  try {
    const results = await sendCouponEmails(couponId, { recipientIds, message: String(formData.get('message') ?? '').trim().slice(0, 2000) || null, actor: { userId: admin.id } })
    const failed = results.filter((r) => r.status === 'failed')
    revalidatePath(`/coupons/${couponId}`)
    if (!results.length) return { error: 'Nobody to email: add a person first.' }
    if (failed.length) return { error: `Could not email ${failed.map((f) => f.email).join(', ')}: ${failed[0].error ?? 'send failed'}.` }
    const logged = results.every((r) => r.status === 'logged')
    return { ok: true, at: Date.now(), message: `Emailed ${results.length} ${results.length === 1 ? 'person' : 'people'}${logged ? ' (saved to the Outbox: email sending is not set up)' : ''}.` }
  } catch (e) {
    if (e instanceof CouponError) return { error: e.message }
    throw e
  }
}

export async function toggleCouponAction(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = String(formData.get('couponId') ?? '')
  if (!uuid.safeParse(id).success) return
  await setCouponDisabled(id, formData.get('disabled') === 'true')
  revalidatePath('/coupons')
  revalidatePath(`/coupons/${id}`)
}

export async function deleteCouponAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin()
  const id = String(formData.get('couponId') ?? '')
  if (!uuid.safeParse(id).success) return { error: 'Unknown code.' }
  const result = await deleteCoupon(id)
  if (!result.ok) return { error: result.error }
  revalidatePath('/coupons')
  redirect('/coupons?deleted=1')
}

export async function removeRecipientAction(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = String(formData.get('recipientId') ?? '')
  const couponId = String(formData.get('couponId') ?? '')
  if (!uuid.safeParse(id).success) return
  const db = getDb()
  const [r] = await db.select().from(schema.couponRecipients).where(eq(schema.couponRecipients.id, id))
  if (r && !r.redeemedAt) await db.delete(schema.couponRecipients).where(eq(schema.couponRecipients.id, id))
  revalidatePath(`/coupons/${couponId}`)
}
