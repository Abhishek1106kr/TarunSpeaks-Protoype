// Pluggable embeddings. Default: a local model via @huggingface/transformers (no API key, 384 dimensions).
// EMBEDDINGS_PROVIDER=openai or voyage switches to a hosted model; the model id is stored with every chunk, and
// search only compares vectors made by the same model, so a provider change needs a re-index.
import path from 'node:path'

export type EmbedKind = 'document' | 'query'

export type Embedder = { model: string; embed: (texts: string[], kind: EmbedKind) => Promise<number[][]> }

const LOCAL_MODEL = 'Xenova/all-MiniLM-L6-v2'

type FeatureExtractor = (texts: string[], options: { pooling: 'mean'; normalize: boolean }) => Promise<{ tolist: () => number[][] }>
const globalForModel = globalThis as unknown as { __adminExtractor?: Promise<FeatureExtractor> }

async function localExtractor() {
  globalForModel.__adminExtractor ??= (async () => {
    const { pipeline, env } = await import('@huggingface/transformers')
    // Serverless hosts (Vercel) only allow writes under /tmp; elsewhere keep the model next to the app.
    env.cacheDir = process.env.VERCEL ? '/tmp/models' : path.resolve(/* turbopackIgnore: true */ process.cwd(), '.cache', 'models')
    return (await pipeline('feature-extraction', LOCAL_MODEL, { dtype: 'fp32' })) as unknown as FeatureExtractor
  })()
  try {
    return await globalForModel.__adminExtractor
  } catch (error) {
    globalForModel.__adminExtractor = undefined
    throw error
  }
}

const local: Embedder = {
  model: `local:${LOCAL_MODEL}`,
  async embed(texts) {
    const extractor = await localExtractor()
    const out: number[][] = []
    for (let i = 0; i < texts.length; i += 16) {
      const batch = await extractor(texts.slice(i, i + 16), { pooling: 'mean', normalize: true })
      out.push(...batch.tolist())
    }
    return out
  },
}

async function postJson(url: string, key: string, body: unknown) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  })
  if (!response.ok) throw new Error(`${new URL(url).host} embeddings responded ${response.status}`)
  return (await response.json()) as { data: { embedding: number[]; index: number }[] }
}

function openai(): Embedder {
  const key = process.env.OPENAI_API_KEY
  const model = process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small'
  if (!key) throw new Error('EMBEDDINGS_PROVIDER=openai needs OPENAI_API_KEY')
  return {
    model: `openai:${model}`,
    async embed(texts) {
      const out: number[][] = []
      for (let i = 0; i < texts.length; i += 64) {
        const json = await postJson('https://api.openai.com/v1/embeddings', key, { model, input: texts.slice(i, i + 64) })
        out.push(...json.data.sort((a, b) => a.index - b.index).map((row) => row.embedding))
      }
      return out
    },
  }
}

function voyage(): Embedder {
  const key = process.env.VOYAGE_API_KEY
  const model = process.env.VOYAGE_EMBEDDING_MODEL || 'voyage-3.5'
  if (!key) throw new Error('EMBEDDINGS_PROVIDER=voyage needs VOYAGE_API_KEY')
  return {
    model: `voyage:${model}`,
    async embed(texts, kind) {
      const out: number[][] = []
      for (let i = 0; i < texts.length; i += 64) {
        const json = await postJson('https://api.voyageai.com/v1/embeddings', key, { model, input: texts.slice(i, i + 64), input_type: kind })
        out.push(...json.data.sort((a, b) => a.index - b.index).map((row) => row.embedding))
      }
      return out
    },
  }
}

export function getEmbedder(): Embedder {
  const provider = (process.env.EMBEDDINGS_PROVIDER || 'local').toLowerCase()
  if (provider === 'openai') return openai()
  if (provider === 'voyage') return voyage()
  return local
}
