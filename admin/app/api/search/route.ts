// Search for the Ctrl+K palette. Signed-in staff only (session cookie); not an agent endpoint.
import { getCurrentUser } from '@/lib/auth'
import { listContacts, listLeads } from '@/lib/crm'
import { searchKnowledge } from '@/lib/knowledge'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  if (!(await getCurrentUser())) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  const q = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 200)
  if (q.length < 2) return Response.json({ results: [] })
  const [leads, contacts, knowledge] = await Promise.all([
    listLeads({ q, limit: 5 }),
    listContacts(q),
    searchKnowledge(q, 4).catch(() => []),
  ])
  return Response.json({
    results: [
      ...leads.rows.map((lead) => ({ group: 'Leads', kind: 'lead', href: `/leads/${lead.id}`, label: lead.title, sub: lead.organisationName ?? lead.contactEmail })),
      ...contacts.slice(0, 5).map((contact) => ({ group: 'Contacts', kind: 'contact', href: `/contacts/${contact.id}`, label: contact.name || contact.email, sub: contact.organisationName ?? contact.email })),
      ...knowledge.map((hit) => ({ group: 'Knowledge', kind: 'knowledge', href: `/knowledge/source?path=${encodeURIComponent(hit.sourcePath)}`, label: hit.title, sub: hit.sourcePath })),
    ],
  })
}
