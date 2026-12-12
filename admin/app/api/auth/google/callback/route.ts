import { NextResponse, type NextRequest } from 'next/server'
import { eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { createSession } from '@/lib/auth'
import { safeEqual } from '@/lib/crypto'
import { appUrl, finishGoogleSignIn, GOOGLE_STATE_COOKIE, googleConfigured } from '@/lib/google'
import { clientIp, rateLimit } from '@/lib/ratelimit'

const back = (error: string) => {
  const res = NextResponse.redirect(`${appUrl()}/login?error=${error}`)
  res.cookies.delete({ name: GOOGLE_STATE_COOKIE, path: '/api/auth/google' })
  return res
}

export async function GET(request: NextRequest) {
  if (!googleConfigured()) return back('google-off')
  const params = request.nextUrl.searchParams
  if (params.get('error')) return back('google-cancelled')

  const [savedState, verifier] = (request.cookies.get(GOOGLE_STATE_COOKIE)?.value ?? '').split('.')
  const state = params.get('state') ?? ''
  const code = params.get('code') ?? ''
  if (!savedState || !verifier || !code || !safeEqual(savedState, state)) return back('google-failed')

  const limit = rateLimit(`google:${clientIp(request.headers)}`, 20, 15 * 60_000)
  if (!limit.ok) return back('google-limit')

  let profile
  try {
    profile = await finishGoogleSignIn(code, verifier)
  } catch (err) {
    console.error('[google sign-in]', err)
    return back('google-failed')
  }
  if (!profile.emailVerified) return back('google-unverified')

  const [user] = await getDb().select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, profile.email))
  if (!user) return back('google-no-account')

  await createSession(user.id)
  const res = NextResponse.redirect(`${appUrl()}/`)
  res.cookies.delete({ name: GOOGLE_STATE_COOKIE, path: '/api/auth/google' })
  return res
}
