import { pbcCoupons, pbcPlans, type PbcPlanId } from '../../../data/courses'

const rupees = (v: string) => Number(v.replace(/[^0-9]/g, ''))
export const planOf = (id: string) => pbcPlans.find((p) => p.id === id) ?? pbcPlans[0]

export type CouponResult =
  | { ok: true; code: string; plan: PbcPlanId; off: number; total: number; label: string }
  | { ok: false; code: string; message: string }

// Coupon codes live only on the server (data/courses.ts). Each code belongs to one plan, as on Topmate.
export function lookupCoupon(raw: string, planId: string): CouponResult | null {
  const code = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32)
  if (!code) return null
  const hit = pbcCoupons[code]
  if (!hit) return { ok: false, code, message: `${code} is not a valid code for this course.` }
  const plan = planOf(planId)
  if (hit.plan !== plan.id) return { ok: false, code, message: `${code} works on ${planOf(hit.plan).title} only.` }
  const fee = rupees(plan.price)
  const total = rupees(hit.price)
  return { ok: true, code, plan: plan.id, off: fee - total, total, label: hit.label }
}

// Topmate fallback (before Razorpay keys are set): Topmate applies the same code, so the price matches.
export function checkoutLink(planId: string, code?: string) {
  const url = planOf(planId).checkoutUrl
  return code ? `${url}?coupon_code=${encodeURIComponent(code)}` : url
}
