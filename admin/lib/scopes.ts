// Agent scopes and the tool-to-scope map. Pure, so tests/scopes.test.ts checks it directly.

export const scopes = [
  { value: 'knowledge:read', label: 'Search the knowledge base' },
  { value: 'crm:read', label: 'Read leads and tasks' },
  { value: 'crm:write', label: 'Add notes, move stages, create tasks' },
  { value: 'site:read', label: 'Read website content' },
  { value: 'site:propose', label: 'Propose website changes (an approver must approve them)' },
] as const

export type Scope = (typeof scopes)[number]['value']
export const scopeValues = scopes.map((scope) => scope.value) as [Scope, ...Scope[]]

export const toolScopes = {
  search_knowledge: 'knowledge:read',
  list_leads: 'crm:read',
  get_lead: 'crm:read',
  list_tasks: 'crm:read',
  add_note: 'crm:write',
  update_lead_stage: 'crm:write',
  create_task: 'crm:write',
  list_site_documents: 'site:read',
  get_site_document: 'site:read',
  propose_site_change: 'site:propose',
  list_courses: 'site:read',
  get_course: 'site:read',
  propose_course_change: 'site:propose',
} as const satisfies Record<string, Scope>

export type ToolName = keyof typeof toolScopes
export const toolNames = Object.keys(toolScopes) as ToolName[]

export const isScope = (value: string): value is Scope => (scopeValues as string[]).includes(value)

// Scopes are independent: crm:write does not imply crm:read.
export const hasScope = (granted: readonly string[], needed: Scope) => granted.includes(needed)

export const canUseTool = (granted: readonly string[], tool: ToolName) => hasScope(granted, toolScopes[tool])

export const allowedTools = (granted: readonly string[]) => toolNames.filter((tool) => canUseTool(granted, tool))

// Agent tokens: "tsk_" + 43 url-safe characters (32 random bytes).
export const TOKEN_PREFIX = 'tsk_'
export const tokenPattern = /^tsk_[A-Za-z0-9_-]{43}$/

// Bearer header parsing shared by the MCP and intake endpoints.
export function bearerToken(header: string | null | undefined) {
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header ?? '')
  return match?.[1] ?? null
}

// A display-safe hint for a token: never more than the prefix and four characters.
export const tokenHint = (token: string) => `${token.slice(0, TOKEN_PREFIX.length + 4)}…`

// Summarises tool arguments for the audit log: short, truncated, and never a credential.
export function summariseArgs(args: unknown, max = 240) {
  if (args === undefined || args === null) return ''
  const json = JSON.stringify(args, (_key, value) => {
    if (typeof value === 'string') {
      if (tokenPattern.test(value)) return tokenHint(value)
      return value.length > 80 ? `${value.slice(0, 77)}...` : value
    }
    return value
  })
  return json.length > max ? `${json.slice(0, max - 3)}...` : json
}
