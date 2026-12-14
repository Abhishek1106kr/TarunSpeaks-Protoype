import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { eq, inArray, like } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { closeDb, getDb, schema } from '@/db'
import { couponEmail, couponStatus, COURSE_FEE, createCoupon, CouponError, generateCode, normaliseCode, offRupees, sendCouponEmails, validateCoupon } from '@/lib/coupons'
import { recordIntake } from '@/lib/crm'
import { mapIntake } from '@/lib/intake'

// Not a real secret: the intake endpoint only needs 16+ characters in tests.
const FAKE_INTAKE_SECRET = 'test-intake-secret-0123456789' // gitleaks:allow

describe('coupon codes and discounts', () => {
  it('generates readable RMDM-XXXX-XXXX codes without look-alike characters', () => {
    const codes = new Set(Array.from({ length: 300 }, () => generateCode()))
    expect(codes.size).toBe(300)
    for (const code of codes) {
      expect(code).toMatch(/^RMDM-[A-Z0-9]{4}-[A-Z0-9]{4}$/)
      expect(code.slice(5)).not.toMatch(/[0O1IL5S2Z]/)
    }
  })
  it('normalises typed codes', () => {
    expect(normaliseCode('  merit-asha ')).toBe('MERIT-ASHA')
  })
  it('works out rupees off: percent of the fee rounded down, never below ₹1 or above the fee', () => {
    expect(offRupees('fixed', 7000)).toBe(7000)
    expect(offRupees('percent', 10)).toBe(9700)
    expect(offRupees('percent', 33.33)).toBe(Math.floor((COURSE_FEE * 33.33) / 100))
    expect(offRupees('percent', 0.0001)).toBe(1)
    expect(offRupees('fixed', 500_000)).toBe(COURSE_FEE)
    expect(offRupees('percent', 150)).toBe(COURSE_FEE)
  })
  it('reports status in priority order', () => {
    const base = { disabled: false, expiresAt: null, uses: 0, maxUses: 1 }
    expect(couponStatus(base)).toBe('active')
    expect(couponStatus({ ...base, uses: 1 })).toBe('used_up')
    expect(couponStatus({ ...base, expiresAt: new Date(Date.now() - 1000), uses: 1 })).toBe('expired')
    expect(couponStatus({ ...base, disabled: true, uses: 1 })).toBe('disabled')
  })
  it('builds the email with the code, discount, expiry, message and enrol link, escaping the message', () => {
    const mail = couponEmail({ code: 'MERIT-ASHA', kind: 'fixed', value: 7000, expiresAt: new Date('2027-01-31T18:29:59Z'), name: 'Asha Example', message: 'Well done <b>Asha</b>' })
    expect(mail.subject).toBe('Your scholarship code for Roadmap to Digital Marketing 2.0')
    expect(mail.text).toContain('MERIT-ASHA')
    expect(mail.text).toContain('₹7,000 off')
    expect(mail.text).toContain('31 January 2027')
    expect(mail.text).toContain('/courses/enrol?code=MERIT-ASHA')
    expect(mail.html).toContain('Well done &lt;b&gt;Asha&lt;/b&gt;')
    expect(mail.text.startsWith('Hi Asha,')).toBe(true)
  })
})

const dbUp = await getDb()
  .select({ id: schema.users.id })
  .from(schema.users)
  .limit(1)
  .then(() => true, () => false)

describe.skipIf(!dbUp)('coupons in the database', () => {
  const run = randomBytes(3).toString('hex').toUpperCase()
  const code = (n: string) => `T${run}-${n}`
  const mail = (n: string) => `cp-${run.toLowerCase()}-${n}@example.test`
  const saved = { resend: process.env.RESEND_API_KEY, intake: process.env.INTAKE_SECRET }

  beforeAll(() => {
    delete process.env.RESEND_API_KEY
    process.env.INTAKE_SECRET = FAKE_INTAKE_SECRET
  })
  afterAll(async () => {
    if (saved.resend !== undefined) process.env.RESEND_API_KEY = saved.resend
    if (saved.intake === undefined) delete process.env.INTAKE_SECRET
    else process.env.INTAKE_SECRET = saved.intake
    const db = getDb()
    await db.delete(schema.coupons).where(like(schema.coupons.code, `T${run}-%`))
    await db.delete(schema.coursePayments).where(like(schema.coursePayments.paymentId, `pay_cp${run}%`))
    const people = await db.select({ id: schema.contacts.id }).from(schema.contacts).where(like(schema.contacts.email, `cp-${run.toLowerCase()}-%`))
    if (people.length) await db.delete(schema.contacts).where(inArray(schema.contacts.id, people.map((p) => p.id)))
    await db.delete(schema.outboxEmails).where(like(schema.outboxEmails.to, `cp-${run.toLowerCase()}-%`))
    await closeDb()
  })

  it('keeps codes unique regardless of case and validates the input', async () => {
    await createCoupon({ code: code('uniq'), kind: 'fixed', value: 5000, expiresAt: null, maxUses: 1, note: null, recipients: [], restricted: false }, {})
    await expect(createCoupon({ code: code('UNIQ').toLowerCase(), kind: 'fixed', value: 5000, expiresAt: null, maxUses: 1, note: null, recipients: [], restricted: false }, {})).rejects.toThrow(CouponError)
    await expect(createCoupon({ code: 'bad code!', kind: 'fixed', value: 5000, expiresAt: null, maxUses: 1, note: null, recipients: [], restricted: false }, {})).rejects.toThrow(/letters, numbers or dashes/)
    await expect(createCoupon({ code: code('pct'), kind: 'percent', value: 120, expiresAt: null, maxUses: 1, note: null, recipients: [], restricted: false }, {})).rejects.toThrow(/between 1 and 100/)
    await expect(createCoupon({ code: code('nobody'), kind: 'fixed', value: 10, expiresAt: null, maxUses: 1, note: null, recipients: [], restricted: true }, {})).rejects.toThrow(/at least one person/)
  })

  it('gives each validation outcome', async () => {
    const mk = (n: string, over: Partial<Parameters<typeof createCoupon>[0]> = {}) =>
      createCoupon({ code: code(n), kind: 'fixed', value: 7000, expiresAt: null, maxUses: 1, note: null, recipients: [{ email: mail('asha') }], restricted: true, ...over }, {})
    await mk('ok')
    await mk('pct', { kind: 'percent', value: 15 })
    await mk('old', { expiresAt: new Date(Date.now() + 60_000) })
    const off = await mk('off')
    await getDb().update(schema.coupons).set({ disabled: true }).where(eq(schema.coupons.id, off.id))
    const full = await mk('full')
    await getDb().update(schema.coupons).set({ uses: 1 }).where(eq(schema.coupons.id, full.id))

    expect(await validateCoupon(code('ok').toLowerCase(), mail('asha').toUpperCase())).toEqual({ ok: true, code: code('OK'), offRupees: 7000, label: '₹7,000 off' })
    expect(await validateCoupon(code('pct'), mail('asha'))).toEqual({ ok: true, code: code('PCT'), offRupees: 14550, label: '₹14,550 off' })
    expect(await validateCoupon(code('ok'), mail('someone-else'))).toEqual({ ok: false, reason: 'not_for_you' })
    expect(await validateCoupon(code('nope'), mail('asha'))).toEqual({ ok: false, reason: 'not_found' })
    expect(await validateCoupon(code('old'), mail('asha'), new Date(Date.now() + 120_000))).toEqual({ ok: false, reason: 'expired' })
    expect(await validateCoupon(code('off'), mail('asha'))).toEqual({ ok: false, reason: 'disabled' })
    expect(await validateCoupon(code('full'), mail('asha'))).toEqual({ ok: false, reason: 'used_up' })
    expect(await validateCoupon(code('uniq'), 'anyone@example.test')).toMatchObject({ ok: true, offRupees: 5000 })
    // Codes are tied to one course. A site that sends no course is the digital marketing checkout.
    await mk('pb', { course: 'pbc', kind: 'percent', value: 20 })
    expect(await validateCoupon(code('pb'), mail('asha'))).toEqual({ ok: false, reason: 'wrong_course' })
    expect(await validateCoupon(code('pb'), mail('asha'), new Date(), { course: 'pbc-mentorship' })).toEqual({ ok: false, reason: 'wrong_course' })
    expect(await validateCoupon(code('pb'), mail('asha'), new Date(), { course: 'pbc' })).toEqual({ ok: true, code: code('PB'), offRupees: 2999, label: '₹2,999 off' })
    // The site's current fee wins, so a percent code follows a price change made in the Website editor.
    expect(await validateCoupon(code('pb'), mail('asha'), new Date(), { course: 'pbc', fee: 20_000 })).toMatchObject({ ok: true, offRupees: 4000 })
    expect(await validateCoupon(code('ok'), mail('asha'), new Date(), { course: 'pbc' })).toEqual({ ok: false, reason: 'wrong_course' })
    await expect(mk('pbbig', { course: 'pbc', value: 20_000 })).rejects.toThrow(/between ₹1 and ₹14,999/)
  })

  it('answers the public endpoint, refusing a bad key', async () => {
    const { POST } = await import('@/app/api/public/coupons/validate/route')
    const call = (key: string, body: unknown) => POST(new Request(`http://localhost/api/public/coupons/validate?key=${key}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.7.${run.length}.2` }, body: JSON.stringify(body) }))
    expect((await call('wrong-key-wrong-key', { code: code('ok'), email: mail('asha') })).status).toBe(401)
    const good = await call(FAKE_INTAKE_SECRET, { code: code('ok'), email: mail('asha') })
    expect(good.status).toBe(200)
    expect(await good.json()).toMatchObject({ ok: true, offRupees: 7000 })
    const nope = await call(FAKE_INTAKE_SECRET, { code: code('nope'), email: mail('asha') })
    expect(await nope.json()).toEqual({ ok: false, reason: 'not_found' })
    expect((await call(FAKE_INTAKE_SECRET, { email: 'x' })).status).toBe(400)
  })

  it('queues one email per person, records when, and notes it on the person', async () => {
    const enquiry = mapIntake({ subject: 'Course question', text: 'Hi', email: mail('mira'), submittedAt: '2026-12-01T00:00:00Z' })
    if (!enquiry.ok) throw new Error(enquiry.error)
    const person = await recordIntake(enquiry.value, {})
    const c = await createCoupon({ code: code('send'), kind: 'fixed', value: 3000, expiresAt: null, maxUses: 2, note: null, recipients: [{ email: mail('mira'), name: 'Mira Example', contactId: person.contactId }, { email: mail('ravi') }], restricted: true }, {})
    const results = await sendCouponEmails(c.id, { message: 'See you in class.', actor: {} })
    expect(results.map((r) => r.status)).toEqual(['logged', 'logged'])
    const db = getDb()
    const outbox = await db.select().from(schema.outboxEmails).where(inArray(schema.outboxEmails.to, [mail('mira'), mail('ravi')]))
    expect(outbox).toHaveLength(2)
    expect(outbox.every((m) => m.subject === 'Your scholarship code for Roadmap to Digital Marketing 2.0' && m.text.includes(code('SEND')) && m.text.includes('See you in class.'))).toBe(true)
    const recips = await db.select().from(schema.couponRecipients).where(eq(schema.couponRecipients.couponId, c.id))
    expect(recips.every((r) => r.sentAt && r.sendCount === 1)).toBe(true)
    const notes = await db.select({ body: schema.activities.body, leadId: schema.activities.leadId }).from(schema.activities).where(eq(schema.activities.contactId, person.contactId))
    expect(notes.find((n) => n.body.includes(`Code ${code('SEND')} for Roadmap to Digital Marketing 2.0`))?.leadId).toBe(person.leadId)
  })

  it('counts a coupon once per verified payment, however often the payment is delivered', async () => {
    const c = await createCoupon({ code: code('pay'), kind: 'fixed', value: 7000, expiresAt: null, maxUses: 1, note: null, recipients: [{ email: mail('buyer') }], restricted: true }, {})
    const payload = {
      source: 'Course payment',
      subject: 'Course payment: Buyer',
      text: 'Paid',
      paymentId: `pay_cp${run}1`,
      orderId: `order_cp${run}1`,
      amount: 90000,
      name: 'Buyer Example',
      email: mail('buyer'),
      phone: '',
      course: 'Roadmap to Digital Marketing 2.0',
      batch: '',
      scholarshipOff: 7000,
      couponCode: code('pay').toLowerCase(),
      via: 'checkout',
      submittedAt: '2026-12-12T10:00:00Z',
    }
    for (const via of ['checkout', 'webhook', 'webhook']) {
      const mapped = mapIntake({ ...payload, via })
      if (!mapped.ok) throw new Error(mapped.error)
      await recordIntake(mapped.value, payload)
    }
    const db = getDb()
    const [after] = await db.select().from(schema.coupons).where(eq(schema.coupons.id, c.id))
    expect(after.uses).toBe(1)
    const redemptions = await db.select().from(schema.couponRedemptions).where(eq(schema.couponRedemptions.couponId, c.id))
    expect(redemptions).toEqual([expect.objectContaining({ paymentId: `pay_cp${run}1`, email: mail('buyer'), amount: 90000, offRupees: 7000 })])
    const [recipient] = await db.select().from(schema.couponRecipients).where(eq(schema.couponRecipients.couponId, c.id))
    expect(recipient.redeemedAt).toBeInstanceOf(Date)
    expect(await validateCoupon(code('pay'), mail('buyer'))).toEqual({ ok: false, reason: 'used_up' })
  })
})
