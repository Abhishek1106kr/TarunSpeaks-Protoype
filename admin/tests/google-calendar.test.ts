import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { eq, inArray } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { closeDb, getDb, schema } from '@/db'
import { decryptToken, encryptToken, eventBody, startCalendarConnect, CALENDAR_SCOPE } from '@/lib/google-calendar'
import { parseMeetingForm } from '@/lib/meeting-form'
import { cancelMeeting, createMeeting, listMeetingsWithGoogle, updateMeeting, zonedParts, zonedToDate } from '@/lib/meetings'

const saved = { ...process.env }
beforeAll(() => {
  process.env.GOOGLE_CLIENT_ID = 'client-id.apps.googleusercontent.com'
  process.env.GOOGLE_CLIENT_SECRET = 'test-client-secret'
  process.env.APP_URL = 'https://admin.example.test'
  process.env.APP_TIMEZONE = 'Asia/Kolkata'
})
afterAll(() => {
  for (const k of ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'APP_URL', 'APP_TIMEZONE']) {
    if (saved[k] === undefined) delete process.env[k]
    else process.env[k] = saved[k]
  }
})

describe('time zones', () => {
  it('reads form times in the panel time zone (IST is UTC+5:30)', () => {
    expect(zonedToDate('2026-12-15T10:00')?.toISOString()).toBe('2026-12-15T04:30:00.000Z')
    expect(zonedParts(new Date('2026-12-15T04:30:00Z'))).toEqual({ day: '2026-12-15', time: '10:00', local: '2026-12-15T10:00' })
    expect(zonedParts(new Date('2026-12-15T20:00:00Z')).day).toBe('2026-12-16')
    expect(zonedToDate('2026-03-07T12:00', 'America/New_York')?.toISOString()).toBe('2026-03-07T17:00:00.000Z')
    expect(zonedToDate('2026-03-08T12:00', 'America/New_York')?.toISOString()).toBe('2026-03-08T16:00:00.000Z')
    expect(zonedToDate('not a date')).toBeNull()
  })
})

describe('meeting form', () => {
  const form = (fields: Record<string, string>) => {
    const f = new FormData()
    for (const [k, v] of Object.entries(fields)) f.set(k, v)
    return f
  }
  it('parses guests, length and the Meet option', () => {
    const r = parseMeetingForm(form({ title: ' Discovery call ', start: '2026-12-15T10:00', duration: '45', attendees: 'A@Example.com, b@example.com;a@example.com', withMeet: 'on' }))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.title).toBe('Discovery call')
    expect(r.value.attendees).toEqual(['a@example.com', 'b@example.com'])
    expect(r.value.endsAt.getTime() - r.value.startsAt.getTime()).toBe(45 * 60_000)
    expect(r.value.withMeet).toBe(true)
  })
  it('rejects a bad guest email, a missing time and an odd length', () => {
    expect(parseMeetingForm(form({ title: 'x', start: '2026-12-15T10:00', duration: '30', attendees: 'not-an-email' }))).toEqual({ ok: false, error: 'not-an-email is not a valid email address.' })
    expect(parseMeetingForm(form({ title: 'x', start: '', duration: '30' })).ok).toBe(false)
    expect(parseMeetingForm(form({ title: 'x', start: '2026-12-15T10:00', duration: '7' })).ok).toBe(false)
  })
})

describe('Google pieces', () => {
  it('encrypts the refresh token and refuses a tampered one', () => {
    const sealed = encryptToken('1//refresh-token')
    expect(sealed).not.toContain('refresh-token')
    expect(decryptToken(sealed)).toBe('1//refresh-token')
    const parts = sealed.split('.')
    parts[3] = Buffer.from('tampered').toString('base64url')
    expect(() => decryptToken(parts.join('.'))).toThrow()
  })
  it('asks for offline calendar access with PKCE', () => {
    const { url, cookie } = startCalendarConnect('admin@example.com')
    const params = new URL(url).searchParams
    expect(params.get('scope')).toContain(CALENDAR_SCOPE)
    expect(params.get('access_type')).toBe('offline')
    expect(params.get('prompt')).toBe('consent')
    expect(params.get('redirect_uri')).toBe('https://admin.example.test/api/google-calendar/callback')
    expect(params.get('code_challenge_method')).toBe('S256')
    expect(cookie.split('.')[0]).toBe(params.get('state'))
  })
  it('builds an event with guests, the panel id and a Meet request', () => {
    const body = eventBody({ meetingId: 'm1', title: 'Call', startsAt: new Date('2026-12-15T04:30:00Z'), endsAt: new Date('2026-12-15T05:00:00Z'), attendees: ['a@example.com'], withMeet: true }, { newMeet: true })
    expect(body.attendees).toEqual([{ email: 'a@example.com' }])
    expect(body.extendedProperties.private.tsMeetingId).toBe('m1')
    expect(body.conferenceData?.createRequest.conferenceSolutionKey.type).toBe('hangoutsMeet')
    expect(body.start).toEqual({ dateTime: '2026-12-15T04:30:00.000Z', timeZone: 'Asia/Kolkata' })
  })
})

const dbUp = await getDb()
  .select({ id: schema.users.id })
  .from(schema.users)
  .limit(1)
  .then(() => true, () => false)
// Never touch a real connection someone made on this database.
const realConnection = dbUp ? (await getDb().select().from(schema.googleCalendarConnections)).length > 0 : false

type Call = { method: string; url: string; body?: Record<string, unknown> }

describe.skipIf(!dbUp || realConnection)('meetings synced with a mocked Google Calendar', () => {
  const run = randomBytes(4).toString('hex')
  const ids: string[] = []
  let calls: Call[] = []
  let google: Record<string, Record<string, unknown>> = {}
  let counter = 0

  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    const body = typeof init?.body === 'string' && init.body.startsWith('{') ? JSON.parse(init.body) : undefined
    calls.push({ method, url, body })
    const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })
    if (url.startsWith('https://oauth2.googleapis.com/token')) return json({ access_token: 'access-1', expires_in: 3600 })
    const m = /\/calendars\/primary\/events(?:\/([^?]+))?/.exec(url)
    if (!m) return json({ error: 'unexpected' }, 500)
    const id = m[1] ? decodeURIComponent(m[1]) : undefined
    if (method === 'POST') {
      const eventId = `ev${run}${++counter}`
      google[eventId] = { ...body, id: eventId, status: 'confirmed', htmlLink: `https://calendar.google.com/event?eid=${eventId}`, ...(body?.conferenceData ? { hangoutLink: `https://meet.google.com/abc-${counter}` } : {}) }
      return json(google[eventId])
    }
    if (method === 'PATCH' && id) {
      google[id] = { ...google[id], ...body }
      return json(google[id])
    }
    if (method === 'DELETE' && id) {
      google[id] = { ...google[id], status: 'cancelled' }
      return new Response(null, { status: 204 })
    }
    if (method === 'GET' && id) return google[id] ? json(google[id]) : json({}, 404)
    return json({ items: Object.values(google) })
  })

  beforeAll(async () => {
    vi.stubGlobal('fetch', fetchMock)
    await getDb().insert(schema.googleCalendarConnections).values({ id: 'workspace', googleEmail: 'team@example.test', refreshTokenEnc: encryptToken('refresh-1') })
  })
  beforeEach(() => {
    calls = []
  })
  afterAll(async () => {
    vi.unstubAllGlobals()
    const db = getDb()
    if (ids.length) await db.delete(schema.meetings).where(inArray(schema.meetings.id, ids))
    await db.delete(schema.googleCalendarConnections).where(eq(schema.googleCalendarConnections.googleEmail, 'team@example.test'))
    await closeDb()
  })

  const input = (over: Partial<Parameters<typeof createMeeting>[0]> = {}) => ({
    title: `Discovery ${run}`,
    startsAt: new Date('2030-01-15T04:30:00Z'),
    endsAt: new Date('2030-01-15T05:00:00Z'),
    attendees: [`guest-${run}@example.test`],
    withMeet: true,
    location: null,
    description: 'Agenda',
    ...over,
  })

  it('creates the Google event with invitations and a Meet link', async () => {
    const r = await createMeeting(input(), {})
    ids.push(r.meeting.id)
    expect(r.synced).toBe(true)
    const insert = calls.find((c) => c.method === 'POST' && c.url.includes('/events'))
    expect(insert?.url).toContain('sendUpdates=all')
    expect(insert?.url).toContain('conferenceDataVersion=1')
    expect(insert?.body?.attendees).toEqual([{ email: `guest-${run}@example.test` }])
    expect(r.meeting.googleEventId).toMatch(/^ev/)
    expect(r.meeting.meetLink).toMatch(/^https:\/\/meet\.google\.com\//)
  })

  it('patches the event when the meeting moves, without asking for a second Meet link', async () => {
    const r1 = await createMeeting(input({ title: `Move ${run}` }), {})
    ids.push(r1.meeting.id)
    calls = []
    const r = await updateMeeting(r1.meeting.id, input({ title: `Move ${run}`, startsAt: new Date('2030-01-16T04:30:00Z'), endsAt: new Date('2030-01-16T05:30:00Z') }))
    expect(r?.synced).toBe(true)
    const patch = calls.find((c) => c.method === 'PATCH')
    expect(patch?.url).toContain(encodeURIComponent(r1.meeting.googleEventId as string))
    expect(patch?.url).toContain('sendUpdates=all')
    expect(patch?.body?.conferenceData).toBeUndefined()
  })

  it('cancels in Google and emails guests', async () => {
    const r1 = await createMeeting(input({ title: `Cancel ${run}` }), {})
    ids.push(r1.meeting.id)
    calls = []
    expect(await cancelMeeting(r1.meeting.id, {})).toEqual({ synced: true })
    expect(calls.find((c) => c.method === 'DELETE')?.url).toContain('sendUpdates=all')
    const [row] = await getDb().select().from(schema.meetings).where(eq(schema.meetings.id, r1.meeting.id))
    expect(row.status).toBe('cancelled')
  })

  it('pulls changes made in Google and shows the calendar’s own events', async () => {
    google = {}
    const r1 = await createMeeting(input({ title: `Pull ${run}` }), {})
    ids.push(r1.meeting.id)
    const eventId = r1.meeting.googleEventId as string
    // Someone moves it by an hour in Google, and an unrelated event exists there too.
    google[eventId] = { ...google[eventId], start: { dateTime: '2030-01-15T05:30:00Z' }, end: { dateTime: '2030-01-15T06:00:00Z' } }
    google.other = { id: 'other', status: 'confirmed', summary: 'Dentist', start: { dateTime: '2030-01-15T09:00:00Z' }, end: { dateTime: '2030-01-15T10:00:00Z' }, htmlLink: 'https://calendar.google.com/x' }
    const view = await listMeetingsWithGoogle(new Date('2030-01-14T00:00:00Z'), new Date('2030-01-20T00:00:00Z'))
    expect(view.connected).toBe(true)
    const mine = view.meetings.find((m) => m.id === r1.meeting.id)
    expect(mine?.startsAt.toISOString()).toBe('2030-01-15T05:30:00.000Z')
    expect(view.external.map((e) => e.title)).toEqual(['Dentist'])
    // Then cancelled in Google: the panel follows.
    google[eventId] = { ...google[eventId], status: 'cancelled' }
    const again = await listMeetingsWithGoogle(new Date('2030-01-14T00:00:00Z'), new Date('2030-01-20T00:00:00Z'))
    expect(again.meetings.find((m) => m.id === r1.meeting.id)?.status).toBe('cancelled')
  })

  it('keeps the meeting and records the error when Google fails', async () => {
    // The access token is cached from earlier calls, so the next request is the event insert.
    fetchMock.mockImplementationOnce(async () => new Response('backend error', { status: 503 }))
    const r = await createMeeting(input({ title: `Fail ${run}` }), {})
    ids.push(r.meeting.id)
    expect(r.synced).toBe(false)
    expect(r.error).toContain('503')
    expect(r.meeting.syncError).toContain('503')
    expect(r.meeting.googleEventId).toBeNull()
  })
})
