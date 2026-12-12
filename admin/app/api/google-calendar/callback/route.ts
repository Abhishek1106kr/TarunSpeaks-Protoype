import { NextResponse, type NextRequest } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { safeEqual } from '@/lib/crypto'
import { appUrl } from '@/lib/google'
import { calendarConfigured, finishCalendarConnect, GCAL_COOKIE_PATH, GCAL_STATE_COOKIE, GoogleCalendarError } from '@/lib/google-calendar'

const back = (status: string, detail?: string) => {
  const params = new URLSearchParams({ section: 'calendar', calendar: status })
  if (detail) params.set('detail', detail.slice(0, 200))
  const res = NextResponse.redirect(`${appUrl()}/settings?${params}`)
  res.cookies.delete({ name: GCAL_STATE_COOKIE, path: GCAL_COOKIE_PATH })
  return res
}

export async function GET(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.redirect(`${appUrl()}/login`)
  if (user.role !== 'admin') return back('admin-only')
  if (!calendarConfigured()) return back('off')
  const params = request.nextUrl.searchParams
  if (params.get('error')) return back('cancelled')

  const [savedState, verifier] = (request.cookies.get(GCAL_STATE_COOKIE)?.value ?? '').split('.')
  const code = params.get('code') ?? ''
  if (!savedState || !verifier || !code || !safeEqual(savedState, params.get('state') ?? '')) return back('failed')

  try {
    await finishCalendarConnect(code, verifier, user.id)
  } catch (err) {
    console.error('[google calendar connect]', err)
    return back('failed', err instanceof GoogleCalendarError ? err.message : undefined)
  }
  return back('connected')
}
