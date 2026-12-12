// Ingest and search for the knowledge base (pgvector, cosine distance).
import { createHash } from 'node:crypto'
import { and, asc, count, desc, eq, notInArray, sql } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { getEmbedder } from '../embeddings'
import { chunkRecords } from './chunk'
import { loadSources } from './sources'

const { kbDocuments, kbChunks, kbRuns } = schema

const globalForIngest = globalThis as unknown as { __adminIngestRunning?: boolean }

export type IngestSummary = { documents: number; embedded: number; skipped: number; removed: number; chunks: number; model: string }

export async function runIngest(options: { trigger: 'cli' | 'panel'; force?: boolean; log?: (line: string) => void }): Promise<IngestSummary> {
  if (globalForIngest.__adminIngestRunning) throw new Error('An index run is already in progress')
  globalForIngest.__adminIngestRunning = true
  const log = options.log ?? (() => {})
  const db = getDb()
  const embedder = getEmbedder()
  const [run] = await db.insert(kbRuns).values({ model: embedder.model, trigger: options.trigger }).returning({ id: kbRuns.id })
  try {
    const sources = await loadSources()
    if (!sources.length) throw new Error('No knowledge sources found. Check KNOWLEDGE_ROOT points at the repository root.')
    const existing = await db.select().from(kbDocuments)
    const byPath = new Map(existing.map((doc) => [doc.sourcePath, doc]))
    let embedded = 0
    let skipped = 0
    let chunkTotal = 0

    for (const source of sources) {
      const chunks = chunkRecords(source.records)
      const contentHash = createHash('sha256').update(JSON.stringify(chunks)).digest('hex')
      const previous = byPath.get(source.sourcePath)
      if (!options.force && previous && previous.contentHash === contentHash && previous.model === embedder.model) {
        skipped += 1
        chunkTotal += previous.chunkCount
        continue
      }
      log(`Embedding ${source.sourcePath} (${chunks.length} chunks)`)
      const vectors = await embedder.embed(chunks.map((chunk) => `${chunk.title}\n${chunk.content}`), 'document')
      await db.transaction(async (tx) => {
        const values = { title: source.title, kind: source.kind, contentHash, model: embedder.model, chunkCount: chunks.length, indexedAt: new Date() }
        const [doc] = await tx
          .insert(kbDocuments)
          .values({ sourcePath: source.sourcePath, ...values })
          .onConflictDoUpdate({ target: kbDocuments.sourcePath, set: values })
          .returning({ id: kbDocuments.id })
        await tx.delete(kbChunks).where(eq(kbChunks.documentId, doc.id))
        for (let i = 0; i < chunks.length; i += 100) {
          await tx.insert(kbChunks).values(
            chunks.slice(i, i + 100).map((chunk, j) => ({
              documentId: doc.id,
              sourcePath: source.sourcePath,
              title: chunk.title,
              chunkIndex: i + j,
              content: chunk.content,
              model: embedder.model,
              embedding: vectors[i + j],
            })),
          )
        }
      })
      embedded += 1
      chunkTotal += chunks.length
    }

    const keep = sources.map((source) => source.sourcePath)
    const removed = await db.delete(kbDocuments).where(notInArray(kbDocuments.sourcePath, keep)).returning({ id: kbDocuments.id })
    const summary = { documents: sources.length, embedded, skipped, removed: removed.length, chunks: chunkTotal, model: embedder.model }
    await db
      .update(kbRuns)
      .set({ finishedAt: new Date(), status: 'done', documents: sources.length, chunks: chunkTotal, message: `${embedded} embedded, ${skipped} unchanged, ${removed.length} removed` })
      .where(eq(kbRuns.id, run.id))
    return summary
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    await db.update(kbRuns).set({ finishedAt: new Date(), status: 'failed', message: message.slice(0, 500) }).where(eq(kbRuns.id, run.id))
    throw error
  } finally {
    globalForIngest.__adminIngestRunning = false
  }
}

export type SearchHit = { id: string; title: string; sourcePath: string; content: string; similarity: number }

export async function searchKnowledge(query: string, limit = 8): Promise<SearchHit[]> {
  const embedder = getEmbedder()
  const [vector] = await embedder.embed([query], 'query')
  const literal = `[${vector.join(',')}]`
  const distance = sql<number>`${kbChunks.embedding} <=> ${literal}::vector`
  const rows = await getDb()
    .select({ id: kbChunks.id, title: kbChunks.title, sourcePath: kbChunks.sourcePath, content: kbChunks.content, distance })
    .from(kbChunks)
    .where(eq(kbChunks.model, embedder.model))
    .orderBy(distance)
    .limit(Math.min(Math.max(limit, 1), 25))
  return rows.map(({ distance: d, ...row }) => ({ ...row, similarity: 1 - Number(d) }))
}

export async function knowledgeStatus() {
  const db = getDb()
  const model = (() => {
    try {
      return getEmbedder().model
    } catch (error) {
      return `unavailable: ${error instanceof Error ? error.message : 'provider error'}`
    }
  })()
  const [documents, [lastRun], [{ chunks }]] = await Promise.all([
    db.select().from(kbDocuments).orderBy(asc(kbDocuments.sourcePath)),
    db.select().from(kbRuns).orderBy(desc(kbRuns.startedAt)).limit(1),
    db.select({ chunks: count() }).from(kbChunks).where(eq(kbChunks.model, model)),
  ])
  return { model, documents, lastRun: lastRun ?? null, chunks, running: Boolean(globalForIngest.__adminIngestRunning) }
}

export async function getKnowledgeDocument(sourcePath: string) {
  const db = getDb()
  const [doc] = await db.select().from(kbDocuments).where(eq(kbDocuments.sourcePath, sourcePath))
  if (!doc) return null
  const chunks = await db.select({ id: kbChunks.id, title: kbChunks.title, content: kbChunks.content, chunkIndex: kbChunks.chunkIndex }).from(kbChunks).where(and(eq(kbChunks.documentId, doc.id))).orderBy(asc(kbChunks.chunkIndex))
  return { ...doc, chunks }
}

export function repoLink(sourcePath: string) {
  const base = process.env.KNOWLEDGE_REPO_URL?.replace(/\/+$/, '')
  if (!base) return null
  const branch = process.env.KNOWLEDGE_REPO_BRANCH || 'main'
  return `${base}/blob/${branch}/${sourcePath.split('/').map(encodeURIComponent).join('/')}`
}
