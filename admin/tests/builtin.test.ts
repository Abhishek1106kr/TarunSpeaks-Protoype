// Built-in agents: unavailable without a key, approval gating on the shared tool layer, and the fact checker
// blocking an invented figure, with a mocked model (no Claude API calls). DB tests skip if Postgres is down.
import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { and, eq, inArray, like } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'
import { closeDb, getDb, schema } from '@/db'
import { checkDraft, extractFigures } from '@/lib/builtin/factcheck'
import { AgentUnavailableError, factCheckText, runBuiltin, type CreateMessage } from '@/lib/builtin/runner'
import { recordIntake } from '@/lib/crm'
import { mapIntake } from '@/lib/intake'
import { decideApproval, executeTool, type ToolActor } from '@/lib/tools'
import { companyEnquiryPayload } from './payloads'

describe('fact checker (deterministic part)', () => {
  it('finds figures in a draft', () => {
    expect(extractFigures('We have trained 30,000+ people across 42 cities in 2,700+ sessions, with 15% uplift.').sort()).toEqual(['15%', '2,700+', '30,000+', '42 cities'])
  })

  it('blocks a figure the knowledge base does not contain, and passes one it does', async () => {
    const deps = {
      findFigure: async (f: string) => (f === '300' ? ['nextjs/data/company.ts'] : []),
      closest: async () => ({ text: '300+ brands trained and consulted', source: 'nextjs/data/company.ts' }),
    }
    const blocked = await checkDraft('We have worked with 99,999+ companies.', deps)
    expect(blocked.verdict).toBe('block')
    expect(blocked.issues[0].problem).toContain('99,999+')
    expect(blocked.issues[0].suggestion).toContain('300+ brands')
    const ok = await checkDraft('We have trained and consulted 300+ brands.', deps)
    expect(ok.verdict).toBe('pass')
    expect(ok.supported).toEqual([{ figure: '300+', source: 'nextjs/data/company.ts' }])
    expect((await checkDraft('A plain line — with a dash.', deps)).verdict).toBe('revise')
  })

  it('prefers the confirmed company facts over the older profile PDF', async () => {
    const pdf = "Company Profile - TarunSpeaks '26 (2).pdf"
    const deps = {
      findFigure: async (f: string) => (f === '29,000' ? [pdf] : f === '30,000' ? ['nextjs/data/company.ts'] : []),
      officialFigures: async () => [
        { figure: '30,000+', label: 'Individuals trained', source: 'nextjs/data/company.ts', note: 'confirmed by project owner, Oct 2026 (supersedes profile p.6)' },
        { figure: '2,700+', label: 'Training sessions conducted', source: 'nextjs/data/company.ts' },
      ],
    }
    const old = await checkDraft('We have trained 29,000+ individuals across 2,700+ sessions.', deps)
    expect(old.verdict).toBe('block')
    expect(old.issues[0].problem).toContain('30,000+')
    expect(old.issues[0].problem).toContain(pdf)
    expect(old.issues[0].source).toBe('nextjs/data/company.ts')
    expect(old.supported).toEqual([{ figure: '2,700+', source: 'nextjs/data/company.ts' }])
    const current = await checkDraft('We have trained 30,000+ individuals.', deps)
    expect(current.verdict).toBe('pass')
    expect(current.supported[0].source).toBe('nextjs/data/company.ts')
  })
})

describe('built-in agents without a key', () => {
  it('refuse to run and say why, without touching the database', async () => {
    const saved = process.env.ANTHROPIC_API_KEY
    delete process.env.ANTHROPIC_API_KEY
    await expect(runBuiltin('digest', { trigger: 'manual' })).rejects.toBeInstanceOf(AgentUnavailableError)
    if (saved) process.env.ANTHROPIC_API_KEY = saved
  })
})

const dbUp = await getDb()
  .select({ id: schema.users.id })
  .from(schema.users)
  .limit(1)
  .then(() => true, () => false)

describe.skipIf(!dbUp)('approval gating and a mocked agent run', () => {
  const run = randomBytes(4).toString('hex')
  const email = `builtin-${run}@example.test`
  const org = `Builtin Test Org ${run}`
  let leadId = ''

  afterAll(async () => {
    const db = getDb()
    await db.delete(schema.agentRuns).where(inArray(schema.agentRuns.trigger, [`test-${run}`, 'auto']))
    await db.delete(schema.contacts).where(like(schema.contacts.email, `builtin-${run}%`))
    await db.delete(schema.organisations).where(eq(schema.organisations.name, org))
    await db.delete(schema.agentAudit).where(like(schema.agentAudit.agentName, '%(built-in)'))
    await closeDb()
  })

  it('checks figures against the real index, preferring nextjs/data/company.ts', async () => {
    const saved = process.env.ANTHROPIC_API_KEY
    delete process.env.ANTHROPIC_API_KEY
    const old = await factCheckText('We have trained 29,000+ individuals.')
    expect(old.verdict).toBe('block')
    expect(old.issues[0].suggestion).toContain('30,000+')
    expect(old.issues[0].source).toBe('nextjs/data/company.ts')
    const current = await factCheckText('We have trained 30,000+ individuals in 2,700+ training sessions.')
    expect(current.verdict).toBe('pass')
    expect(current.supported.map((s) => s.source)).toEqual(['nextjs/data/company.ts', 'nextjs/data/company.ts'])
    if (saved) process.env.ANTHROPIC_API_KEY = saved
  })

  it('queues a write for approval, applies it only when approved, and audits the decision', async () => {
    const mapped = mapIntake(companyEnquiryPayload(email, org))
    if (!mapped.ok) throw new Error(mapped.error)
    leadId = (await recordIntake(mapped.value, {})).leadId

    const actor: ToolActor = { kind: 'builtin', key: 'followup', name: 'Follow-up', scopes: ['crm:write', 'crm:read'], needsApproval: true }
    const outcome = await executeTool(actor, 'add_note', { leadId, body: 'Draft follow-up (not sent): checking in.' })
    expect(outcome.ok && 'pending' in outcome).toBe(true)
    const db = getDb()
    const notesBefore = await db.select().from(schema.activities).where(and(eq(schema.activities.leadId, leadId), eq(schema.activities.kind, 'note')))
    expect(notesBefore).toHaveLength(0)

    const approvalId = (outcome as { approvalId: string }).approvalId
    const [approver] = await db.select().from(schema.users).limit(1)
    const decided = await decideApproval(approvalId, 'approve', { id: approver.id, name: approver.name })
    expect(decided.ok).toBe(true)
    const notesAfter = await db.select().from(schema.activities).where(and(eq(schema.activities.leadId, leadId), eq(schema.activities.kind, 'note')))
    expect(notesAfter).toHaveLength(1)
    expect(notesAfter[0].actorLabel).toBe('Follow-up (built-in)')
    const audit = await db.select().from(schema.agentAudit).where(eq(schema.agentAudit.agentName, 'Follow-up (built-in)'))
    expect(audit.map((a) => a.argsSummary).some((s) => s.startsWith('approved by'))).toBe(true)

    // Approving twice does nothing.
    expect((await decideApproval(approvalId, 'approve', { id: approver.id, name: approver.name })).ok).toBe(false)
  })

  it('runs the programme matcher with a mocked model: shared tools, approval queue, fact check blocks the invented figure', async () => {
    const createMessage: CreateMessage = async ({ system, messages }) => {
      const usage = { input_tokens: 100, output_tokens: 50 }
      if (system.includes('You check a draft')) return { stop_reason: 'end_turn', usage, content: [{ type: 'text', text: '{"verdict":"revise","issues":[]}' }] }
      const turn = messages.length
      if (turn === 1) return { stop_reason: 'tool_use', usage, content: [{ type: 'tool_use', id: 't1', name: 'get_lead', input: { leadId } }] }
      if (turn === 3)
        return { stop_reason: 'tool_use', usage, content: [{ type: 'tool_use', id: 't2', name: 'add_note', input: { leadId, body: 'Draft proposal outline (for review): we have trained 99,999+ sales leaders.' } }] }
      return { stop_reason: 'end_turn', usage, content: [{ type: 'text', text: 'Outline saved for review.' }] }
    }
    const result = await runBuiltin('matcher', { trigger: `test-${run}`, leadId }, { createMessage })
    expect(result.status).toBe('done')
    expect(result.toolCalls.map((c) => c.tool)).toEqual(['get_lead', 'add_note'])
    expect(result.inputTokens).toBeGreaterThan(0)

    const [approval] = await getDb().select().from(schema.approvals).where(eq(schema.approvals.runId, result.id))
    expect(approval.status).toBe('pending')
    expect((approval.factCheck as { verdict: string }).verdict).toBe('block')
    await getDb().delete(schema.approvals).where(eq(schema.approvals.id, approval.id))
  })
})
