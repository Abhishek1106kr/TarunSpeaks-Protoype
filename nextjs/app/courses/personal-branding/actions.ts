'use server'

import { checkoutLink, lookupCoupon } from './coupon'

export async function applyCoupon(code: string, plan: string) {
  const r = lookupCoupon(String(code ?? ''), String(plan ?? ''))
  if (!r) return { ok: false as const, message: 'Enter a code first.' }
  if (!r.ok) return { ok: false as const, message: r.message }
  return { ok: true as const, code: r.code, plan: r.plan, off: r.off, total: r.total, label: r.label, href: checkoutLink(r.plan, r.code) }
}
