import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { appUrl } from '@/lib/google'
import { calendarConfigured, GCAL_COOKIE_PATH, GCAL_STATE_COOKIE, startCalendarConnect } from '@/lib/google-calendar'

const settings = (status: string) => `${appUrl()}/settings?section=calendar&calendar=${status}`

// Admins only: sends the browser to Google to grant calendar access for the whole panel.
export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.redirect(`${appUrl()}/login`)
  if (user.role !== 'admin') return NextResponse.redirect(settings('admin-only'))
  if (!calendarConfigured()) return NextResponse.redirect(settings('off'))
  const { url, cookie } = startCalendarConnect(user.email)
  const res = NextResponse.redirect(url)
  res.cookies.set(GCAL_STATE_COOKIE, cookie, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: GCAL_COOKIE_PATH, maxAge: 600 })
  return res
}
