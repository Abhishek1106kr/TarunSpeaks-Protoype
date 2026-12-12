// CRM reads and writes shared by the panel (Server Actions), the intake endpoint and the MCP tools.
import { and, asc, count, desc, eq, ilike, inArray, lt, or, sql, type SQL } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import type { Source, Stage } from '@/db/schema'
import { organisationKey, type MappedIntake } from './intake'
import { redeemCoupon } from './coupons'
import { openStages, stageLabel } from './labels'
import { todayIso } from './format'

const { leads, contacts, organisations, activities, tasks, users, agents } = schema

export type Actor = { userId?: string | null; agentId?: string | null; actorLabel?: string | null }

const today = todayIso
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`

type Tx = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0]

async function upsertOrganisation(tx: Tx, name: string | null) {
  if (!name?.trim()) return null
  const nameKey = organisationKey(name)
  await tx.insert(organisations).values({ name: name.trim().replace(/\s+/g, ' '), nameKey }).onConflictDoNothing({ target: organisations.nameKey })
  const [org] = await tx.select({ id: organisations.id }).from(organisations).where(eq(organisations.nameKey, nameKey))
  return org?.id ?? null
}

// Dedupe by email. A later submission fills fields that are still blank; it never overwrites what the team has.
async function upsertContact(tx: Tx, contact: MappedIntake['contact'], organisationId: string | null) {
  const email = contact.email.trim().toLowerCase()
  const [existing] = await tx.select().from(contacts).where(eq(contacts.email, email))
  if (!existing) {
    const [created] = await tx
      .insert(contacts)
      .values({ email, name: contact.name, phone: contact.phone, jobTitle: contact.jobTitle, organisationId })
      .returning({ id: contacts.id })
    return { id: created.id, created: true }
  }
  const patch: Partial<typeof contacts.$inferInsert> = {}
  if (!existing.name && contact.name) patch.name = contact.name
  if (!existing.phone && contact.phone) patch.phone = contact.phone
  if (!existing.jobTitle && contact.jobTitle) patch.jobTitle = contact.jobTitle
  if (!existing.organisationId && organisationId) patch.organisationId = organisationId
  if (Object.keys(patch).length) await tx.update(contacts).set({ ...patch, updatedAt: new Date() }).where(eq(contacts.id, existing.id))
  return { id: existing.id, created: false }
}

const toPayload = (raw: unknown): Record<string, unknown> => (raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {})

export type IntakeRecord = { leadId: string; contactId: string; leadCreated: boolean; contactCreated: boolean; inboxItemId: string; duplicate?: boolean }

export async function recordIntake(mapped: MappedIntake, raw: unknown): Promise<IntakeRecord> {
  return getDb().transaction(async (tx) => {
    // A course payment that was already recorded (checkout confirmation, then Razorpay's webhook): nothing new.
    // Checked before any write; the unique payment_id below also stops two deliveries racing each other.
    if (mapped.payment) {
      const [seen] = await tx.select().from(schema.coursePayments).where(eq(schema.coursePayments.paymentId, mapped.payment.paymentId))
      if (seen) return { leadId: seen.leadId ?? '', contactId: seen.contactId ?? '', leadCreated: false, contactCreated: false, inboxItemId: seen.inboxItemId ?? '', duplicate: true }
    }

    const organisationId = await upsertOrganisation(tx, mapped.organisation)
    const contact = await upsertContact(tx, mapped.contact, organisationId)

    if (mapped.payment) {
      const pay = mapped.payment
      const [claimed] = await tx
        .insert(schema.coursePayments)
        .values({ paymentId: pay.paymentId, orderId: pay.orderId, amount: pay.amount, course: pay.course, batch: pay.batch, scholarshipOff: pay.scholarshipOff || null, via: pay.via, contactId: contact.id })
        .onConflictDoNothing({ target: schema.coursePayments.paymentId })
        .returning({ id: schema.coursePayments.id })
      if (!claimed) {
        const [seen] = await tx.select().from(schema.coursePayments).where(eq(schema.coursePayments.paymentId, pay.paymentId))
        return { leadId: seen?.leadId ?? '', contactId: contact.id, leadCreated: false, contactCreated: false, inboxItemId: seen?.inboxItemId ?? '', duplicate: true }
      }
      if (pay.couponCode) await redeemCoupon(tx, { code: pay.couponCode, paymentId: pay.paymentId, email: mapped.contact.email, amount: pay.amount })

      // The person's newest open lead becomes won; with none open, a new won lead records the sale.
      const [open] = await tx
        .select({ id: leads.id, stage: leads.stage })
        .from(leads)
        .where(and(eq(leads.contactId, contact.id), inArray(leads.stage, openStages)))
        .orderBy(desc(leads.createdAt))
        .limit(1)
      let leadId: string
      if (open) {
        leadId = open.id
        await tx.update(leads).set({ stage: 'won', updatedAt: new Date() }).where(eq(leads.id, open.id))
        await tx.insert(activities).values({ leadId, contactId: contact.id, kind: 'stage', body: `Stage moved from ${stageLabel(open.stage)} to ${stageLabel('won')} (course payment)`, actorLabel: 'Razorpay' })
      } else {
        ;[{ id: leadId }] = await tx
          .insert(leads)
          .values({ title: mapped.lead.title, contactId: contact.id, organisationId, source: mapped.source, stage: 'won', interest: mapped.lead.interest, details: { ...mapped.lead.details, raw } })
          .returning({ id: leads.id })
      }
      const [activity] = await tx.insert(activities).values({ leadId, contactId: contact.id, kind: 'intake', body: mapped.note, actorLabel: 'Razorpay' }).returning({ id: activities.id })
      const [item] = await tx
        .insert(schema.inboxItems)
        .values({ source: mapped.source, subject: mapped.lead.title, body: mapped.note, payload: toPayload(raw), contactId: contact.id, leadId, activityId: activity.id })
        .returning({ id: schema.inboxItems.id })
      await tx.update(schema.coursePayments).set({ leadId, inboxItemId: item.id }).where(eq(schema.coursePayments.id, claimed.id))
      return { leadId, contactId: contact.id, leadCreated: !open, contactCreated: contact.created, inboxItemId: item.id }
    }

    if (mapped.attachToOpenLead) {
      const [open] = await tx
        .select({ id: leads.id })
        .from(leads)
        .where(and(eq(leads.contactId, contact.id), inArray(leads.stage, openStages)))
        .orderBy(desc(leads.createdAt))
        .limit(1)
      if (open) {
        const [activity] = await tx.insert(activities).values({ leadId: open.id, contactId: contact.id, kind: 'intake', body: mapped.note }).returning({ id: activities.id })
        const [item] = await tx
          .insert(schema.inboxItems)
          .values({ source: mapped.source, subject: mapped.lead.title, body: mapped.note, payload: toPayload(raw), contactId: contact.id, leadId: open.id, activityId: activity.id })
          .returning({ id: schema.inboxItems.id })
        await tx.update(leads).set({ updatedAt: new Date() }).where(eq(leads.id, open.id))
        return { leadId: open.id, contactId: contact.id, leadCreated: false, contactCreated: contact.created, inboxItemId: item.id }
      }
    }

    const [lead] = await tx
      .insert(leads)
      .values({
        title: mapped.lead.title,
        contactId: contact.id,
        organisationId,
        source: mapped.source,
        interest: mapped.lead.interest,
        details: { ...mapped.lead.details, raw },
      })
      .returning({ id: leads.id })
    const [activity] = await tx.insert(activities).values({ leadId: lead.id, contactId: contact.id, kind: 'intake', body: mapped.note }).returning({ id: activities.id })
    const [item] = await tx
      .insert(schema.inboxItems)
      .values({ source: mapped.source, subject: mapped.lead.title, body: mapped.note, payload: toPayload(raw), contactId: contact.id, leadId: lead.id, activityId: activity.id })
      .returning({ id: schema.inboxItems.id })
    return { leadId: lead.id, contactId: contact.id, leadCreated: true, contactCreated: contact.created, inboxItemId: item.id }
  })
}

export async function createManualLead(input: { title: string; name: string; email: string; organisation: string; interest: string; note: string }, actor: Actor) {
  return getDb().transaction(async (tx) => {
    const organisationId = await upsertOrganisation(tx, input.organisation || null)
    const contact = await upsertContact(tx, { email: input.email, name: input.name, phone: null, jobTitle: null }, organisationId)
    const [lead] = await tx
      .insert(leads)
      .values({ title: input.title, contactId: contact.id, organisationId, source: 'manual', interest: input.interest || null })
      .returning({ id: leads.id })
    if (input.note) await tx.insert(activities).values({ leadId: lead.id, contactId: contact.id, kind: 'note', body: input.note, ...actor })
    return lead.id
  })
}

export type LeadFilters = { stage?: Stage; source?: Source; q?: string; organisationId?: string; contactId?: string; limit?: number; offset?: number }

function leadWhere(filters: LeadFilters) {
  const where: SQL[] = []
  if (filters.stage) where.push(eq(leads.stage, filters.stage))
  if (filters.source) where.push(eq(leads.source, filters.source))
  if (filters.organisationId) where.push(eq(leads.organisationId, filters.organisationId))
  if (filters.contactId) where.push(eq(leads.contactId, filters.contactId))
  if (filters.q?.trim()) {
    const pattern = like(filters.q.trim())
    where.push(or(ilike(leads.title, pattern), ilike(contacts.name, pattern), ilike(contacts.email, pattern), ilike(organisations.name, pattern), ilike(leads.interest, pattern))!)
  }
  return where.length ? and(...where) : undefined
}

export async function listLeads(filters: LeadFilters = {}) {
  const db = getDb()
  const where = leadWhere(filters)
  const rows = await db
    .select({
      id: leads.id,
      title: leads.title,
      stage: leads.stage,
      source: leads.source,
      interest: leads.interest,
      createdAt: leads.createdAt,
      updatedAt: leads.updatedAt,
      contactId: contacts.id,
      contactName: contacts.name,
      contactEmail: contacts.email,
      organisationId: organisations.id,
      organisationName: organisations.name,
    })
    .from(leads)
    .innerJoin(contacts, eq(contacts.id, leads.contactId))
    .leftJoin(organisations, eq(organisations.id, leads.organisationId))
    .where(where)
    .orderBy(desc(leads.createdAt))
    .limit(Math.min(filters.limit ?? 50, 200))
    .offset(filters.offset ?? 0)
  const [{ total }] = await db
    .select({ total: count() })
    .from(leads)
    .innerJoin(contacts, eq(contacts.id, leads.contactId))
    .leftJoin(organisations, eq(organisations.id, leads.organisationId))
    .where(where)
  return { rows, total }
}

export async function getLead(id: string) {
  const db = getDb()
  const [lead] = await db
    .select({
      id: leads.id,
      title: leads.title,
      stage: leads.stage,
      source: leads.source,
      interest: leads.interest,
      details: leads.details,
      createdAt: leads.createdAt,
      updatedAt: leads.updatedAt,
      contact: { id: contacts.id, name: contacts.name, email: contacts.email, phone: contacts.phone, jobTitle: contacts.jobTitle },
      organisation: { id: organisations.id, name: organisations.name },
    })
    .from(leads)
    .innerJoin(contacts, eq(contacts.id, leads.contactId))
    .leftJoin(organisations, eq(organisations.id, leads.organisationId))
    .where(eq(leads.id, id))
  if (!lead) return null
  const timeline = await db
    .select({ id: activities.id, kind: activities.kind, body: activities.body, createdAt: activities.createdAt, userName: users.name, agentName: agents.name, actorLabel: activities.actorLabel })
    .from(activities)
    .leftJoin(users, eq(users.id, activities.userId))
    .leftJoin(agents, eq(agents.id, activities.agentId))
    .where(eq(activities.leadId, id))
    .orderBy(desc(activities.createdAt))
  const leadTasks = await db.select().from(tasks).where(eq(tasks.leadId, id)).orderBy(asc(tasks.done), asc(tasks.dueDate))
  return { ...lead, organisation: lead.organisation?.id ? lead.organisation : null, timeline, tasks: leadTasks }
}

export async function leadExists(id: string) {
  const [row] = await getDb().select({ id: leads.id, contactId: leads.contactId, stage: leads.stage }).from(leads).where(eq(leads.id, id))
  return row ?? null
}

export async function addNote(leadId: string, body: string, actor: Actor) {
  const lead = await leadExists(leadId)
  if (!lead) return null
  const db = getDb()
  const [note] = await db.insert(activities).values({ leadId, contactId: lead.contactId, kind: 'note', body, ...actor }).returning({ id: activities.id })
  await db.update(leads).set({ updatedAt: new Date() }).where(eq(leads.id, leadId))
  return note.id
}

export async function updateLeadStage(leadId: string, stage: Stage, actor: Actor) {
  const lead = await leadExists(leadId)
  if (!lead) return null
  if (lead.stage === stage) return { from: stage, to: stage, changed: false }
  const db = getDb()
  await db.transaction(async (tx) => {
    await tx.update(leads).set({ stage, updatedAt: new Date() }).where(eq(leads.id, leadId))
    await tx.insert(activities).values({ leadId, contactId: lead.contactId, kind: 'stage', body: `Stage moved from ${stageLabel(lead.stage)} to ${stageLabel(stage)}`, ...actor })
  })
  return { from: lead.stage, to: stage, changed: true }
}

export async function createTask(input: { title: string; leadId?: string | null; dueDate?: string | null; assigneeId?: string | null }, actor: Actor) {
  const db = getDb()
  const lead = input.leadId ? await leadExists(input.leadId) : null
  if (input.leadId && !lead) return null
  const [task] = await db
    .insert(tasks)
    .values({ title: input.title, leadId: lead?.id ?? null, dueDate: input.dueDate || null, assigneeId: input.assigneeId ?? null, createdByUser: actor.userId ?? null, createdByAgent: actor.agentId ?? null })
    .returning()
  if (lead) {
    await db.insert(activities).values({ leadId: lead.id, contactId: lead.contactId, kind: 'task', body: `Task added: ${input.title}${input.dueDate ? `, due ${input.dueDate}` : ''}`, ...actor })
  }
  return task
}

export async function setTaskDone(taskId: string, done: boolean) {
  await getDb().update(tasks).set({ done, completedAt: done ? new Date() : null }).where(eq(tasks.id, taskId))
}

export type TaskFilters = { status?: 'open' | 'done' | 'all'; due?: 'overdue' | 'today' | 'upcoming'; leadId?: string; limit?: number }

export async function listTasks(filters: TaskFilters = {}) {
  const where: SQL[] = []
  const status = filters.status ?? 'open'
  if (status !== 'all') where.push(eq(tasks.done, status === 'done'))
  if (filters.leadId) where.push(eq(tasks.leadId, filters.leadId))
  if (filters.due === 'overdue') where.push(lt(tasks.dueDate, today()))
  if (filters.due === 'today') where.push(eq(tasks.dueDate, today()))
  if (filters.due === 'upcoming') where.push(sql`${tasks.dueDate} > ${today()}`)
  return getDb()
    .select({
      id: tasks.id,
      title: tasks.title,
      dueDate: tasks.dueDate,
      done: tasks.done,
      completedAt: tasks.completedAt,
      createdAt: tasks.createdAt,
      leadId: leads.id,
      leadTitle: leads.title,
      assigneeName: users.name,
    })
    .from(tasks)
    .leftJoin(leads, eq(leads.id, tasks.leadId))
    .leftJoin(users, eq(users.id, tasks.assigneeId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(asc(tasks.done), sql`${tasks.dueDate} asc nulls last`, desc(tasks.createdAt))
    .limit(Math.min(filters.limit ?? 100, 200))
}

export async function dashboardStats() {
  const db = getDb()
  const [byStage, bySource, [{ open }], [{ overdue }], recent, dueTasks] = await Promise.all([
    db.select({ stage: leads.stage, n: count() }).from(leads).groupBy(leads.stage),
    db.select({ source: leads.source, n: count() }).from(leads).groupBy(leads.source),
    db.select({ open: count() }).from(tasks).where(eq(tasks.done, false)),
    db.select({ overdue: count() }).from(tasks).where(and(eq(tasks.done, false), lt(tasks.dueDate, today()))),
    listLeads({ limit: 6 }),
    listTasks({ status: 'open', limit: 6 }),
  ])
  return { byStage, bySource, openTasks: open, overdueTasks: overdue, recent: recent.rows, totalLeads: recent.total, dueTasks }
}

export async function listContacts(q?: string) {
  const db = getDb()
  const pattern = q?.trim() ? like(q.trim()) : null
  return db
    .select({
      id: contacts.id,
      name: contacts.name,
      email: contacts.email,
      phone: contacts.phone,
      jobTitle: contacts.jobTitle,
      organisationId: organisations.id,
      organisationName: organisations.name,
      leadCount: sql<number>`(select count(*)::int from ${leads} where ${leads.contactId} = ${contacts.id})`,
      createdAt: contacts.createdAt,
    })
    .from(contacts)
    .leftJoin(organisations, eq(organisations.id, contacts.organisationId))
    .where(pattern ? or(ilike(contacts.name, pattern), ilike(contacts.email, pattern), ilike(organisations.name, pattern)) : undefined)
    .orderBy(desc(contacts.createdAt))
    .limit(200)
}

export async function getContact(id: string) {
  const [contact] = await getDb()
    .select({ id: contacts.id, name: contacts.name, email: contacts.email, phone: contacts.phone, jobTitle: contacts.jobTitle, createdAt: contacts.createdAt, organisationId: organisations.id, organisationName: organisations.name })
    .from(contacts)
    .leftJoin(organisations, eq(organisations.id, contacts.organisationId))
    .where(eq(contacts.id, id))
  return contact ?? null
}

export async function updateContact(id: string, patch: { name: string; phone: string | null; jobTitle: string | null }) {
  await getDb().update(contacts).set({ ...patch, updatedAt: new Date() }).where(eq(contacts.id, id))
}

export async function listOrganisations(q?: string) {
  const pattern = q?.trim() ? like(q.trim()) : null
  return getDb()
    .select({
      id: organisations.id,
      name: organisations.name,
      contactCount: sql<number>`(select count(*)::int from ${contacts} where ${contacts.organisationId} = ${organisations.id})`,
      leadCount: sql<number>`(select count(*)::int from ${leads} where ${leads.organisationId} = ${organisations.id})`,
      createdAt: organisations.createdAt,
    })
    .from(organisations)
    .where(pattern ? ilike(organisations.name, pattern) : undefined)
    .orderBy(asc(organisations.name))
    .limit(300)
}

export async function getOrganisation(id: string) {
  const db = getDb()
  const [org] = await db.select().from(organisations).where(eq(organisations.id, id))
  if (!org) return null
  const people = await db.select().from(contacts).where(eq(contacts.organisationId, id)).orderBy(asc(contacts.name))
  return { ...org, people }
}

export async function listUsers() {
  return getDb().select({ id: users.id, name: users.name, email: users.email, role: users.role, createdAt: users.createdAt }).from(users).orderBy(asc(users.name))
}

