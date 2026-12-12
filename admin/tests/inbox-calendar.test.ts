import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { eq, like } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'
import { closeDb, getDb, schema } from '@/db'
import { createSession, deleteSession, listCalendar, monthRange, updateSession, weekRange } from '@/lib/calendar'
import { createTask, recordIntake } from '@/lib/crm'
import { getInboxItem, linkInboxItem, listInbox, markAllInboxRead, markInboxRead, unreadCount } from '@/lib/inbox'
import { mapIntake } from '@/lib/intake'
import { companyEnquiryPayload, leadEmailPayload, portfolioInvitePayload } from './payloads'

describe('calendar ranges', () => {
  it('pads a month to whole Monday-start weeks', () => {
    expect(monthRange(2026, 12)).toEqual({ from: '2026-11-30', to: '2027-01-03', monthFrom: '2026-12-01', monthTo: '2026-12-31' })
    expect(weekRange('2026-12-11')).toEqual({ from: '2026-12-07', to: '2026-12-13' })
  })
})

const dbUp = await getDb()
  .select({ id: schema.users.id })
  .from(schema.users)
  .limit(1)
  .then(() => true, () => false)

describe.skipIf(!dbUp)('inbox and calendar data', () => {
  const run = randomBytes(4).toString('hex')
  const emailA = `inbox-${run}-a@example.test`
  const emailB = `inbox-${run}-b@example.test`

  afterAll(async () => {
    const db = getDb()
    await db.delete(schema.inboxItems).where(like(schema.inboxItems.subject, `%${run}%`))
    await db.delete(schema.engagements).where(like(schema.engagements.title, `%${run}%`))
    await db.delete(schema.contacts).where(like(schema.contacts.email, `inbox-${run}-%`))
    await db.delete(schema.organisations).where(like(schema.organisations.name, `%${run}%`))
    await closeDb()
  })

  const intake = async (payload: unknown) => {
    const mapped = mapIntake(payload)
    if (!mapped.ok) throw new Error(mapped.error)
    return recordIntake(mapped.value, payload)
  }

  it('creates an unread inbox item for every submission, linked to its lead', async () => {
    const before = await unreadCount()
    const a = await intake(companyEnquiryPayload(emailA, `Inbox Org ${run}`))
    const b = await intake(leadEmailPayload(emailA)) // joins A's open lead
    const c = await intake(portfolioInvitePayload(emailB, `Inbox Uni ${run}`))
    expect(await unreadCount()).toBe(before + 3)

    const { items } = await listInbox({ status: 'unread', limit: 200 })
    const mine = items.filter((i) => i.contactEmail?.startsWith(`inbox-${run}`))
    expect(mine).toHaveLength(3)
    expect(mine.find((i) => i.source === 'lead-email')?.leadId).toBe(a.leadId)
    expect(b.leadCreated).toBe(false)

    const item = await getInboxItem(mine.find((i) => i.source === 'portfolio-invite')!.id)
    expect(item?.lead?.id).toBe(c.leadId)
    expect(item?.body).toContain('Date and city')
    expect(item?.payload).toMatchObject({ source: 'Portfolio invite form' })
  })

  it('marks read and unread, filters, and re-links to another lead', async () => {
    const [user] = await getDb().select().from(schema.users).limit(1)
    const { items } = await listInbox({ status: 'unread', limit: 200 })
    const mine = items.filter((i) => i.contactEmail?.startsWith(`inbox-${run}`))
    await markInboxRead(mine[0].id, user.id)
    expect((await getInboxItem(mine[0].id))?.readAt).not.toBeNull()
    expect((await listInbox({ status: 'read', limit: 200 })).items.some((i) => i.id === mine[0].id)).toBe(true)
    await markInboxRead(mine[0].id, user.id, false)
    expect((await getInboxItem(mine[0].id))?.readAt).toBeNull()

    const other = mine.find((i) => i.contactEmail === emailB)!
    const target = mine.find((i) => i.contactEmail === emailA)!
    expect(await linkInboxItem(other.id, target.leadId!)).toBe(true)
    expect((await getInboxItem(other.id))?.lead?.id).toBe(target.leadId)
    expect(await linkInboxItem(other.id, '00000000-0000-0000-0000-000000000000')).toBe(false)

    expect(await markAllInboxRead(user.id)).toBeGreaterThanOrEqual(3)
    expect((await listInbox({ status: 'unread', limit: 200 })).items.filter((i) => i.contactEmail?.startsWith(`inbox-${run}`))).toHaveLength(0)
  })

  it('lists sessions and dated tasks in a range, and edits sessions', async () => {
    const [lead] = await getDb().select().from(schema.leads).innerJoin(schema.contacts, eq(schema.contacts.id, schema.leads.contactId)).where(eq(schema.contacts.email, emailB))
    const session = await createSession({ title: `Keynote ${run}`, kind: 'keynote', startsOn: '2027-03-12', city: 'Mumbai', venue: 'Main hall', leadId: lead.leads.id }, { userId: null })
    expect(session?.status).toBe('tentative')
    await createTask({ title: `Confirm venue ${run}`, leadId: lead.leads.id, dueDate: '2027-03-05' }, {})

    const { from, to } = monthRange(2027, 3)
    const cal = await listCalendar(from, to)
    expect(cal.sessions.find((s) => s.id === session!.id)).toMatchObject({ venue: 'Main hall', city: 'Mumbai', leadTitle: lead.leads.title })
    expect(cal.tasks.some((t) => t.title === `Confirm venue ${run}`)).toBe(true)
    expect((await listCalendar('2027-04-01', '2027-04-30')).sessions.some((s) => s.id === session!.id)).toBe(false)

    expect((await updateSession(session!.id, { status: 'confirmed' }))?.status).toBe('confirmed')
    expect(await deleteSession(session!.id)).toBe(true)
    expect(await deleteSession(session!.id)).toBe(false)
  })
})
