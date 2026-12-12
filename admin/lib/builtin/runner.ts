// Runs a built-in agent on the Claude API with tool use. Tools go through executeTool (lib/tools.ts), the same
// layer the MCP server uses, so scopes, approval gating and the audit log are shared with external agents.
// Without ANTHROPIC_API_KEY nothing runs: the agents report themselves unavailable and never fake output.
import Anthropic from '@anthropic-ai/sdk'
import { and, desc, eq, sql } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { todayIso } from '../format'
import { searchKnowledge } from '../knowledge'
import { executeTool, toolSchemas, toolScopeOf, type ToolActor, type ToolName } from '../tools'
import { SHARED_RULES, builtinByKey, builtinDefs, type BuiltinKey } from './defaults'
import { OFFICIAL_SOURCE, checkDraft, type FactCheck, type OfficialFigure } from './factcheck'

export class AgentUnavailableError extends Error {}

export const MODEL = () => process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5'
export const builtinAvailable = () => Boolean(process.env.ANTHROPIC_API_KEY)

type Block = { type: string; text?: string; id?: string; name?: string; input?: unknown }
export type ModelMessage = { content: Block[]; stop_reason: string | null; usage: { input_tokens: number; output_tokens: number } }
export type CreateMessage = (params: { model: string; max_tokens: number; system: string; tools: ReturnType<typeof toolSchemas>; messages: unknown[] }) => Promise<ModelMessage>
export type RunnerDeps = { createMessage?: CreateMessage }

function defaultCreateMessage(): CreateMessage {
  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) throw new AgentUnavailableError('Built-in agents need ANTHROPIC_API_KEY. Add it to the environment and restart.')
  const client = new Anthropic({ apiKey })
  return (params) => client.messages.create(params as Parameters<typeof client.messages.create>[0]) as unknown as Promise<ModelMessage>
}

// Seeds the six agents (prompt, switches, settings) the first time; later edits are kept.
export async function ensureBuiltinAgents() {
  await getDb()
    .insert(schema.builtinAgents)
    .values(builtinDefs.map((d) => ({ key: d.key, systemPrompt: d.prompt, needsApproval: d.writes, settings: d.settings ?? {} })))
    .onConflictDoNothing()
}

export async function getBuiltinAgents() {
  await ensureBuiltinAgents()
  const db = getDb()
  const rows = await db.select().from(schema.builtinAgents)
  const lastRuns = await db
    .selectDistinctOn([schema.agentRuns.agentKey], { agentKey: schema.agentRuns.agentKey, status: schema.agentRuns.status, startedAt: schema.agentRuns.startedAt })
    .from(schema.agentRuns)
    .orderBy(schema.agentRuns.agentKey, desc(schema.agentRuns.startedAt))
  return builtinDefs.map((d) => ({ ...d, row: rows.find((r) => r.key === d.key)!, lastRun: lastRuns.find((r) => r.agentKey === d.key) ?? null }))
}

function requestFor(key: BuiltinKey, settings: Record<string, unknown>, opts: { leadId?: string | null; input?: string }) {
  const today = `Today is ${todayIso()} (India time).`
  const extra = opts.input?.trim() ? `\n\nNotes from the team: ${opts.input.trim()}` : ''
  switch (key) {
    case 'followup':
      return `${today} A lead is stale after ${Number(settings.staleDays ?? 5)} days without activity. Cover at most ${Number(settings.maxLeads ?? 5)} leads.${extra}`
    case 'factcheck':
      return `Check this draft:\n\n${opts.input ?? ''}`
    case 'digest':
      return `${today} Write this week's digest.${extra}`
    default:
      return `${today} Lead id: ${opts.leadId}.${extra}`
  }
}

export const estimateCost = (inputTokens: number, outputTokens: number) => {
  const inRate = Number(process.env.AGENT_PRICE_INPUT_PER_MTOK)
  const outRate = Number(process.env.AGENT_PRICE_OUTPUT_PER_MTOK)
  if (!inRate || !outRate) return null
  return (inputTokens * inRate + outputTokens * outRate) / 1_000_000
}

export async function runBuiltin(key: BuiltinKey, opts: { trigger: string; leadId?: string | null; input?: string }, deps: RunnerDeps = {}) {
  const def = builtinByKey[key]
  const createMessage = deps.createMessage ?? defaultCreateMessage()
  await ensureBuiltinAgents()
  const db = getDb()
  const [row] = await db.select().from(schema.builtinAgents).where(eq(schema.builtinAgents.key, key))
  if (!row.enabled) throw new AgentUnavailableError(`${def.name} is switched off.`)
  if (def.needsLead && !opts.leadId) throw new Error(`${def.name} runs on a lead. Choose one.`)

  const [run] = await db
    .insert(schema.agentRuns)
    .values({ agentKey: key, trigger: opts.trigger, leadId: opts.leadId ?? null, input: requestFor(key, row.settings, opts) })
    .returning()
  const actor: ToolActor = { kind: 'builtin', key, name: def.name, scopes: [...new Set(def.tools.map(toolScopeOf))], needsApproval: def.writes && row.needsApproval, runId: run.id }
  const toolCalls: { tool: string; args: string; result: string; ok: boolean }[] = []
  const sources = new Map<string, { title: string; sourcePath: string }>()
  let inputTokens = 0
  let outputTokens = 0

  try {
    const messages: unknown[] = [{ role: 'user', content: run.input }]
    let last: ModelMessage | null = null
    for (let turn = 0; turn < 10; turn++) {
      last = await createMessage({ model: MODEL(), max_tokens: 2048, system: `${SHARED_RULES}\n\n${row.systemPrompt}`, tools: toolSchemas(def.tools), messages })
      inputTokens += last.usage?.input_tokens ?? 0
      outputTokens += last.usage?.output_tokens ?? 0
      messages.push({ role: 'assistant', content: last.content })
      const uses = last.content.filter((b) => b.type === 'tool_use')
      if (last.stop_reason !== 'tool_use' || !uses.length) break
      const results = []
      for (const use of uses) {
        const name = use.name as ToolName
        const outcome = def.tools.includes(name) ? await executeTool(actor, name, use.input) : { ok: false as const, error: `${def.name} may not use ${name}.` }
        const text = !outcome.ok ? outcome.error : 'pending' in outcome ? JSON.stringify({ status: 'pending_approval', message: outcome.message }) : JSON.stringify(outcome.data)
        if (outcome.ok && !('pending' in outcome) && name === 'search_knowledge') {
          for (const hit of outcome.data as { title: string; source: string }[]) sources.set(`${hit.source}#${hit.title}`, { title: hit.title, sourcePath: hit.source })
        }
        toolCalls.push({ tool: name, args: JSON.stringify(use.input).slice(0, 300), result: text.slice(0, 300), ok: outcome.ok })
        results.push({ type: 'tool_result', tool_use_id: use.id, content: text.slice(0, 12_000), is_error: !outcome.ok })
      }
      messages.push({ role: 'user', content: results })
    }
    let output = (last?.content ?? []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim()

    // Drafts from the matcher, follow-up and keynote agents are fact-checked before anyone reviews them.
    if (key === 'matcher' || key === 'followup' || key === 'keynote') {
      const queued = await db.select().from(schema.approvals).where(and(eq(schema.approvals.runId, run.id), eq(schema.approvals.tool, 'add_note')))
      for (const approval of queued) {
        const verdict = await factCheckText(String(approval.args.body ?? ''), deps)
        await db.update(schema.approvals).set({ factCheck: verdict }).where(eq(schema.approvals.id, approval.id))
      }
      if (!queued.length && output) {
        const verdict = await factCheckText(output, deps)
        output += `\n\nFact check: ${verdict.verdict}${verdict.issues.length ? `, ${verdict.issues.map((i) => i.problem).join(' ')}` : ''}`
      }
    }

    const [done] = await db
      .update(schema.agentRuns)
      .set({ output, toolCalls, sources: [...sources.values()], status: 'done', inputTokens, outputTokens, finishedAt: new Date() })
      .where(eq(schema.agentRuns.id, run.id))
      .returning()
    return done
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Run failed'
    await db.update(schema.agentRuns).set({ status: 'failed', error: message.slice(0, 1000), toolCalls, inputTokens, outputTokens, finishedAt: new Date() }).where(eq(schema.agentRuns.id, run.id))
    throw error
  }
}

// Source paths of indexed chunks containing this figure (case-insensitive substring match).
export async function findFigureInKnowledge(figure: string) {
  const rows = await getDb()
    .selectDistinct({ sourcePath: schema.kbChunks.sourcePath })
    .from(schema.kbChunks)
    .where(sql`${schema.kbChunks.content} ilike ${`%${figure.replace(/[\\%_]/g, (c) => `\\${c}`)}%`}`)
    .limit(10)
  return rows.map((r) => r.sourcePath)
}

// Confirmed company figures from the single source of truth, read from the index ("Figure: 30,000+ (Individuals trained)").
export async function officialFigures(): Promise<OfficialFigure[]> {
  const rows = await getDb()
    .select({ content: schema.kbChunks.content })
    .from(schema.kbChunks)
    .where(and(eq(schema.kbChunks.sourcePath, OFFICIAL_SOURCE), sql`${schema.kbChunks.content} like '%Figure:%'`))
  const out: OfficialFigure[] = []
  for (const { content } of rows) {
    for (const m of content.matchAll(/^Figure: (.+?) \((.+)\)$/gm)) {
      const note = /^Source: (.+)$/m.exec(content)?.[1]
      out.push({ figure: m[1], label: m[2], source: OFFICIAL_SOURCE, note })
    }
  }
  return out
}

export async function factCheckText(text: string, deps: RunnerDeps = {}): Promise<FactCheck> {
  const result = await checkDraft(text, {
    findFigure: findFigureInKnowledge,
    officialFigures,
    closest: async (claim) => {
      const [hit] = await searchKnowledge(claim, 1).catch(() => [])
      return hit ? { text: hit.content.slice(0, 200), source: hit.sourcePath } : null
    },
  })
  // The model review adds claim-level checks (client names, programme details, voice) when the API is available.
  const [checker] = await getDb().select().from(schema.builtinAgents).where(eq(schema.builtinAgents.key, 'factcheck'))
  if ((deps.createMessage || builtinAvailable()) && checker?.enabled !== false) {
    try {
      const run = await runBuiltin('factcheck', { trigger: 'auto', input: text }, deps)
      const json = JSON.parse(run.output.slice(run.output.indexOf('{'), run.output.lastIndexOf('}') + 1)) as { verdict?: string; issues?: FactCheck['issues'] }
      result.issues.push(...(json.issues ?? []))
      if (json.verdict === 'revise' && result.verdict === 'pass') result.verdict = 'revise'
      result.model = MODEL()
    } catch {
      result.issues.push({ claim: 'Model review', problem: 'The model review could not run; only figures and dashes were checked.' })
    }
  }
  return result
}

export async function listRuns(key: BuiltinKey, limit = 20) {
  return getDb().select().from(schema.agentRuns).where(eq(schema.agentRuns.agentKey, key)).orderBy(desc(schema.agentRuns.startedAt)).limit(limit)
}

export async function latestDigest() {
  const [run] = await getDb()
    .select()
    .from(schema.agentRuns)
    .where(and(eq(schema.agentRuns.agentKey, 'digest'), eq(schema.agentRuns.status, 'done')))
    .orderBy(desc(schema.agentRuns.startedAt))
    .limit(1)
  return run ?? null
}
