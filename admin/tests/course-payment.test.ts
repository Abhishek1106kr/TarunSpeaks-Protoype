import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { eq, inArray, like } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { closeDb, getDb, schema } from '@/db'
import { recordIntake } from '@/lib/crm'
import { enquiryFields, enquirySubject } from '@/lib/enquiry-email'
import { formatRupees, mapIntake } from '@/lib/intake'

// Not a real secret: the intake endpoint only needs 16+ characters in tests.
const FAKE_INTAKE_SECRET = 'test-intake-secret-0123456789' // gitleaks:allow

// The payload exactly as nextjs/lib/razorpay.ts (notifyPayment) sends it.
function coursePaymentPayload(over: Record<string, unknown> = {}) {
  return {
    source: 'Course payment',
    subject: 'Course payment: Asha Example',
    text: 'Course: Roadmap to Digital Marketing 2.0\nAmount: ₹4,999\nPayment: pay_TEST',
    paymentId: 'pay_TEST',
    orderId: 'order_TEST',
    amount: 4999,
    name: 'Asha Example',
    email: 'asha@example.test',
    phone: '+91 90000 00000',
    course: 'Roadmap to Digital Marketing 2.0',
    batch: 'Batch 3',
    scholarshipOff: 1000,
    via: 'checkout',
    submittedAt: '2026-12-12T10:00:00.000Z',
    ...over,
  }
}

describe('course payment mapping', () => {
  it('maps a Razorpay payment to a won-lead intake with its payment record', () => {
    const r = mapIntake(coursePaymentPayload())
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.source).toBe('course-payment')
    expect(r.value.contact).toEqual({ email: 'asha@example.test', name: 'Asha Example', phone: '+91 90000 00000', jobTitle: null })
    expect(r.value.lead.title).toBe('Course payment: ₹4,999 for Roadmap to Digital Marketing 2.0, Batch 3')
    expect(r.value.note.split('\n')[0]).toBe('Paid ₹4,999 for Roadmap to Digital Marketing 2.0, Batch 3 (payment pay_TEST)')
    expect(r.value.payment).toEqual({ paymentId: 'pay_TEST', orderId: 'order_TEST', amount: 4999, course: 'Roadmap to Digital Marketing 2.0', batch: 'Batch 3', scholarshipOff: 1000, via: 'checkout', couponCode: null })
    expect(r.value.lead.details).toMatchObject({ amount: '₹4,999', scholarship: '₹1,000 off', paymentId: 'pay_TEST' })
  })
  it('accepts an empty batch and no scholarship, and rejects a payment without an id', () => {
    const r = mapIntake(coursePaymentPayload({ batch: '', scholarshipOff: undefined }))
    expect(r.ok && r.value.lead.title).toBe('Course payment: ₹4,999 for Roadmap to Digital Marketing 2.0')
    expect(r.ok && r.value.lead.details.scholarship).toBeUndefined()
    expect(mapIntake(coursePaymentPayload({ paymentId: '' })).ok).toBe(false)
    expect(mapIntake(coursePaymentPayload({ amount: -5 })).ok).toBe(false)
  })
  it('formats rupees the Indian way', () => {
    expect(formatRupees(125000)).toBe('₹1,25,000')
    expect(formatRupees(4999.5)).toBe('₹4,999.50')
  })
  it('names the email and lists the payment fields', () => {
    const payload = coursePaymentPayload({ via: 'webhook' })
    const r = mapIntake(payload)
    if (!r.ok) throw new Error(r.error)
    expect(enquirySubject(r.value, payload)).toBe('New course payment: ₹4,999 from Asha Example')
    const fields = Object.fromEntries(enquiryFields(r.value, payload))
    expect(fields).toMatchObject({ Course: 'Roadmap to Digital Marketing 2.0', Batch: 'Batch 3', 'Amount paid': '₹4,999', 'Payment ID': 'pay_TEST', 'Confirmed by': 'Razorpay webhook' })
  })
})

const dbUp = await getDb()
  .select({ id: schema.users.id })
  .from(schema.users)
  .limit(1)
  .then(() => true, () => false)

describe.skipIf(!dbUp)('course payments in the CRM', () => {
  const run = randomBytes(4).toString('hex')
  const email = (n: string) => `pay-${run}-${n}@example.test`
  const pid = (n: string) => `pay_${run}_${n}`
  const saved = process.env.INTAKE_SECRET

  beforeAll(() => {
    process.env.INTAKE_SECRET = FAKE_INTAKE_SECRET
  })
  afterAll(async () => {
    if (saved === undefined) delete process.env.INTAKE_SECRET
    else process.env.INTAKE_SECRET = saved
    const db = getDb()
    await new Promise((r) => setTimeout(r, 300))
    await db.delete(schema.coursePayments).where(like(schema.coursePayments.paymentId, `pay_${run}_%`))
    const people = await db.select({ id: schema.contacts.id }).from(schema.contacts).where(like(schema.contacts.email, `pay-${run}-%`))
    if (people.length) await db.delete(schema.contacts).where(inArray(schema.contacts.id, people.map((p) => p.id)))
    await db.delete(schema.outboxEmails).where(like(schema.outboxEmails.subject, `%Pay ${run}%`))
    await closeDb()
  })

  it('creates a won lead for a new buyer and records nothing on the second delivery', async () => {
    const payload = coursePaymentPayload({ email: email('a'), paymentId: pid('a'), name: `Pay ${run} A` })
    const mapped = mapIntake(payload)
    if (!mapped.ok) throw new Error(mapped.error)
    const first = await recordIntake(mapped.value, payload)
    expect(first.duplicate).toBeUndefined()
    expect(first.leadCreated).toBe(true)
    const db = getDb()
    const [lead] = await db.select().from(schema.leads).where(eq(schema.leads.id, first.leadId))
    expect(lead.stage).toBe('won')
    expect(lead.source).toBe('course-payment')
    const [pay] = await db.select().from(schema.coursePayments).where(eq(schema.coursePayments.paymentId, pid('a')))
    expect(pay).toMatchObject({ amount: 4999, leadId: first.leadId, inboxItemId: first.inboxItemId, contactId: first.contactId })

    const webhook = mapIntake({ ...payload, via: 'webhook' })
    if (!webhook.ok) throw new Error(webhook.error)
    const again = await recordIntake(webhook.value, payload)
    expect(again).toMatchObject({ duplicate: true, leadId: first.leadId, inboxItemId: first.inboxItemId, leadCreated: false })
    const items = await db.select().from(schema.inboxItems).where(eq(schema.inboxItems.contactId, first.contactId))
    expect(items).toHaveLength(1)
    const payments = await db.select().from(schema.coursePayments).where(eq(schema.coursePayments.paymentId, pid('a')))
    expect(payments).toHaveLength(1)
  })

  it('marks the buyer’s open lead won and logs the payment on it', async () => {
    const db = getDb()
    const enquiry = mapIntake({ subject: 'Course question', text: 'Interested', email: email('b'), submittedAt: '2026-12-01T00:00:00Z' })
    if (!enquiry.ok) throw new Error(enquiry.error)
    const open = await recordIntake(enquiry.value, {})
    const payload = coursePaymentPayload({ email: email('b'), paymentId: pid('b'), name: `Pay ${run} B` })
    const mapped = mapIntake(payload)
    if (!mapped.ok) throw new Error(mapped.error)
    const paid = await recordIntake(mapped.value, payload)
    expect(paid.leadId).toBe(open.leadId)
    expect(paid.leadCreated).toBe(false)
    const [lead] = await db.select().from(schema.leads).where(eq(schema.leads.id, open.leadId))
    expect(lead.stage).toBe('won')
    const log = await db.select({ kind: schema.activities.kind, body: schema.activities.body }).from(schema.activities).where(eq(schema.activities.leadId, open.leadId))
    expect(log.map((a) => a.body)).toEqual(expect.arrayContaining([expect.stringContaining('Stage moved from New to Won'), expect.stringContaining(`Paid ₹4,999 for Roadmap to Digital Marketing 2.0, Batch 3 (payment ${pid('b')})`)]))
  })

  it('answers the duplicate delivery through /api/intake with 200 and no second email', async () => {
    const { POST } = await import('@/app/api/intake/route')
    const body = coursePaymentPayload({ email: email('c'), paymentId: pid('c'), name: `Pay ${run} C` })
    const send = (via: string) =>
      POST(new Request('http://localhost/api/intake', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${FAKE_INTAKE_SECRET}`, 'x-forwarded-for': `10.9.${run.length}.1` }, body: JSON.stringify({ ...body, via }) }))
    const count = async () => (await getDb().select({ id: schema.outboxEmails.id }).from(schema.outboxEmails).where(like(schema.outboxEmails.subject, `New course payment: ₹4,999 from Pay ${run} C`))).length
    // The emails go out one recipient at a time after the response: wait until the count settles.
    const mails = async () => {
      let last = -1
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 1000))
        const now = await count()
        if (now === last && now > 0) return now
        last = now
      }
      return last
    }
    const first = await send('checkout')
    expect(first.status).toBe(201)
    const afterFirst = await mails()
    expect(afterFirst).toBeGreaterThan(0)
    const second = await send('webhook')
    expect(second.status).toBe(200)
    expect(await second.json()).toMatchObject({ ok: true, duplicate: true })
    expect(await mails()).toBe(afterFirst)
  })
})
