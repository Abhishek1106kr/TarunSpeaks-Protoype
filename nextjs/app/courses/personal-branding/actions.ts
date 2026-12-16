'use server'

import { checkCoupon, couponMessage } from '../../../lib/razorpay'
import { checkoutLink, lookupCoupon, planOf } from './coupon'

const rupees = (v: string) => Number(v.replace(/[^0-9]/g, ''))

// The course's public codes (e.g. WEBINAR20) first, then codes issued from the admin panel (Coupons), which may be
// restricted to one email: the visitor's email from the form is sent along for that check.
export async function applyCoupon(code: string, plan: string, email = '') {
  const r = lookupCoupon(String(code ?? ''), String(plan ?? ''))
  if (!r) return { ok: false as const, message: 'Enter a code first.' }
  if (r.ok) return { ok: true as const, code: r.code, plan: r.plan, off: r.off, total: r.total, label: r.label, href: checkoutLink(r.plan, r.code) }
  if (r.message.includes(' works on ')) return { ok: false as const, message: r.message }

  const p = planOf(String(plan ?? ''))
  const fee = rupees(p.price)
  const c = await checkCoupon(r.code, String(email ?? '').trim().toLowerCase(), p.id === 'premium' ? 'pbc-mentorship' : 'pbc', fee)
  if (!c.ok) {
    const needsEmail = c.reason === 'not_for_you' && !String(email ?? '').trim()
    return { ok: false as const, message: needsEmail ? 'Enter the email this code was sent to, then apply it again.' : c.reason === 'not_found' ? r.message : couponMessage(c.reason) }
  }
  const off = Math.min(c.off, fee)
  const total = Math.max(fee - off, 1)
  return { ok: true as const, code: c.code, plan: p.id, off: fee - total, total, label: c.label || `₹${off.toLocaleString('en-IN')} off`, href: checkoutLink(p.id) }
}
