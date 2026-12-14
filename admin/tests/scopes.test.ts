import { describe, expect, it } from 'vitest'
import { allowedTools, bearerToken, canUseTool, hasScope, summariseArgs, tokenPattern, toolNames } from '@/lib/scopes'

describe('agent scopes', () => {
  it('maps every tool to exactly the scope it needs', () => {
    expect(allowedTools(['knowledge:read'])).toEqual(['search_knowledge'])
    expect(allowedTools(['crm:read']).sort()).toEqual(['get_lead', 'list_leads', 'list_tasks'])
    expect(allowedTools(['crm:write']).sort()).toEqual(['add_note', 'create_task', 'update_lead_stage'])
    expect(allowedTools(['site:read']).sort()).toEqual(['get_course', 'get_site_document', 'list_courses', 'list_site_documents'])
    expect(allowedTools(['site:propose'])).toEqual(['propose_site_change', 'propose_course_change'])
    expect(allowedTools(['knowledge:read', 'crm:read', 'crm:write', 'site:read', 'site:propose']).sort()).toEqual([...toolNames].sort())
    expect(allowedTools([])).toEqual([])
  })

  it('does not let write imply read, or unknown scopes grant anything', () => {
    expect(canUseTool(['crm:write'], 'list_leads')).toBe(false)
    expect(canUseTool(['crm:read'], 'add_note')).toBe(false)
    expect(canUseTool(['crm:*', 'admin'], 'get_lead')).toBe(false)
    expect(hasScope(['knowledge:read'], 'crm:read')).toBe(false)
  })

  it('parses bearer headers strictly', () => {
    expect(bearerToken('Bearer abc')).toBe('abc')
    expect(bearerToken('bearer abc ')).toBe('abc')
    expect(bearerToken('Basic abc')).toBeNull()
    expect(bearerToken('Bearer')).toBeNull()
    expect(bearerToken(null)).toBeNull()
  })

  it('never writes a full token into an audit summary', () => {
    const token = `tsk_${'A'.repeat(43)}`
    expect(tokenPattern.test(token)).toBe(true)
    const summary = summariseArgs({ query: 'programs', note: token })
    expect(summary).not.toContain(token)
    expect(summary).toContain('tsk_AAAA…')
    expect(summariseArgs({ body: 'x'.repeat(1000) }).length).toBeLessThanOrEqual(240)
  })
})
