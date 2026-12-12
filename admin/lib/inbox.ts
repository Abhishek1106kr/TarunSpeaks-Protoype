// Inbox: one item per website submission (written by recordIntake), read or unread, linked to its lead.
import { and, count, desc, eq, isNotNull, isNull, type SQL } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import type { Source } from '@/db/schema'

const { inboxItems, contacts, organisations, leads, users } = schema

export type InboxStatus = 'unread' | 'read' | 'all'
export type InboxFilters = { status?: InboxStatus; source?: Source; limit?: number; offset?: number }

export type InboxListItem = {
  id: string
  source: Source
  subject: string
  preview: string
  createdAt: Date
  readAt: Date | null
  contactId: string | null
  contactName: string | null
  contactEmail: string | null
  organisationName: string | null
  leadId: string | null
  leadStage: string | null
}

function where(filters: InboxFilters) {
  const parts: SQL[] = []
  if (filters.status === 'unread') parts.push(isNull(inboxItems.readAt))
  if (filters.status === 'read') parts.push(isNotNull(inboxItems.readAt))
  if (filters.source) parts.push(eq(inboxItems.source, filters.source))
  return parts.length ? and(...parts) : undefined
}

export async function listInbox(filters: InboxFilters = {}): Promise<{ items: InboxListItem[]; total: number }> {
  const db = getDb()
  const w = where(filters)
  const rows = await db
    .select({
      id: inboxItems.id,
      source: inboxItems.source,
      subject: inboxItems.subject,
      body: inboxItems.body,
      createdAt: inboxItems.createdAt,
      readAt: inboxItems.readAt,
      contactId: contacts.id,
      contactName: contacts.name,
      contactEmail: contacts.email,
      organisationName: organisations.name,
      leadId: leads.id,
      leadStage: leads.stage,
    })
    .from(inboxItems)
    .leftJoin(contacts, eq(contacts.id, inboxItems.contactId))
    .leftJoin(organisations, eq(organisations.id, contacts.organisationId))
    .leftJoin(leads, eq(leads.id, inboxItems.leadId))
    .where(w)
    .orderBy(desc(inboxItems.createdAt))
    .limit(Math.min(filters.limit ?? 50, 200))
    .offset(filters.offset ?? 0)
  const [{ total }] = await db.select({ total: count() }).from(inboxItems).where(w)
  return { items: rows.map(({ body, ...row }) => ({ ...row, preview: body.replace(/\s+/g, ' ').slice(0, 160) })), total }
}

export async function getInboxItem(id: string) {
  const [row] = await getDb()
    .select({
      item: inboxItems,
      contact: { id: contacts.id, name: contacts.name, email: contacts.email, phone: contacts.phone, jobTitle: contacts.jobTitle },
      organisation: { id: organisations.id, name: organisations.name },
      lead: { id: leads.id, title: leads.title, stage: leads.stage },
      readByName: users.name,
    })
    .from(inboxItems)
    .leftJoin(contacts, eq(contacts.id, inboxItems.contactId))
    .leftJoin(organisations, eq(organisations.id, contacts.organisationId))
    .leftJoin(leads, eq(leads.id, inboxItems.leadId))
    .leftJoin(users, eq(users.id, inboxItems.readBy))
    .where(eq(inboxItems.id, id))
  if (!row) return null
  return { ...row.item, contact: row.contact?.id ? row.contact : null, organisation: row.organisation?.id ? row.organisation : null, lead: row.lead?.id ? row.lead : null, readByName: row.readByName }
}

export async function markInboxRead(id: string, userId: string, read = true) {
  await getDb()
    .update(inboxItems)
    .set(read ? { readAt: new Date(), readBy: userId } : { readAt: null, readBy: null })
    .where(eq(inboxItems.id, id))
}

export async function markAllInboxRead(userId: string) {
  const rows = await getDb().update(inboxItems).set({ readAt: new Date(), readBy: userId }).where(isNull(inboxItems.readAt)).returning({ id: inboxItems.id })
  return rows.length
}

export async function unreadCount() {
  const [row] = await getDb().select({ n: count() }).from(inboxItems).where(isNull(inboxItems.readAt))
  return row?.n ?? 0
}

// Re-link an item to another lead (e.g. a second enquiry that belongs with an existing deal). Returns false if the lead is missing.
export async function linkInboxItem(id: string, leadId: string) {
  const db = getDb()
  const [lead] = await db.select({ id: leads.id, contactId: leads.contactId }).from(leads).where(eq(leads.id, leadId))
  if (!lead) return false
  await db.update(inboxItems).set({ leadId: lead.id, contactId: lead.contactId }).where(eq(inboxItems.id, id))
  return true
}
