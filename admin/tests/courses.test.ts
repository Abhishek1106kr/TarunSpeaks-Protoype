import 'dotenv/config'
import { and, eq, inArray } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'
import { closeDb, getDb, schema } from '@/db'
import { formatPrice, getCourse, listCourses, proposeCourseEdit } from '@/lib/courses'

// Validation only: every case below is refused before anything is written, so no change request is created.
const dbUp = await getDb()
  .select({ id: schema.users.id })
  .from(schema.users)
  .limit(1)
  .then(() => true, () => false)

// CI starts from an empty database: the checks that compare against real course content need it seeded.
const seeded = dbUp
  ? await getDb()
      .select({ key: schema.siteDocuments.key })
      .from(schema.siteDocuments)
      .where(and(eq(schema.siteDocuments.site, 'brand'), inArray(schema.siteDocuments.key, ['pbc', 'pbcPlans', 'rmdm', 'rmdmCohort'])))
      .then((rows) => rows.length === 4, () => false)
  : false

describe('course price formatting', () => {
  it('normalises rupee amounts', () => {
    expect(formatPrice('14999')).toBe('₹14,999')
    expect(formatPrice('₹ 1,50,000')).toBe('₹1,50,000')
    expect(formatPrice('')).toBe('')
  })
})

describe.skipIf(!seeded)('course edits are validated before a change is proposed', () => {
  const author = { agent: 'course-test' }
  afterAll(() => closeDb())

  it('lists the three courses with their fields', async () => {
    const ids = (await listCourses()).map((c) => c.id)
    expect(ids).toEqual(['pbc', 'pbc-mentorship', 'rmdm'])
    expect((await getCourse('pbc'))?.fields.map((f) => f.name)).toContain('price')
  })

  it('refuses a price that is not an amount', async () => {
    const r = await proposeCourseEdit('pbc', { price: 'abc' }, author)
    expect(r).toEqual({ ok: false, error: 'Price must be an amount in rupees, like ₹14,999.' })
  })

  it('refuses a struck-through price that is not higher than the price', async () => {
    const c = await getCourse('pbc')
    const r = await proposeCourseEdit('pbc', { was: c!.price }, author)
    expect(r).toMatchObject({ ok: false, error: 'The struck-through price must be higher than the price.' })
    const rm = await proposeCourseEdit('rmdm', { was: '₹1' }, author)
    expect(rm).toMatchObject({ ok: false, error: 'The struck-through price must be higher than the price.' })
  })

  it('refuses an unknown field', async () => {
    const r = await proposeCourseEdit('rmdm', { colour: 'red' }, author)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/^Unknown field "colour"/)
  })

  it('refuses an edit that changes nothing', async () => {
    const c = await getCourse('pbc-mentorship')
    expect(await proposeCourseEdit('pbc-mentorship', { price: c!.price, seats: String(c!.seats) }, author)).toEqual({ ok: false, error: 'Nothing changed.' })
  })

  it('refuses more seats taken than seats', async () => {
    const r = await proposeCourseEdit('rmdm', { seatsTotal: '10', seatsTaken: '11' }, author)
    expect(r).toMatchObject({ ok: false, error: 'Seats taken cannot be more than the seats in the batch.' })
  })
})
