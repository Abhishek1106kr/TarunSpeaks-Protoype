import type { Metadata } from 'next'
import Link from 'next/link'
import { z } from 'zod'
import { Columns3, Inbox, SearchX, Table2 } from 'lucide-react'
import { ActionForm } from '@/components/ActionForm'
import { LeadBoard } from '@/components/LeadBoard'
import { LeadTable } from '@/components/LeadTable'
import { ButtonLink, EmptyState } from '@/components/ui'
import { listLeads } from '@/lib/crm'
import { formatDateTime, plural, timeAgo } from '@/lib/format'
import { sourceValues, sources, stageValues, stages } from '@/lib/labels'
import { leadType } from '@/lib/ui/lead-type'
import { stageCounts } from '@/lib/ui/pipeline'
import { createLeadAction } from '../actions'
import { FilterBar } from './FilterBar'
import s from './pipeline.module.css'

export const metadata: Metadata = { title: 'Leads' }

const PAGE_SIZE = 50

const filtersSchema = z.object({
  stage: z.enum(stageValues).optional().catch(undefined),
  source: z.enum(sourceValues).optional().catch(undefined),
  q: z.string().max(200).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).optional().catch(undefined),
  new: z.string().optional().catch(undefined),
  view: z.enum(['table', 'board']).optional().catch(undefined),
})

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

export default async function LeadsPage({ searchParams }: PageProps<'/leads'>) {
  const raw = await searchParams
  const filters = filtersSchema.parse(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, first(v)])))
  const page = filters.page ?? 1
  const board = filters.view === 'board'
  const [{ rows, total }, counts] = await Promise.all([
    board ? listLeads({ source: filters.source, q: filters.q, limit: 200 }) : listLeads({ stage: filters.stage, source: filters.source, q: filters.q, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }),
    stageCounts(),
  ])
  const all = [...counts.values()].reduce((sum, n) => sum + n, 0)
  const open = (counts.get('new') ?? 0) + (counts.get('contacted') ?? 0) + (counts.get('proposal') ?? 0)

  const href = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams()
    const merged = { view: filters.view, stage: filters.stage, source: filters.source, q: filters.q, ...patch }
    for (const [key, value] of Object.entries(merged)) if (value) params.set(key, value)
    const query = params.toString()
    return query ? `/leads?${query}` : '/leads'
  }
  const filtered = Boolean(filters.stage || filters.source || filters.q)

  return (
    <div className={`page ${s.scope} ${s.page}`}>
      <div className={s.head}>
        <div>
          <h1>Leads</h1>
          <p className={s.headSub}>
            {plural(all, 'lead')}, {open} open. Every enquiry and invitation, newest first.
          </p>
        </div>
        <div className={s.headActions}>
          <nav className={s.switch} aria-label="View">
            <Link href={href({ view: undefined })} aria-current={!board ? 'page' : undefined}>
              <Table2 width={14} height={14} aria-hidden="true" />
              Table
            </Link>
            <Link href={href({ view: 'board', stage: undefined, page: undefined })} aria-current={board ? 'page' : undefined}>
              <Columns3 width={14} height={14} aria-hidden="true" />
              Board
            </Link>
          </nav>
        </div>
      </div>

      {filters.new ? (
        <section className={s.newLead} aria-labelledby="new-lead-title">
          <h2 id="new-lead-title">Add a lead by hand</h2>
          <ActionForm action={createLeadAction} submitLabel="Create lead" pendingLabel="Creating" className="form-grid" extraActions={<Link className={s.clear} href={href({ new: undefined })}>Cancel</Link>}>
            <label className="field wide">
              <span>Title</span>
              <input className="input" name="title" required maxLength={300} placeholder="Keynote for an annual sales meet" />
            </label>
            <label className="field">
              <span>Contact name</span>
              <input className="input" name="name" required maxLength={150} autoComplete="off" />
            </label>
            <label className="field">
              <span>Contact email</span>
              <input className="input" name="email" type="email" required maxLength={200} autoComplete="off" />
            </label>
            <label className="field">
              <span>Organisation</span>
              <input className="input" name="organisation" maxLength={200} autoComplete="off" />
            </label>
            <label className="field">
              <span>Interest</span>
              <input className="input" name="interest" maxLength={120} placeholder="AI capability building" />
            </label>
            <label className="field wide">
              <span>First note</span>
              <textarea className="textarea" name="note" maxLength={5000} placeholder="Where this lead came from and what they asked for." />
            </label>
          </ActionForm>
        </section>
      ) : null}

      <div className={s.toolbar}>
        {board ? (
          <p className={s.boardHint}>Drag a card to another lane, or use its Move to menu.</p>
        ) : (
          <nav className={s.tabs} aria-label="Filter by stage">
            <Link href={href({ stage: undefined, page: undefined })} aria-current={!filters.stage ? 'page' : undefined}>
              All <span className={s.tabCount}>{all}</span>
            </Link>
            {stages.map((stage) => (
              <Link key={stage.value} href={href({ stage: stage.value, page: undefined })} aria-current={filters.stage === stage.value ? 'page' : undefined}>
                {stage.label} <span className={s.tabCount}>{counts.get(stage.value) ?? 0}</span>
              </Link>
            ))}
          </nav>
        )}
        <div className={s.filters}>
          <FilterBar
            label="Filter leads"
            placeholder="Search leads"
            q={filters.q}
            source={filters.source}
            sources={sources}
            hidden={{ view: board ? 'board' : undefined, stage: board ? undefined : filters.stage }}
          />
          {filtered ? (
            <Link className={s.clear} href={board ? '/leads?view=board' : '/leads'}>
              Clear
            </Link>
          ) : null}
        </div>
      </div>

      {board ? (
        <LeadBoard
          leads={rows.map((row) => ({
            id: row.id,
            title: row.title,
            stage: row.stage,
            type: leadType(row.source, row.interest),
            contact: row.contactName || row.contactEmail,
            organisation: row.organisationName,
            received: timeAgo(row.createdAt),
            receivedFull: formatDateTime(row.createdAt),
          }))}
        />
      ) : rows.length ? (
        <section aria-label="Lead list">
          <LeadTable rows={rows} />
          <div className={s.foot}>
            <p className={s.num}>
              {plural(total, 'lead')}
              {total > PAGE_SIZE ? `, page ${page} of ${Math.ceil(total / PAGE_SIZE)}` : ''}
            </p>
            <div>
              {page > 1 ? (
                <ButtonLink tiny href={href({ page: String(page - 1) })}>
                  Previous page
                </ButtonLink>
              ) : null}
              {page * PAGE_SIZE < total ? (
                <ButtonLink tiny href={href({ page: String(page + 1) })}>
                  Next page
                </ButtonLink>
              ) : null}
            </div>
          </div>
        </section>
      ) : filtered ? (
        <EmptyState icon={SearchX} title="No leads match these filters" action={<ButtonLink href="/leads">Clear filters</ButtonLink>}>
          Try another stage, all sources, or part of a name or organisation.
        </EmptyState>
      ) : (
        <EmptyState icon={Inbox} title="No leads yet" action={<ButtonLink href={href({ new: '1' })}>Add a lead by hand</ButtonLink>}>
          Website enquiries and speaking invitations land here as soon as the forms post to the intake address.
        </EmptyState>
      )}
    </div>
  )
}
