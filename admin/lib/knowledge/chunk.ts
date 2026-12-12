import type { SourceRecord } from './sources'

export type Chunk = { title: string; content: string }

// Records shorter than the limit stay whole. Longer ones split on paragraph, then line, then sentence boundaries,
// with a short overlap so a fact split across chunks is still findable.
export function chunkRecords(records: SourceRecord[], maxChars = 900, overlap = 120): Chunk[] {
  const chunks: Chunk[] = []
  for (const record of records) {
    const text = record.text.trim()
    if (!text) continue
    if (text.length <= maxChars) {
      chunks.push({ title: record.title, content: text })
      continue
    }
    const pieces = text.split(/\n{2,}|\n|(?<=[.!?])\s+/).filter((p) => p.trim())
    let current = ''
    for (const piece of pieces) {
      const parts = piece.length > maxChars ? (piece.match(new RegExp(`.{1,${maxChars}}`, 'gs')) ?? [piece]) : [piece]
      for (const part of parts) {
        if (current && current.length + part.length + 1 > maxChars) {
          chunks.push({ title: record.title, content: current.trim() })
          current = current.slice(-overlap).replace(/^\S*\s/, '') + '\n'
        }
        current += (current && !current.endsWith('\n') ? '\n' : '') + part
      }
    }
    if (current.trim()) chunks.push({ title: record.title, content: current.trim() })
  }
  return chunks
}
