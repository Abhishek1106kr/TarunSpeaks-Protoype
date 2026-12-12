// Seeds site_documents from a site's cms/defaults.json (today's content, verbatim, exported by the site).
// Documents that already exist are left alone, so published edits survive a re-seed, unless `force` is set.
// Labels, groups and descriptions are always refreshed: they describe the code, not the content.
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/db'
import { deepEqual } from './diff'
import { isSite, type Site } from './types'

const { siteDocuments, siteVersions } = schema

export const defaultsSchema = z.object({
  site: z.string(),
  documents: z.record(
    z.string().min(1).max(200),
    z.object({ label: z.string().min(1), group: z.string().optional(), description: z.string().optional(), value: z.unknown() }),
  ),
})

export type DefaultsFile = z.infer<typeof defaultsSchema>

export function parseDefaults(raw: unknown, expected: Site): { ok: true; data: DefaultsFile } | { ok: false; error: string } {
  const parsed = defaultsSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, error: `Invalid defaults file: ${parsed.error.issues[0]?.path.join('.')} ${parsed.error.issues[0]?.message}` }
  if (!isSite(parsed.data.site) || parsed.data.site !== expected) return { ok: false, error: `Defaults file is for site "${parsed.data.site}", expected "${expected}".` }
  for (const [key, doc] of Object.entries(parsed.data.documents)) if (doc.value === undefined) return { ok: false, error: `Document "${key}" has no value.` }
  return { ok: true, data: parsed.data }
}

export async function seedSite(site: Site, defaults: DefaultsFile, options: { force?: boolean } = {}) {
  const db = getDb()
  const result = { inserted: [] as string[], overwritten: [] as string[], kept: [] as string[] }
  for (const [key, doc] of Object.entries(defaults.documents)) {
    const meta = { label: doc.label, group: doc.group ?? '', description: doc.description ?? '' }
    await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ value: siteDocuments.value, version: siteDocuments.version })
        .from(siteDocuments)
        .where(and(eq(siteDocuments.site, site), eq(siteDocuments.key, key)))
        .for('update')
      if (!existing) {
        await tx.insert(siteDocuments).values({ site, key, ...meta, value: doc.value, version: 1 })
        await tx.insert(siteVersions).values({ site, key, version: 1, value: doc.value })
        result.inserted.push(key)
        return
      }
      if (options.force && !deepEqual(existing.value, doc.value)) {
        const version = existing.version + 1
        await tx.update(siteDocuments).set({ ...meta, value: doc.value, version, updatedAt: new Date(), updatedBy: null }).where(and(eq(siteDocuments.site, site), eq(siteDocuments.key, key)))
        await tx.insert(siteVersions).values({ site, key, version, value: doc.value })
        result.overwritten.push(key)
        return
      }
      await tx.update(siteDocuments).set(meta).where(and(eq(siteDocuments.site, site), eq(siteDocuments.key, key)))
      result.kept.push(key)
    })
  }
  return result
}
