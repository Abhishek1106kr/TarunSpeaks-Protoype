'use server'

import { cohortFacts, courseMoney } from '../../../components/course/cohort'
import { pbc, rmdm, rmdmCohort } from '../../../data/courses'
import { lookupCoupon, planOf } from '../personal-branding/coupon'
import { checkCoupon, couponMessage, createOrder, fetchOrder, notifyPayment, razorpayConfigured, razorpayKeyId, verifyPaymentSignature } from '../../../lib/razorpay'

export type StartResult =
  | { ok: true; keyId: string; orderId: string; amount: number; name: string; email: string; phone: string; description: string; couponLabel: string }
  | { ok: false; error: string; field?: 'name' | 'email' | 'phone' | 'code' }

const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? '').trim().slice(0, max)

// Creates the Razorpay order. The amount is decided here, from the published fee and a server-side scholarship
// code, never from anything the browser sends.
export async function startPayment(form: FormData): Promise<StartResult> {
  if (!razorpayConfigured()) return { ok: false, error: 'Online payment is not open yet. Please book a call and the team will share payment details.' }
  const name = clean(form.get('name'), 120)
  const email = clean(form.get('email'), 200).toLowerCase()
  const phone = clean(form.get('phone'), 30)
  const code = clean(form.get('code'), 40)
  if (name.length < 2) return { ok: false, error: 'Please enter your full name.', field: 'name' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Please enter a valid email address.', field: 'email' }
  if (phone.replace(/\D/g, '').length < 10) return { ok: false, error: 'Please enter a phone number with at least 10 digits.', field: 'phone' }
  const course = clean(form.get('course'), 40) === pbc.slug ? pbc.slug : 'rmdm'
  const rupees = (v: string) => Number(v.replace(/[^0-9]/g, ''))
  const plan = planOf(clean(form.get('plan'), 20))
  const fee = course === pbc.slug ? rupees(plan.price) : courseMoney(rmdm.pricing.price, rmdm.pricing.was).fee
  const courseName = course === pbc.slug ? plan.title : rmdm.name
  const batch = course === pbc.slug ? '' : cohortFacts(rmdmCohort).batch

  // A course's own public codes (e.g. WEBINAR20) first, then personal codes issued from the admin panel.
  const local = course === pbc.slug && code ? lookupCoupon(code, plan.id) : null
  let off = 0
  let couponCode = ''
  let couponLabel = ''
  if (local?.ok) {
    off = local.off
    couponCode = local.code
    couponLabel = `${couponCode}, ${local.label}`
  } else if (local && !local.ok && local.message.includes(' works on ')) {
    return { ok: false, error: local.message, field: 'code' }
  } else {
    const coupon = await checkCoupon(code, email, course === pbc.slug ? (plan.id === 'premium' ? 'pbc-mentorship' : 'pbc') : 'rmdm', fee)
    if (!coupon.ok) return { ok: false, error: couponMessage(coupon.reason), field: 'code' }
    off = coupon.off
    couponCode = coupon.code
    couponLabel = off > 0 ? coupon.label || `₹${off.toLocaleString('en-IN')} off` : ''
  }
  const amount = Math.max(fee - off, 1)
  try {
    const order = await createOrder(amount * 100, `course-${Date.now()}`, { name, email, phone, course: courseName, batch, scholarshipOff: String(off), couponCode, plan: course === pbc.slug ? plan.id : '', updatesOnPhone: form.get('updates') ? 'yes' : 'no' })
    return { ok: true, keyId: razorpayKeyId(), orderId: order.id, amount: order.amount, name, email, phone, description: `${courseName}${batch ? `, ${batch}` : ''}`, couponLabel }
  } catch {
    return { ok: false, error: 'We could not start the payment. Please try again in a minute, or book a call.' }
  }
}

export type ConfirmResult = { ok: true; paymentId: string } | { ok: false; error: string }

// Called by Checkout's success handler. The signature proves Razorpay issued this payment for this order.
export async function confirmPayment(input: { orderId: string; paymentId: string; signature: string }): Promise<ConfirmResult> {
  const { orderId, paymentId, signature } = input
  if (!orderId || !paymentId || !signature || !verifyPaymentSignature(orderId, paymentId, signature)) {
    return { ok: false, error: 'We could not verify this payment. If money left your account, write to the team with your payment ID and it will be sorted out.' }
  }
  try {
    const order = await fetchOrder(orderId)
    const n = order.notes ?? {}
    await notifyPayment({ paymentId, orderId, amount: Math.round(order.amount / 100), name: n.name ?? '', email: n.email ?? '', phone: n.phone ?? '', course: n.course ?? rmdm.name, batch: n.batch ?? '', scholarshipOff: Number(n.scholarshipOff ?? 0), couponCode: n.couponCode ?? '', via: 'checkout' })
  } catch {
    // The payment itself is verified; the webhook records it in the admin panel if this notification fails.
  }
  return { ok: true, paymentId }
}
