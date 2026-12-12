import 'server-only'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { randomToken } from './crypto'
import { appUrl, googleConfigured } from './google'

// Google Calendar for the whole panel: one connected Google account whose calendar receives every meeting
// scheduled here, and whose events show in the panel's calendar. Uses the same OAuth client as Google sign-in.

export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events'
export const GCAL_STATE_COOKIE = 'ts_gcal_oauth'
export const GCAL_COOKIE_PATH = '/api/google-calendar'
const API = 'https://www.googleapis.com/calendar/v3'
const CONNECTION_ID = 'workspace'

export const calendarConfigured = googleConfigured
export const calendarRedirectUri = () => `${appUrl()}/api/google-calendar/callback`

// ---- Token encryption (AES-256-GCM). The key comes from GOOGLE_TOKEN_KEY, or the OAuth client secret. ----

function key() {
  const secret = process.env.GOOGLE_TOKEN_KEY || process.env.GOOGLE_CLIENT_SECRET
  if (!secret) throw new Error('Google Calendar is not configured')
  return createHash('sha256').update(`gcal:${secret}`).digest()
}

export function encryptToken(plain: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), data.toString('base64url')].join('.')
}

export function decryptToken(sealed: string) {
  const [version, iv, tag, data] = sealed.split('.')
  if (version !== 'v1' || !iv || !tag || !data) throw new Error('Unreadable token')
  const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64url'))
  decipher.setAuthTag(Buffer.from(tag, 'base64url'))
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8')
}

// ---- OAuth (authorization code with PKCE, offline access so a refresh token comes back). ----

export function startCalendarConnect(loginHint?: string) {
  const state = randomToken(24)
  const verifier = randomToken(48)
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? '',
    redirect_uri: calendarRedirectUri(),
    response_type: 'code',
    scope: `openid email ${CALENDAR_SCOPE}`,
    state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
  })
  if (loginHint) params.set('login_hint', loginHint)
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params}`, cookie: `${state}.${verifier}` }
}

type TokenResponse = { access_token?: string; refresh_token?: string; expires_in?: number; scope?: string; id_token?: string }

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID ?? '', client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '', ...body }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new GoogleCalendarError(`Google token request failed (${res.status})`, res.status)
  return (await res.json()) as TokenResponse
}

export async function finishCalendarConnect(code: string, verifier: string, userId: string) {
  const token = await tokenRequest({ code, redirect_uri: calendarRedirectUri(), grant_type: 'authorization_code', code_verifier: verifier })
  if (!token.access_token) throw new GoogleCalendarError('Google returned no access token')
  if (!token.refresh_token) throw new GoogleCalendarError('Google returned no refresh token. Remove the panel from your Google account permissions and connect again.')
  if (!(token.scope ?? '').split(' ').includes(CALENDAR_SCOPE)) throw new GoogleCalendarError('Calendar access was not granted. Tick the calendar permission when Google asks.')

  const info = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${token.access_token}` }, signal: AbortSignal.timeout(10_000) })
  const email = info.ok ? (((await info.json()) as { email?: string }).email ?? '') : ''

  const row = { googleEmail: email || 'Google account', refreshTokenEnc: encryptToken(token.refresh_token), connectedBy: userId, connectedAt: new Date(), lastError: null, calendarId: 'primary' }
  await getDb().insert(schema.googleCalendarConnections).values({ id: CONNECTION_ID, ...row }).onConflictDoUpdate({ target: schema.googleCalendarConnections.id, set: row })
  accessCache = null
  return { email: row.googleEmail }
}

export async function getConnection() {
  if (!calendarConfigured()) return null
  const [row] = await getDb().select().from(schema.googleCalendarConnections).where(eq(schema.googleCalendarConnections.id, CONNECTION_ID))
  return row ?? null
}

export async function disconnectCalendar() {
  const conn = await getConnection()
  if (conn) {
    try {
      // Revoke at Google too, so the panel no longer holds any access. Best effort.
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(decryptToken(conn.refreshTokenEnc))}`, { method: 'POST', signal: AbortSignal.timeout(10_000) })
    } catch {}
  }
  await getDb().delete(schema.googleCalendarConnections).where(eq(schema.googleCalendarConnections.id, CONNECTION_ID))
  accessCache = null
}

// ---- Calendar API ----

export class GoogleCalendarError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message)
  }
}

let accessCache: { token: string; expires: number; sealed: string } | null = null

async function accessToken(conn: { refreshTokenEnc: string }) {
  if (accessCache && accessCache.sealed === conn.refreshTokenEnc && accessCache.expires > Date.now() + 60_000) return accessCache.token
  let refresh: string
  try {
    refresh = decryptToken(conn.refreshTokenEnc)
  } catch {
    throw new GoogleCalendarError('The saved Google connection can no longer be read. Connect Google Calendar again.', 401)
  }
  let token: TokenResponse
  try {
    token = await tokenRequest({ refresh_token: refresh, grant_type: 'refresh_token' })
  } catch (err) {
    if (err instanceof GoogleCalendarError && (err.status === 400 || err.status === 401)) {
      await markError('Google refused the saved access. Connect Google Calendar again.')
      throw new GoogleCalendarError('Google refused the saved access. Connect Google Calendar again.', 401)
    }
    throw err
  }
  if (!token.access_token) throw new GoogleCalendarError('Google returned no access token')
  accessCache = { token: token.access_token, expires: Date.now() + (token.expires_in ?? 3600) * 1000, sealed: conn.refreshTokenEnc }
  return token.access_token
}

async function markError(message: string | null) {
  await getDb().update(schema.googleCalendarConnections).set({ lastError: message }).where(eq(schema.googleCalendarConnections.id, CONNECTION_ID))
}

async function call<T>(conn: { refreshTokenEnc: string }, method: string, path: string, body?: unknown): Promise<T | null> {
  const token = await accessToken(conn)
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  })
  if (res.status === 204 || res.status === 410) return null
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new GoogleCalendarError(`Google Calendar ${method} failed (${res.status})${detail ? `: ${detail.slice(0, 200)}` : ''}`, res.status)
  }
  return (await res.json()) as T
}

export type GoogleEvent = {
  id: string
  status?: string
  summary?: string
  description?: string
  location?: string
  htmlLink?: string
  hangoutLink?: string
  start?: { dateTime?: string; date?: string; timeZone?: string }
  end?: { dateTime?: string; date?: string; timeZone?: string }
  attendees?: { email?: string; responseStatus?: string }[]
  conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] }
  extendedProperties?: { private?: Record<string, string> }
}

export type MeetingEventInput = {
  meetingId: string
  title: string
  description?: string | null
  location?: string | null
  startsAt: Date
  endsAt: Date
  attendees: string[]
  withMeet: boolean
}

const timeZone = () => process.env.APP_TIMEZONE || 'Asia/Kolkata'

export function eventBody(input: MeetingEventInput, opts: { newMeet: boolean }) {
  return {
    summary: input.title,
    description: input.description ?? undefined,
    location: input.location ?? undefined,
    start: { dateTime: input.startsAt.toISOString(), timeZone: timeZone() },
    end: { dateTime: input.endsAt.toISOString(), timeZone: timeZone() },
    attendees: input.attendees.map((email) => ({ email })),
    extendedProperties: { private: { tsMeetingId: input.meetingId } },
    ...(opts.newMeet ? { conferenceData: { createRequest: { requestId: `ts-${input.meetingId}`, conferenceSolutionKey: { type: 'hangoutsMeet' } } } } : {}),
  }
}

export const meetLinkOf = (event: GoogleEvent) => event.hangoutLink ?? event.conferenceData?.entryPoints?.find((e) => e.entryPointType === 'video')?.uri ?? null

const calendarPath = (conn: { calendarId: string }) => `/calendars/${encodeURIComponent(conn.calendarId)}/events`

export async function insertEvent(conn: { refreshTokenEnc: string; calendarId: string }, input: MeetingEventInput) {
  const event = await call<GoogleEvent>(conn, 'POST', `${calendarPath(conn)}?conferenceDataVersion=1&sendUpdates=all`, eventBody(input, { newMeet: input.withMeet }))
  if (!event) throw new GoogleCalendarError('Google returned no event')
  return event
}

export async function patchEvent(conn: { refreshTokenEnc: string; calendarId: string }, eventId: string, input: MeetingEventInput, opts: { addMeet: boolean }) {
  return call<GoogleEvent>(conn, 'PATCH', `${calendarPath(conn)}/${encodeURIComponent(eventId)}?conferenceDataVersion=1&sendUpdates=all`, eventBody(input, { newMeet: opts.addMeet }))
}

export async function getEvent(conn: { refreshTokenEnc: string; calendarId: string }, eventId: string) {
  try {
    return await call<GoogleEvent>(conn, 'GET', `${calendarPath(conn)}/${encodeURIComponent(eventId)}`)
  } catch (err) {
    if (err instanceof GoogleCalendarError && err.status === 404) return null
    throw err
  }
}

export async function deleteEvent(conn: { refreshTokenEnc: string; calendarId: string }, eventId: string) {
  try {
    await call(conn, 'DELETE', `${calendarPath(conn)}/${encodeURIComponent(eventId)}?sendUpdates=all`)
  } catch (err) {
    // Already gone at Google: nothing left to cancel.
    if (err instanceof GoogleCalendarError && err.status === 404) return
    throw err
  }
}

export async function listEvents(conn: { refreshTokenEnc: string; calendarId: string }, from: Date, to: Date) {
  const out: GoogleEvent[] = []
  let pageToken: string | undefined
  for (let page = 0; page < 5; page++) {
    const params = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: 'true', orderBy: 'startTime', showDeleted: 'true', maxResults: '250' })
    if (pageToken) params.set('pageToken', pageToken)
    const res = await call<{ items?: GoogleEvent[]; nextPageToken?: string }>(conn, 'GET', `${calendarPath(conn)}?${params}`)
    out.push(...(res?.items ?? []))
    pageToken = res?.nextPageToken
    if (!pageToken) break
  }
  await markError(null).catch(() => {})
  return out
}
