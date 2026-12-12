import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { and, eq, inArray, like } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { closeDb, getDb, schema } from '@/db'
import { approveChange, checkReviewToken, getChange, getDocument, getPublishedContent, history, listChanges, listDocuments, proposeChange, rejectChange, rollback } from '@/lib/cms'
import { parseDefaults, seedSite, type DefaultsFile } from '@/lib/cms/seed'
import { sha256 } from '@/lib/crypto'
import fixture from './fixtures/cms-defaults.json'

const dbUp = await getDb()
  .select({ id: schema.users.id })
  .from(schema.users)
  .limit(1)
  .then(() => true, () => false)

describe.skipIf(!dbUp)('site content changes', () => {
  const run = randomBytes(4).toString('hex')
  const k = (key: string) => `test-${run}.${key}`
  const owner = `cms-${run}@example.test`
  let dir = ''
  let defaults: DefaultsFile
  const saved = { ...process.env }

  // The review token only ever leaves the server inside the email; read it back from the outbox.
  async function tokenFor(changeId: string) {
    const rows = await getDb().select({ text: schema.outboxEmails.text }).from(schema.outboxEmails).where(eq(schema.outboxEmails.to, owner))
    for (const row of rows) {
      const match = new RegExp(`/review/${changeId}\\?t=([A-Za-z0-9_%-]+)`).exec(row.text)
      if (match) return decodeURIComponent(match[1])
    }
    throw new Error('no email for change')
  }

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'cms-test-'))
    process.env.OWNER_EMAIL = owner
    process.env.BRAND_LOCAL_DIR = dir
    delete process.env.RESEND_API_KEY
    delete process.env.BRAND_DEPLOY_HOOK_URL
    const parsed = parseDefaults({ ...fixture, documents: Object.fromEntries(Object.entries(fixture.documents).map(([key, doc]) => [k(key), doc])) }, 'brand')
    if (!parsed.ok) throw new Error(parsed.error)
    defaults = parsed.data
  })

  afterAll(async () => {
    const db = getDb()
    const keys = Object.keys(defaults?.documents ?? {})
    if (keys.length) {
      await db.delete(schema.siteVersions).where(and(eq(schema.siteVersions.site, 'brand'), inArray(schema.siteVersions.key, keys)))
      await db.delete(schema.siteDocuments).where(and(eq(schema.siteDocuments.site, 'brand'), inArray(schema.siteDocuments.key, keys)))
    }
    await db.delete(schema.siteChanges).where(like(schema.siteChanges.title, `test-${run}%`))
    await db.delete(schema.outboxEmails).where(eq(schema.outboxEmails.to, owner))
    await closeDb()
    await rm(dir, { recursive: true, force: true })
    process.env = saved
  })

  it('rejects a defaults file for the other site', () => {
    expect(parseDefaults(fixture, 'portfolio').ok).toBe(false)
    expect(parseDefaults({ site: 'brand', documents: { x: { value: 1 } } }, 'brand').ok).toBe(false)
  })

  it('seeds new documents and never overwrites published ones unless forced', async () => {
    const first = await seedSite('brand', defaults)
    expect(first.inserted.sort()).toEqual(Object.keys(defaults.documents).sort())
    const docs = await listDocuments('brand')
    expect(docs.find((d) => d.key === k('hero'))).toMatchObject({ label: 'Fixture hero', group: 'Fixture page', version: 1, pendingChanges: 0 })

    await getDb().update(schema.siteDocuments).set({ value: { title: 'Edited', lede: 'Fixture lede' } }).where(and(eq(schema.siteDocuments.site, 'brand'), eq(schema.siteDocuments.key, k('hero'))))
    const again = await seedSite('brand', defaults)
    expect(again.inserted).toEqual([])
    expect((await getDocument('brand', k('hero')))?.value).toEqual({ title: 'Edited', lede: 'Fixture lede' })

    const forced = await seedSite('brand', defaults, { force: true })
    expect(forced.overwritten).toEqual([k('hero')])
    const hero = await getDocument('brand', k('hero'))
    expect(hero?.value).toEqual({ title: 'Fixture title', lede: 'Fixture lede' })
    expect(hero?.version).toBe(2)
  })

  it('refuses empty, unknown and kind-changing edits', async () => {
    const author = { agent: 'Test agent' }
    expect(await proposeChange({ site: 'brand', edits: {}, title: `test-${run} none`, author })).toMatchObject({ ok: false })
    expect(await proposeChange({ site: 'brand', edits: { [k('nope')]: 1 }, title: `test-${run} unknown`, author })).toMatchObject({ ok: false })
    expect(await proposeChange({ site: 'brand', edits: { [k('hero')]: 'a string' }, title: `test-${run} kind`, author })).toMatchObject({ ok: false })
    const same = await getDocument('brand', k('hero'))
    expect(await proposeChange({ site: 'brand', edits: { [k('hero')]: same!.value }, title: `test-${run} same`, author })).toMatchObject({ ok: false, error: expect.stringContaining('Nothing changed') })
  })

  it('proposes, emails the approver a single-use link, and publishes on approval', async () => {
    const value = defaults.documents[k('testimonials')].value as { id: string }[]
    const reordered = [value[2], value[0], value[1]]
    const proposed = await proposeChange({ site: 'brand', edits: { [k('testimonials')]: reordered }, title: `test-${run} <b>reorder</b>`, note: 'Move C first', author: { agent: 'Test agent' } })
    if (!proposed.ok) throw new Error(proposed.error)
    expect(proposed.emailed).toBe(1)
    expect(proposed.diff.map((d) => d.kind)).toEqual(['moved'])

    const [mail] = await getDb().select().from(schema.outboxEmails).where(eq(schema.outboxEmails.to, owner))
    expect(mail.status).toBe('logged')
    expect(mail.html).toContain('&lt;b&gt;reorder&lt;/b&gt;')
    const token = await tokenFor(proposed.changeId)

    const [row] = await getDb().select().from(schema.siteChanges).where(eq(schema.siteChanges.id, proposed.changeId))
    expect(row.tokenHash).toBe(sha256(token))
    expect(JSON.stringify(row)).not.toContain(token)
    expect(row.tokenExpiresAt!.getTime() - Date.now()).toBeGreaterThan(6.9 * 86_400_000)
    expect((await getDocument('brand', k('testimonials')))?.pendingChanges).toBe(1)

    expect(await checkReviewToken(proposed.changeId, token)).toBe(true)
    expect(await checkReviewToken(proposed.changeId, `rvw_${'A'.repeat(43)}`)).toBe(false)
    expect(await checkReviewToken(proposed.changeId, '')).toBe(false)
    expect((await listChanges({ site: 'brand', status: 'pending' })).some((c) => c.id === proposed.changeId)).toBe(true)

    const approved = await approveChange(proposed.changeId, null, 'email')
    if (!approved.ok) throw new Error(approved.error)
    expect(approved.publish.local).toBe(path.resolve(dir, 'data', 'cms.json'))
    const written = JSON.parse(await readFile(path.join(dir, 'data', 'cms.json'), 'utf8'))
    expect(written.site).toBe('brand')
    expect(written.documents[k('testimonials')]).toEqual(reordered)

    const doc = await getDocument('brand', k('testimonials'))
    expect(doc).toMatchObject({ version: 2, value: reordered, pendingChanges: 0 })
    const change = await getChange(proposed.changeId)
    expect(change).toMatchObject({ status: 'approved', decidedVia: 'email', decidedByName: 'Approver (email link)', authorName: 'Test agent (agent)' })
    expect(change?.publishResult).toContain('cms.json')

    // Single use: the link and a second decision no longer work.
    expect(await checkReviewToken(proposed.changeId, token)).toBe(false)
    expect(await approveChange(proposed.changeId, null, 'email')).toMatchObject({ ok: false, status: 'approved' })
    expect(await rejectChange(proposed.changeId, null, 'email')).toMatchObject({ ok: false })

    const published = await getPublishedContent('brand')
    expect(published.documents[k('testimonials')]).toEqual(reordered)
    expect(published.version).toBeGreaterThan(0)
  })

  it('supersedes a change whose base moved on', async () => {
    const author = { agent: 'Test agent' }
    const a = await proposeChange({ site: 'brand', edits: { [k('hero')]: { title: 'Title A', lede: 'Fixture lede' } }, title: `test-${run} A`, author })
    const b = await proposeChange({ site: 'brand', edits: { [k('hero')]: { title: 'Title B', lede: 'Fixture lede' } }, title: `test-${run} B`, author })
    if (!a.ok || !b.ok) throw new Error('propose failed')
    expect((await getChange(b.changeId))?.stale).toBe(false)
    expect((await approveChange(a.changeId, null, 'email')).ok).toBe(true)
    expect((await getChange(b.changeId))?.stale).toBe(true)
    expect(await approveChange(b.changeId, null, 'email')).toMatchObject({ ok: false, status: 'superseded' })
    expect((await getDocument('brand', k('hero')))?.value).toEqual({ title: 'Title A', lede: 'Fixture lede' })
    expect((await getChange(b.changeId))?.status).toBe('superseded')
  })

  it('rejects with a reason and expires old links', async () => {
    const author = { agent: 'Test agent' }
    const layout = [{ id: 'clients', visible: true }, { id: 'hero', visible: true }, { id: 'faq', visible: true }]
    const c = await proposeChange({ site: 'brand', edits: { [k('layout.home')]: layout }, title: `test-${run} layout`, author })
    if (!c.ok) throw new Error(c.error)
    const token = await tokenFor(c.changeId)
    await getDb().update(schema.siteChanges).set({ tokenExpiresAt: new Date(Date.now() - 1000) }).where(eq(schema.siteChanges.id, c.changeId))
    expect(await checkReviewToken(c.changeId, token)).toBe(false)
    expect(await rejectChange(c.changeId, null, 'email', 'Not now')).toEqual({ ok: true })
    expect(await getChange(c.changeId)).toMatchObject({ status: 'rejected', decisionNote: 'Not now' })
    expect((await getDocument('brand', k('layout.home')))?.version).toBe(1)
  })

  it('keeps history and proposes a rollback as a change', async () => {
    const versions = await history('brand', k('hero'))
    expect(versions.map((v) => v.version)).toEqual([3, 2, 1])
    expect(versions[0].title).toBe(`test-${run} A`)
    const back = await rollback('brand', k('hero'), 1, { agent: 'Test agent' })
    if (!back.ok) throw new Error(back.error)
    const change = await getChange(back.changeId)
    expect(change?.status).toBe('pending')
    expect(change?.title).toBe('Roll back Fixture hero to version 1')
    expect(change?.patch[k('hero')]).toEqual({ title: 'Fixture title', lede: 'Fixture lede' })
    // Rename so cleanup finds it.
    await getDb().update(schema.siteChanges).set({ title: `test-${run} rollback` }).where(eq(schema.siteChanges.id, back.changeId))
    expect((await rollback('brand', k('hero'), 99, { agent: 'Test agent' })).ok).toBe(false)
  })
})
