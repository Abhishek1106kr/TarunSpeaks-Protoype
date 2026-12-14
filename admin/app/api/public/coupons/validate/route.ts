// Checks a scholarship code for the brand site's course checkout.
// POST /api/public/coupons/validate?key=<INTAKE_SECRET>  body { code, email }
//   200 { ok: true, code, offRupees, label }            the code can be used by this email
//   200 { ok: false, reason }                           not_found | expired | used_up | not_for_you | disabled | wrong_course
// Optional in the body: course ('rmdm' | 'pbc' | 'pbc-mentorship', default 'rmdm') and fee (that course's price in rupees).
//   400 bad body, 401 bad key, 429 too many checks from one IP.
// The key may also be sent as "Authorization: Bearer <INTAKE_SECRET>".
import { z } from 'zod'
import { validateCoupon } from '@/lib/coupons'
import { safeEqual } from '@/lib/crypto'
import { clientIp, rateLimit } from '@/lib/ratelimit'
import { bearerToken } from '@/lib/scopes'

export const dynamic = 'force-dynamic'

// Per client IP: 30 checks a minute, enough for typing corrections, too few for guessing codes.
const LIMIT = 30
const body = z.object({ code: z.string().max(64), email: z.string().max(254).optional().default(''), course: z.string().max(40).optional(), fee: z.number().positive().max(10_00_000).optional() })

export async function POST(request: Request) {
  const limit = rateLimit(`coupon:${clientIp(request.headers)}`, LIMIT, 60_000)
  if (!limit.ok) return Response.json({ ok: false, error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } })

  const secret = process.env.INTAKE_SECRET
  if (!secret || secret.length < 16) return Response.json({ ok: false, error: 'Not configured' }, { status: 503 })
  const provided = bearerToken(request.headers.get('authorization')) ?? new URL(request.url).searchParams.get('key')
  if (!provided || !safeEqual(provided, secret)) return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 })

  const parsed = body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return Response.json({ ok: false, error: 'Send { code, email }' }, { status: 400 })
  try {
    return Response.json(await validateCoupon(parsed.data.code, parsed.data.email, new Date(), { course: parsed.data.course, fee: parsed.data.fee }), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('Coupon check failed:', error instanceof Error ? error.message : error)
    return Response.json({ ok: false, error: 'Could not check the code right now' }, { status: 503 })
  }
}
