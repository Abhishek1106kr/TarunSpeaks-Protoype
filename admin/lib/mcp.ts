// The MCP server external agents connect to at /api/mcp. One server per request (stateless Streamable HTTP).
// Every MCP tool is listed with the scope it needs; executeTool (lib/tools.ts) enforces scope and approval and
// writes the audit log, the same path the built-in agents use.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { AuthedAgent } from './agents'
import { canUseTool } from './scopes'
import { MCP_TOOLS, executeTool, isWriteTool, tools, type ToolActor } from './tools'

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean }

export function buildMcpServer(agent: AuthedAgent) {
  const server = new McpServer(
    { name: 'tarunspeaks-admin', version: '0.2.0' },
    { instructions: 'TarunSpeaks CRM and knowledge base. Search the knowledge base for facts about programmes, case studies and the company before answering; never invent figures, clients, outcomes or prices. Lead stages: New, Contacted, Proposal, Won, Lost. Some write tools may return "Pending approval": the change then waits for a person to approve it. Website content (sites "brand" = tarunspeaks.in, "portfolio" = tarunmakhija.in): read a document with get_site_document, then propose_site_change with the complete new value; it goes live only after an approver approves it.' },
  )
  const actor: ToolActor = { kind: 'external', id: agent.id, name: agent.name, scopes: agent.scopes, needsApproval: agent.requireApproval }

  for (const name of MCP_TOOLS) {
    const tool = tools[name]
    const allowed = canUseTool(agent.scopes, name as Parameters<typeof canUseTool>[1])
    const approval = isWriteTool(name) && agent.requireApproval ? ' Changes wait for approval by the team.' : ''
    server.registerTool(
      name,
      {
        title: tool.title,
        description: `${tool.description} Needs scope ${tool.scope}${allowed ? '.' : ', which this token does not have.'}${approval}`,
        inputSchema: tool.input,
        annotations: { readOnlyHint: !isWriteTool(name) && name !== 'propose_site_change' && name !== 'propose_course_change', destructiveHint: false, openWorldHint: false },
      },
      async (args: unknown): Promise<ToolResult> => {
        const outcome = await executeTool(actor, name, args)
        if (!outcome.ok) return { isError: true, content: [{ type: 'text', text: outcome.error.replace('This agent lacks', 'This agent token lacks') }] }
        if ('pending' in outcome) return { content: [{ type: 'text', text: JSON.stringify({ status: 'pending_approval', approvalId: outcome.approvalId, message: outcome.message }) }] }
        return { content: [{ type: 'text', text: JSON.stringify(outcome.data, null, 2) }] }
      },
    )
  }
  return server
}
