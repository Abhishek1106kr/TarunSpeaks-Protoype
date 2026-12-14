import { createHmac, timingSafeEqual } from 'node:crypto'

// Razorpay Standard Checkout, over the REST API (no SDK). Server-only: the key secret never reaches the browser.
// Env: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, and optionally COURSE_SCHOLARSHIP_CODES.

export const razorpayConfigured = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)
export const razorpayKeyId = () => process.env.RAZORPAY_KEY_ID ?? ''

function safeEqualHex(a: string, b: string) {
  const x = Buffer.from(a, 'utf8')
  const y = Buffer.from(b, 'utf8')
  return x.length === y.length && timingSafeEqual(x, y)
}

// Checkout returns razorpay_signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret).
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string) {
  const expected = createHmac('sha256', process.env.RAZORPAY_KEY_SECRET ?? '').update(`${orderId}|${paymentId}`).digest('hex')
  return safeEqualHex(expected, signature)
}

// Webhooks carry X-Razorpay-Signature = HMAC_SHA256(raw body, webhook secret).
export function verifyWebhookSignature(rawBody: string, signature: string) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET
  if (!secret) return false
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex')
  return safeEqualHex(expected, signature)
}

// Coupon and scholarship codes are issued from the admin panel (Coupons) and checked there at payment time, for the
// payer's email. The admin's address and key come from CONTACT_WEBHOOK_URL (".../api/intake?key=..."), so the site
// needs no extra setting. COURSE_SCHOLARSHIP_CODES ("CODE=rupees,...") remains as a fallback when no admin is set.
export type CouponCheck = { ok: true; code: string; off: number; label: string } | { ok: false; reason: string }

const couponReasons: Record<string, string> = {
  not_found: 'That code is not valid. Check it with the team, or leave it empty.',
  expired: 'That code has expired. Ask the team for a new one.',
  used_up: 'That code has already been used.',
  not_for_you: 'That code was issued to a different email address. Use the email the code was sent to.',
  disabled: 'That code is no longer active. Ask the team for help.',
  wrong_course: 'That code is for a different course. Check the course page the email linked to.',
}
export const couponMessage = (reason: string) => couponReasons[reason] ?? 'We could not check that code right now. Try again in a minute, or leave it empty.'

// course: 'rmdm' | 'pbc' | 'pbc-mentorship'; fee: that course's price in rupees (a percent code is worked out from it).
export async function checkCoupon(code: string, email: string, course = 'rmdm', fee?: number): Promise<CouponCheck> {
  const wanted = code.trim().toUpperCase()
  if (!wanted) return { ok: true, code: '', off: 0, label: '' }
  const intake = process.env.CONTACT_WEBHOOK_URL
  if (intake) {
    try {
      const url = new URL(intake)
      const key = url.searchParams.get('key') ?? ''
      const res = await fetch(`${url.origin}/api/public/coupons/validate?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: wanted, email, course, ...(fee ? { fee } : {}) }),
        signal: AbortSignal.timeout(8_000),
        cache: 'no-store',
      })
      if (res.ok) {
        const body = (await res.json()) as { ok: boolean; code?: string; offRupees?: number; label?: string; reason?: string }
        if (body.ok && typeof body.offRupees === 'number') return { ok: true, code: body.code ?? wanted, off: Math.max(0, Math.floor(body.offRupees)), label: body.label ?? '' }
        if (!body.ok) return { ok: false, reason: body.reason ?? 'not_found' }
      }
      if (res.status !== 404) return { ok: false, reason: 'unavailable' }
    } catch {
      return { ok: false, reason: 'unavailable' }
    }
  }
  for (const pair of (process.env.COURSE_SCHOLARSHIP_CODES ?? '').split(',')) {
    const [name, off] = pair.split('=').map((s) => s.trim())
    if (name && name.toUpperCase() === wanted && Number(off) > 0) return { ok: true, code: wanted, off: Math.floor(Number(off)), label: '' }
  }
  return { ok: false, reason: 'not_found' }
}

type Order = { id: string; amount: number; currency: string; status: string }

export async function createOrder(amountPaise: number, receipt: string, notes: Record<string, string>): Promise<Order> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { authorization: `Basic ${auth}`, 'content-type': 'application/json' },
    body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt, payment_capture: true, notes }),
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`Razorpay order failed (${res.status})`)
  return (await res.json()) as Order
}

export async function fetchOrder(orderId: string): Promise<Order & { notes?: Record<string, string>; amount_paid?: number }> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')
  const res = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, { headers: { authorization: `Basic ${auth}` }, signal: AbortSignal.timeout(15_000) })
  if (!res.ok) throw new Error(`Razorpay order lookup failed (${res.status})`)
  return res.json()
}

export type PaymentRecord = {
  paymentId: string
  orderId: string
  amount: number // rupees
  name: string
  email: string
  phone: string
  course: string
  batch: string
  scholarshipOff: number
  couponCode: string
  via: 'checkout' | 'webhook'
}

// Tell the admin panel (same CONTACT_WEBHOOK_URL as the forms). The admin keys on paymentId, so the checkout
// confirmation and the webhook for the same payment record it once.
export async function notifyPayment(p: PaymentRecord) {
  const webhook = process.env.CONTACT_WEBHOOK_URL
  if (!webhook) return false
  const lines = [
    `Course payment received: ₹${p.amount.toLocaleString('en-IN')}`,
    `Course: ${p.course}${p.batch ? ` (${p.batch})` : ''}`,
    `Name: ${p.name}`,
    `Email: ${p.email}`,
    `Phone: ${p.phone}`,
    p.scholarshipOff > 0 ? `Coupon ${p.couponCode || ''} applied: ₹${p.scholarshipOff.toLocaleString('en-IN')} off`.replace('  ', ' ') : '',
    `Razorpay payment: ${p.paymentId} (order ${p.orderId})`,
  ].filter(Boolean)
  const res = await fetch(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ source: 'Course payment', subject: `Course payment: ${p.name}`, text: lines.join('\n'), ...p, submittedAt: new Date().toISOString() }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null)
  return Boolean(res?.ok)
}
