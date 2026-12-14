// End to end against a running server (npm run dev): intake for all three payloads, then MCP tool calls with
// scoped agent tokens. Skipped when the server is not reachable. Everything it creates is deleted afterwards.
import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { eq, inArray, like } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'
import { closeDb, getDb, schema } from '@/db'
import { createAgent } from '@/lib/agents'
import { companyEnquiryPayload, leadEmailPayload, portfolioInvitePayload } from './payloads'

const BASE = process.env.E2E_BASE_URL || 'http://localhost:3300'
const up = await fetch(`${BASE}/login`, { signal: AbortSignal.timeout(30_000) }).then((r) => r.ok, () => false)

const run = randomBytes(4).toString('hex')
const emailA = `e2e-${run}-a@example.test`
const emailB = `e2e-${run}-b@example.test`
const orgA = `E2E Org ${run}`
const orgB = `E2E University ${run}`
const agentIds: string[] = []

async function intake(body: unknown, auth: 'header' | 'query' | 'none' = 'header') {
  const secret = process.env.INTAKE_SECRET ?? ''
  const url = auth === 'query' ? `${BASE}/api/intake?key=${encodeURIComponent(secret)}` : `${BASE}/api/intake`
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (auth === 'header') headers.Authorization = `Bearer ${secret}`
  const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) })
  return { status: response.status, json: (await response.json()) as Record<string, unknown> }
}

async function connect(token: string) {
  const client = new Client({ name: 'e2e-test', version: '1.0.0' })
  await client.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/api/mcp`), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }))
  return client
}

const textOf = (result: Awaited<ReturnType<Client['callTool']>>) => (result.content as { type: string; text: string }[])[0]?.text ?? ''

describe.skipIf(!up)(`end to end against ${BASE}`, () => {
  afterAll(async () => {
    const db = getDb()
    // The server emails each enquiry after responding (stored in the Outbox without a Resend key); let those land, then remove them.
    await new Promise((resolve) => setTimeout(resolve, 3000))
    await db.delete(schema.outboxEmails).where(like(schema.outboxEmails.text, `%e2e-${run}-%`))
    await db.delete(schema.contacts).where(like(schema.contacts.email, `e2e-${run}-%`))
    await db.delete(schema.organisations).where(inArray(schema.organisations.name, [orgA, orgB]))
    if (agentIds.length) {
      await db.delete(schema.agentAudit).where(inArray(schema.agentAudit.agentId, agentIds))
      await db.delete(schema.agents).where(inArray(schema.agents.id, agentIds))
    }
    await closeDb()
  })

  let companyLeadId = ''

  it('rejects intake without the secret', async () => {
    expect((await intake(companyEnquiryPayload(emailA, orgA), 'none')).status).toBe(401)
  })

  it('records all three site payloads and dedupes the contact by email', async () => {
    const company = await intake(companyEnquiryPayload(emailA, orgA))
    expect(company.status).toBe(201)
    expect(company.json).toMatchObject({ ok: true, source: 'company-enquiry', leadCreated: true, contactCreated: true })
    companyLeadId = String(company.json.leadId)

    // Same person signs up for email later: same contact, and a note on the open lead instead of a new lead.
    const email = await intake(leadEmailPayload(emailA.toUpperCase()), 'query')
    expect(email.status).toBe(200)
    expect(email.json).toMatchObject({ source: 'lead-email', leadCreated: false, contactCreated: false, leadId: companyLeadId, contactId: company.json.contactId })

    const invite = await intake(portfolioInvitePayload(emailB, orgB))
    expect(invite.status).toBe(201)
    expect(invite.json).toMatchObject({ source: 'portfolio-invite', leadCreated: true })

    const [contact] = await getDb().select().from(schema.contacts).where(eq(schema.contacts.email, emailA))
    expect(contact.name).toBe('Priya Example')
  })

  it('serves MCP tools by scope and audits each call', async () => {
    const full = await createAgent(`e2e full ${run}`, ['knowledge:read', 'crm:read', 'crm:write'], null as unknown as string)
    const readOnly = await createAgent(`e2e read ${run}`, ['crm:read'], null as unknown as string)
    agentIds.push(full.id, readOnly.id)

    const client = await connect(full.token)
    const { tools } = await client.listTools()
    expect(tools.map((t) => t.name).sort()).toEqual(['add_note', 'create_task', 'get_course', 'get_lead', 'get_site_document', 'list_courses', 'list_leads', 'list_site_documents', 'list_tasks', 'propose_course_change', 'propose_site_change', 'search_knowledge', 'update_lead_stage'])

    const search = await client.callTool({ name: 'search_knowledge', arguments: { query: 'AI training for sales teams', limit: 3 } })
    expect(search.isError).toBeFalsy()
    expect(JSON.parse(textOf(search)).length).toBeGreaterThan(0)

    const listed = JSON.parse(textOf(await client.callTool({ name: 'list_leads', arguments: { query: orgA } })))
    expect(listed.total).toBe(1)

    expect((await client.callTool({ name: 'add_note', arguments: { leadId: companyLeadId, body: 'Called, sending a proposal next week.' } })).isError).toBeFalsy()
    const moved = JSON.parse(textOf(await client.callTool({ name: 'update_lead_stage', arguments: { leadId: companyLeadId, stage: 'proposal' } })))
    expect(moved).toEqual({ from: 'New', to: 'Proposal', changed: true })
    expect((await client.callTool({ name: 'create_task', arguments: { leadId: companyLeadId, title: 'Send proposal', dueDate: '2027-01-15' } })).isError).toBeFalsy()

    const lead = JSON.parse(textOf(await client.callTool({ name: 'get_lead', arguments: { leadId: companyLeadId } })))
    expect(lead.stage).toBe('Proposal')
    expect(lead.details.raw).toBeUndefined()
    expect(lead.timeline.map((a: { kind: string }) => a.kind)).toEqual(expect.arrayContaining(['intake', 'note', 'stage', 'task']))
    expect(lead.tasks).toHaveLength(1)
    await client.close()

    // A read-only token sees which tools need a scope it lacks, and a write attempt is refused and audited.
    const limited = await connect(readOnly.token)
    const addNoteTool = (await limited.listTools()).tools.find((t) => t.name === 'add_note')
    expect(addNoteTool?.description).toContain('which this token does not have')
    const denied = await limited.callTool({ name: 'add_note', arguments: { leadId: companyLeadId, body: 'should not land' } })
    expect(denied.isError).toBe(true)
    expect(textOf(denied)).toContain('lacks the scope')
    expect((await limited.callTool({ name: 'list_leads', arguments: {} })).isError).toBeFalsy()
    await limited.close()

    const notes = await getDb().select().from(schema.activities).where(eq(schema.activities.leadId, companyLeadId))
    expect(notes.some((n) => n.body === 'should not land')).toBe(false)

    const audit = await getDb().select().from(schema.agentAudit).where(inArray(schema.agentAudit.agentId, agentIds))
    expect(audit.filter((row) => row.agentId === full.id && row.ok)).toHaveLength(6)
    expect(audit.filter((row) => row.agentId === readOnly.id).map((row) => [row.tool, row.ok]).sort()).toEqual([
      ['add_note', false],
      ['list_leads', true],
    ])
    expect(audit.every((row) => !row.argsSummary.includes(full.token))).toBe(true)
  })

  it('refuses missing and revoked tokens', async () => {
    const noAuth = await fetch(`${BASE}/api/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: '{}' })
    expect(noAuth.status).toBe(401)
    const agent = await createAgent(`e2e revoked ${run}`, ['crm:read'], null as unknown as string)
    agentIds.push(agent.id)
    await getDb().update(schema.agents).set({ revokedAt: new Date() }).where(eq(schema.agents.id, agent.id))
    await expect(connect(agent.token)).rejects.toThrow()
  })
})
