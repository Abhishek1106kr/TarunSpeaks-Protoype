// "Ask": retrieval over the knowledge base, answered by the Claude API. Only available when ANTHROPIC_API_KEY is set.
import Anthropic from '@anthropic-ai/sdk'
import { searchKnowledge, type SearchHit } from './knowledge'

export const askEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY)

const SYSTEM = `You answer questions for the TarunSpeaks team (a corporate training and consulting company founded by Tarun Makhija) using only the numbered sources provided.
Rules:
- Use only facts in the sources. If they do not answer the question, say so plainly and suggest what to search for.
- Never invent clients, figures, outcomes, prices, durations or testimonials.
- Cite sources inline as [1], [2] matching the numbers given.
- Be brief and direct. Plain text, no headings.`

export async function ask(question: string): Promise<{ answer: string; sources: SearchHit[] }> {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) throw new Error('Ask is not configured')
  const sources = await searchKnowledge(question, 8)
  if (!sources.length) return { answer: 'The knowledge base is empty. Run a re-index on the Knowledge page first.', sources }
  const context = sources.map((hit, i) => `[${i + 1}] ${hit.title} (${hit.sourcePath})\n${hit.content}`).join('\n\n')
  const client = new Anthropic({ apiKey })
  const message = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
    max_tokens: 1024,
    system: SYSTEM,
    messages: [{ role: 'user', content: `Sources:\n\n${context}\n\nQuestion: ${question}` }],
  })
  const answer = message.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim()
  return { answer, sources }
}
