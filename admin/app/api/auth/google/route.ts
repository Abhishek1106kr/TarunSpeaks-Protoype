import { NextResponse, type NextRequest } from 'next/server'
import { appUrl, GOOGLE_STATE_COOKIE, googleConfigured, startGoogleSignIn } from '@/lib/google'

export async function GET(request: NextRequest) {
  if (!googleConfigured()) return NextResponse.redirect(`${appUrl()}/login?error=google-off`)
  const hint = request.nextUrl.searchParams.get('email')?.slice(0, 200) || undefined
  const { url, cookie } = startGoogleSignIn(hint)
  const res = NextResponse.redirect(url)
  res.cookies.set(GOOGLE_STATE_COOKIE, cookie, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth/google',
    maxAge: 600,
  })
  return res
}
