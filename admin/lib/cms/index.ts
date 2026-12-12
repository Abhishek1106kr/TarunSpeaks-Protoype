// Website content (CMS): documents, change requests, approval, publishing, history and rollback.
// Spec: docs/superpowers/specs/2026-12-11-site-cms-design.md. Edits never touch site_documents directly: they become
// a change request that an approver (OWNER_EMAIL, else every admin) approves from the panel or the emailed link.
import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { randomToken, safeEqual, sha256 } from '../crypto'
import { sendMail } from '../mail'
import { onSiteChangeProposed } from '../push-triggers'
import { appUrl } from '../setup'
import { deepEqual, diffValues, jsonKind } from './diff'
import { reviewEmail } from './email'
import { deployHook, localDir, publishSite } from './publish'
import { siteLabel, sites, type ChangeAuthor, type ChangeStatus, type DiffEntry, type PublishResult, type Site } from './types'

export * from './types'
export { getPublishedContent, publishSite } from './publish'
export { listOutbox } from '../mail'

const { siteDocuments, siteChanges, siteVersions, users } = schema

export const REVIEW_DAYS = 7
export const reviewTokenPattern = /^rvw_[A-Za-z0-9_-]{43}$/
export const reviewUrl = (changeId: string, token: string) => `${appUrl()}/review/${changeId}?t=${encodeURIComponent(token)}`

const MAX_VALUE_BYTES = 512 * 1024

export type DocumentSummary = {
  key: string
  label: string
  group: string
  description: string
  version: number
  updatedAt: Date
  updatedByName: string | null
  pendingChanges: number
}

export type ChangeSummary = {
  id: string
  site: Site
  status: ChangeStatus
  title: string
  note: string
  authorName: string
  createdAt: Date
  decidedAt: Date | null
  decidedByName: string | null
  decidedVia: 'panel' | 'email' | null
  decisionNote: string | null
  keys: string[]
  diffCount: number
  publishResult: string | null
}

// mail: 'sent' when at least one approver email went out, 'logged' when stored in the Outbox only (no RESEND_API_KEY),
// 'failed' when sending failed, 'none' when there is no approver to email.
export type ProposeMail = 'sent' | 'logged' | 'failed' | 'none'
export type ProposeResult = { ok: true; changeId: string; diff: DiffEntry[]; emailed: number; mail: ProposeMail } | { ok: false; error: string }

// ---------- Documents ----------

async function pendingKeyCounts(site: Site) {
  const rows = await getDb()
    .select({ patch: siteChanges.patch })
    .from(siteChanges)
    .where(and(eq(siteChanges.site, site), eq(siteChanges.status, 'pending')))
  const counts = new Map<string, number>()
  for (const row of rows) for (const key of Object.keys(row.patch)) counts.set(key, (counts.get(key) ?? 0) + 1)
  return counts
}

const docColumns = {
  key: siteDocuments.key,
  label: siteDocuments.label,
  group: siteDocuments.group,
  description: siteDocuments.description,
  version: siteDocuments.version,
  updatedAt: siteDocuments.updatedAt,
  updatedByName: users.name,
}

export async function listDocuments(site: Site): Promise<DocumentSummary[]> {
  const [rows, pending] = await Promise.all([
    getDb()
      .select(docColumns)
      .from(siteDocuments)
      .leftJoin(users, eq(users.id, siteDocuments.updatedBy))
      .where(eq(siteDocuments.site, site))
      .orderBy(siteDocuments.group, siteDocuments.label),
    pendingKeyCounts(site),
  ])
  return rows.map((r) => ({ ...r, pendingChanges: pending.get(r.key) ?? 0 }))
}

export async function getDocument(site: Site, key: string): Promise<(DocumentSummary & { value: unknown }) | null> {
  const [row] = await getDb()
    .select({ ...docColumns, value: siteDocuments.value })
    .from(siteDocuments)
    .leftJoin(users, eq(users.id, siteDocuments.updatedBy))
    .where(and(eq(siteDocuments.site, site), eq(siteDocuments.key, key)))
  if (!row) return null
  const pending = await pendingKeyCounts(site)
  return { ...row, pendingChanges: pending.get(key) ?? 0 }
}

// ---------- Approvers and email ----------

export async function approverEmails(): Promise<string[]> {
  const owner = (process.env.OWNER_EMAIL ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
  if (owner.length) return [...new Set(owner)]
  const admins = await getDb().select({ email: users.email }).from(users).where(eq(users.role, 'admin'))
  return [...new Set(admins.map((a) => a.email.toLowerCase()))]
}

async function authorName(author: ChangeAuthor) {
  if ('agent' in author) return `${author.agent} (agent)`
  const [user] = await getDb().select({ name: users.name, email: users.email }).from(users).where(eq(users.id, author.userId))
  return user?.name || user?.email || 'A team member'
}

// ---------- Proposing ----------

export async function proposeChange(input: { site: Site; edits: Record<string, unknown>; title: string; note?: string; author: ChangeAuthor }): Promise<ProposeResult> {
  if (!sites.includes(input.site)) return { ok: false, error: 'Unknown site.' }
  const title = input.title.trim().slice(0, 200)
  if (!title) return { ok: false, error: 'Give the change a title.' }
  const keys = Object.keys(input.edits ?? {})
  if (!keys.length) return { ok: false, error: 'There are no edits to propose.' }
  if ('agent' in input.author && !input.author.agent.trim()) return { ok: false, error: 'Missing author.' }

  const db = getDb()
  const docs = await db
    .select({ key: siteDocuments.key, label: siteDocuments.label, value: siteDocuments.value, version: siteDocuments.version })
    .from(siteDocuments)
    .where(and(eq(siteDocuments.site, input.site), inArray(siteDocuments.key, keys)))
  const byKey = new Map(docs.map((d) => [d.key, d]))

  const patch: Record<string, unknown> = {}
  const baseVersions: Record<string, number> = {}
  const diff: DiffEntry[] = []
  for (const key of keys) {
    const doc = byKey.get(key)
    if (!doc) return { ok: false, error: `Unknown document "${key}" on ${siteLabel(input.site)}.` }
    const next = input.edits[key]
    if (next === undefined) return { ok: false, error: `No value given for "${doc.label}".` }
    if (jsonKind(next) !== jsonKind(doc.value)) return { ok: false, error: `"${doc.label}" must stay a ${jsonKind(doc.value)}, not a ${jsonKind(next)}.` }
    if (JSON.stringify(next).length > MAX_VALUE_BYTES) return { ok: false, error: `"${doc.label}" is too large.` }
    if (deepEqual(doc.value, next)) continue
    patch[key] = next
    baseVersions[key] = doc.version
    diff.push(...diffValues(key, doc.value, next, doc.label))
  }
  if (!Object.keys(patch).length) return { ok: false, error: 'Nothing changed compared with the published content.' }

  const token = `rvw_${randomToken(32)}`
  const expiresAt = new Date(Date.now() + REVIEW_DAYS * 86_400_000)
  const note = (input.note ?? '').trim().slice(0, 4000)
  const [row] = await db
    .insert(siteChanges)
    .values({
      site: input.site,
      title,
      note,
      authorUserId: 'userId' in input.author ? input.author.userId : null,
      authorAgent: 'agent' in input.author ? input.author.agent.trim().slice(0, 120) : null,
      baseVersions,
      patch,
      diff,
      tokenHash: sha256(token),
      tokenExpiresAt: expiresAt,
    })
    .returning({ id: siteChanges.id })
  // Push to the approvers' devices after the response; a no-op when push is not set up.
  onSiteChangeProposed({ id: row.id, site: input.site, title, author: () => authorName(input.author) })

  let emailed = 0
  const statuses = new Set<string>()
  try {
    const author = await authorName(input.author)
    const mail = reviewEmail({ site: input.site, title, note, author, diff, reviewUrl: reviewUrl(row.id, token), expiresAt })
    for (const to of await approverEmails()) {
      const sent = await sendMail({ to, ...mail })
      statuses.add(sent.status)
      if (sent.status !== 'failed') emailed++
    }
  } catch (error) {
    // The change is saved; approvers still see it in the panel.
    console.error('CMS approval email failed:', error instanceof Error ? error.message : error)
    statuses.add('failed')
  }
  const mailStatus: ProposeMail = statuses.has('sent') ? 'sent' : statuses.has('logged') ? 'logged' : statuses.size ? 'failed' : 'none'
  return { ok: true, changeId: row.id, diff, emailed, mail: mailStatus }
}

// ---------- Reading changes ----------

const changeColumns = {
  id: siteChanges.id,
  site: siteChanges.site,
  status: siteChanges.status,
  title: siteChanges.title,
  note: siteChanges.note,
  authorAgent: siteChanges.authorAgent,
  authorUserId: siteChanges.authorUserId,
  createdAt: siteChanges.createdAt,
  decidedAt: siteChanges.decidedAt,
  decidedBy: siteChanges.decidedBy,
  decidedByLabel: siteChanges.decidedByLabel,
  decidedVia: siteChanges.decidedVia,
  decisionNote: siteChanges.decisionNote,
  publishResult: siteChanges.publishResult,
  patch: siteChanges.patch,
  diff: siteChanges.diff,
  baseVersions: siteChanges.baseVersions,
}

type ChangeRow = {
  id: string
  site: string
  status: string
  title: string
  note: string
  authorAgent: string | null
  authorUserId: string | null
  createdAt: Date
  decidedAt: Date | null
  decidedBy: string | null
  decidedByLabel: string | null
  decidedVia: string | null
  decisionNote: string | null
  publishResult: string | null
  patch: Record<string, unknown>
  diff: DiffEntry[]
  baseVersions: Record<string, number>
}

async function userNames(ids: (string | null)[]) {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))]
  if (!unique.length) return new Map<string, string>()
  const rows = await getDb().select({ id: users.id, name: users.name, email: users.email }).from(users).where(inArray(users.id, unique))
  return new Map(rows.map((r) => [r.id, r.name || r.email]))
}

function summarise(row: ChangeRow, names: Map<string, string>): ChangeSummary {
  return {
    id: row.id,
    site: row.site as Site,
    status: row.status as ChangeStatus,
    title: row.title,
    note: row.note,
    authorName: row.authorAgent ? `${row.authorAgent} (agent)` : ((row.authorUserId && names.get(row.authorUserId)) ?? 'A former team member'),
    createdAt: row.createdAt,
    decidedAt: row.decidedAt,
    decidedByName: (row.decidedBy && names.get(row.decidedBy)) || row.decidedByLabel,
    decidedVia: (row.decidedVia as 'panel' | 'email' | null) ?? null,
    decisionNote: row.decisionNote,
    keys: Object.keys(row.patch),
    diffCount: row.diff.length,
    publishResult: row.publishResult,
  }
}

export async function listChanges(filter: { site?: Site; status?: ChangeStatus; limit?: number } = {}): Promise<ChangeSummary[]> {
  const conditions = [filter.site ? eq(siteChanges.site, filter.site) : undefined, filter.status ? eq(siteChanges.status, filter.status) : undefined].filter(Boolean)
  const rows = (await getDb()
    .select(changeColumns)
    .from(siteChanges)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(siteChanges.createdAt))
    .limit(Math.min(Math.max(filter.limit ?? 50, 1), 200))) as ChangeRow[]
  const names = await userNames(rows.flatMap((r) => [r.authorUserId, r.decidedBy]))
  return rows.map((r) => summarise(r, names))
}

async function currentVersions(site: Site, keys: string[]) {
  if (!keys.length) return new Map<string, number>()
  const rows = await getDb()
    .select({ key: siteDocuments.key, version: siteDocuments.version })
    .from(siteDocuments)
    .where(and(eq(siteDocuments.site, site), inArray(siteDocuments.key, keys)))
  return new Map(rows.map((r) => [r.key, r.version]))
}

const isStale = (base: Record<string, number>, current: Map<string, number>) => Object.entries(base).some(([key, version]) => current.get(key) !== version)

export async function getChange(id: string): Promise<(ChangeSummary & { diff: DiffEntry[]; patch: Record<string, unknown>; baseVersions: Record<string, number>; stale: boolean }) | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const [row] = (await getDb().select(changeColumns).from(siteChanges).where(eq(siteChanges.id, id))) as ChangeRow[]
  if (!row) return null
  const names = await userNames([row.authorUserId, row.decidedBy])
  const current = await currentVersions(row.site as Site, Object.keys(row.baseVersions))
  return { ...summarise(row, names), diff: row.diff, patch: row.patch, baseVersions: row.baseVersions, stale: row.status === 'pending' && isStale(row.baseVersions, current) }
}

// True when the token is the live review token of a pending change (constant-time hash comparison).
export async function checkReviewToken(changeId: string, token: string | null | undefined): Promise<boolean> {
  if (!token || !reviewTokenPattern.test(token) || !/^[0-9a-f-]{36}$/i.test(changeId)) return false
  const [row] = await getDb()
    .select({ tokenHash: siteChanges.tokenHash, expiresAt: siteChanges.tokenExpiresAt, status: siteChanges.status })
    .from(siteChanges)
    .where(eq(siteChanges.id, changeId))
  if (!row || row.status !== 'pending' || !row.tokenHash || !row.expiresAt || row.expiresAt <= new Date()) return false
  return safeEqual(sha256(token), row.tokenHash)
}

// ---------- Deciding ----------

type Decider = string | null

async function deciderLabel(by: Decider, via: 'panel' | 'email') {
  if (by) return null
  return via === 'email' ? 'Approver (email link)' : null
}

export async function approveChange(
  id: string,
  by: Decider,
  via: 'panel' | 'email',
): Promise<{ ok: true; publish: PublishResult } | { ok: false; error: string; status?: ChangeStatus }> {
  const db = getDb()
  const label = await deciderLabel(by, via)
  type TxResult = { ok: true; site: Site } | { ok: false; error: string; status?: ChangeStatus }
  let result: TxResult
  try {
    result = await db.transaction(async (tx): Promise<TxResult> => {
      const [change] = await tx.select().from(siteChanges).where(eq(siteChanges.id, id)).for('update')
      if (!change) return { ok: false, error: 'That change request does not exist.' }
      if (change.status !== 'pending') return { ok: false, error: `This change was already ${change.status}.`, status: change.status as ChangeStatus }
      const keys = Object.keys(change.patch)
      const docs = await tx
        .select({ key: siteDocuments.key, version: siteDocuments.version })
        .from(siteDocuments)
        .where(and(eq(siteDocuments.site, change.site), inArray(siteDocuments.key, keys)))
        .for('update')
      const current = new Map(docs.map((d) => [d.key, d.version]))
      const now = new Date()
      if (isStale(change.baseVersions, current)) {
        await tx
          .update(siteChanges)
          .set({ status: 'superseded', decidedAt: now, decidedBy: by, decidedByLabel: label, decidedVia: via, tokenHash: null, decisionNote: 'The content changed after this was proposed. Propose it again on top of the current version.' })
          .where(eq(siteChanges.id, id))
        return { ok: false, error: 'Someone changed this content after the request was made, so it was not applied. Propose it again on the current version.', status: 'superseded' }
      }
      for (const key of keys) {
        const version = (current.get(key) ?? 0) + 1
        const value = change.patch[key]
        await tx
          .update(siteDocuments)
          .set({ value, version, updatedAt: now, updatedBy: change.authorUserId ?? by })
          .where(and(eq(siteDocuments.site, change.site), eq(siteDocuments.key, key)))
        await tx.insert(siteVersions).values({ site: change.site, key, version, value, changeId: id })
      }
      await tx.update(siteChanges).set({ status: 'approved', decidedAt: now, decidedBy: by, decidedByLabel: label, decidedVia: via, tokenHash: null }).where(eq(siteChanges.id, id))
      return { ok: true, site: change.site as Site }
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown error'
    await db
      .update(siteChanges)
      .set({ status: 'failed', decidedAt: new Date(), decidedBy: by, decidedByLabel: label, decidedVia: via, tokenHash: null, decisionNote: `Could not apply: ${message}`.slice(0, 500) })
      .where(and(eq(siteChanges.id, id), eq(siteChanges.status, 'pending')))
    return { ok: false, error: 'The change could not be applied. Nothing was published.', status: 'failed' }
  }
  if (!result.ok) return result
  // The content is approved and saved at this point; a publish problem is recorded, not thrown.
  const publish = await publishSite(result.site).catch(
    (error): PublishResult => ({ ok: false, version: 0, local: null, hook: null, message: `Saved, but publishing failed: ${error instanceof Error ? error.message : 'unknown error'}. Use Publish again.` }),
  )
  await db.update(siteChanges).set({ publishResult: publish.message }).where(eq(siteChanges.id, id))
  return { ok: true, publish }
}

export async function rejectChange(id: string, by: Decider, via: 'panel' | 'email', reason?: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const label = await deciderLabel(by, via)
  const rows = await getDb()
    .update(siteChanges)
    .set({ status: 'rejected', decidedAt: new Date(), decidedBy: by, decidedByLabel: label, decidedVia: via, tokenHash: null, decisionNote: reason?.trim().slice(0, 1000) || null })
    .where(and(eq(siteChanges.id, id), eq(siteChanges.status, 'pending')))
    .returning({ id: siteChanges.id })
  return rows.length ? { ok: true } : { ok: false, error: 'That change was already decided or no longer exists.' }
}

// ---------- History and rollback ----------

export async function history(site: Site, key: string, limit = 50) {
  const rows = await getDb()
    .select({
      id: siteVersions.id,
      version: siteVersions.version,
      value: siteVersions.value,
      changeId: siteVersions.changeId,
      createdAt: siteVersions.createdAt,
      title: siteChanges.title,
      authorAgent: siteChanges.authorAgent,
      authorUserName: users.name,
    })
    .from(siteVersions)
    .leftJoin(siteChanges, eq(siteChanges.id, siteVersions.changeId))
    .leftJoin(users, eq(users.id, siteChanges.authorUserId))
    .where(and(eq(siteVersions.site, site), eq(siteVersions.key, key)))
    .orderBy(desc(siteVersions.version))
    .limit(Math.min(Math.max(limit, 1), 200))
  return rows.map(({ authorAgent, authorUserName, ...r }) => ({ ...r, authorName: authorAgent ? `${authorAgent} (agent)` : (authorUserName ?? null) }))
}

export async function rollback(site: Site, key: string, version: number, author: ChangeAuthor): Promise<ProposeResult> {
  const [row] = await getDb()
    .select({ value: siteVersions.value })
    .from(siteVersions)
    .where(and(eq(siteVersions.site, site), eq(siteVersions.key, key), eq(siteVersions.version, version)))
  if (!row) return { ok: false, error: 'That version does not exist.' }
  const doc = await getDocument(site, key)
  if (!doc) return { ok: false, error: 'That document does not exist.' }
  return proposeChange({ site, edits: { [key]: row.value }, title: `Roll back ${doc.label} to version ${version}`, note: `Restores version ${version} of ${doc.label}.`, author })
}

// ---------- Overview ----------

export async function cmsOverview() {
  const db = getDb()
  const counts = await db
    .select({ site: siteDocuments.site, documents: sql<number>`count(*)::int` })
    .from(siteDocuments)
    .groupBy(siteDocuments.site)
  const pending = await db
    .select({ site: siteChanges.site, pending: sql<number>`count(*)::int` })
    .from(siteChanges)
    .where(eq(siteChanges.status, 'pending'))
    .groupBy(siteChanges.site)
  return Promise.all(
    sites.map(async (site) => {
      const [last] = await db
        .select({ decidedAt: siteChanges.decidedAt, publishResult: siteChanges.publishResult })
        .from(siteChanges)
        .where(and(eq(siteChanges.site, site), eq(siteChanges.status, 'approved')))
        .orderBy(desc(siteChanges.decidedAt))
        .limit(1)
      return {
        site,
        label: siteLabel(site),
        documents: counts.find((c) => c.site === site)?.documents ?? 0,
        pending: pending.find((p) => p.site === site)?.pending ?? 0,
        lastPublishedAt: last?.decidedAt ?? null,
        lastPublishResult: last?.publishResult ?? null,
        localDir: Boolean(localDir(site)),
        deployHook: Boolean(deployHook(site)),
      }
    }),
  )
}

// Re-publish without a change (e.g. after a failed deploy hook). The result is noted on the latest approved change.
export async function republishSite(site: Site): Promise<PublishResult> {
  const publish = await publishSite(site)
  const db = getDb()
  const [last] = await db
    .select({ id: siteChanges.id })
    .from(siteChanges)
    .where(and(eq(siteChanges.site, site), eq(siteChanges.status, 'approved')))
    .orderBy(desc(siteChanges.decidedAt))
    .limit(1)
  if (last) await db.update(siteChanges).set({ publishResult: `Re-published: ${publish.message}` }).where(eq(siteChanges.id, last.id))
  return publish
}

