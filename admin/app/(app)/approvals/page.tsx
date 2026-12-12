import type { Metadata } from 'next'
import Link from 'next/link'
import { desc, eq, ne } from 'drizzle-orm'
import { ArrowRight, ClipboardCheck } from 'lucide-react'
import { getDb, schema } from '@/db'
import { Avatar, EmptyState, Flag } from '@/components/ui'
import { requireAdmin } from '@/lib/auth'
import { isBuiltinKey } from '@/lib/builtin/defaults'
import type { FactCheck } from '@/lib/builtin/factcheck'
import { formatDue } from '@/lib/format'
import { stageLabel } from '@/lib/labels'
import { agentLetter } from '@/lib/ui/agents'
import { Ago } from '@/lib/ui/time'
import { decideApprovalAction } from '../actions'

export const metadata: Metadata = { title: 'Approvals' }

const verdictLabel = { pass: 'Fact check passed', revise: 'Fact check: revise', block: 'Fact check: blocked' }
const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : null)
const words = (key: string) => key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="ap-diff-line">
      <span className="ap-diff-key">{label}</span>
      {children}
    </div>
  )
}

// The proposed change as a reader sees it, not as JSON.
function Diff({ tool, args, currentStage }: { tool: string; args: Record<string, unknown>; currentStage: string | null }) {
  if (tool === 'update_lead_stage') {
    return (
      <div className="ap-diff">
        <Line label="Stage">
          {currentStage ? <span className="ap-from">{stageLabel(currentStage)}</span> : null}
          {currentStage ? <ArrowRight className="icon-sm ap-arrow" aria-label="to" role="img" /> : null}
          <span className="ap-to">{stageLabel(String(args.stage ?? ''))}</span>
        </Line>
      </div>
    )
  }
  if (tool === 'add_note') {
    return (
      <div className="ap-diff">
        <span className="ap-diff-key">New note</span>
        <p className="ap-quote">{str(args.body) ?? ''}</p>
      </div>
    )
  }
  if (tool === 'create_task') {
    return (
      <div className="ap-diff">
        <Line label="New task">
          <span className="ap-to">{str(args.title)}</span>
        </Line>
        {str(args.dueDate) ? (
          <Line label="Due">
            <span>{formatDue(String(args.dueDate))}</span>
          </Line>
        ) : null}
      </div>
    )
  }
  const entries = Object.entries(args).filter(([k, v]) => k !== 'leadId' && (str(v) !== null || typeof v === 'boolean'))
  return (
    <div className="ap-diff">
      {entries.map(([k, v]) => (
        <Line key={k} label={words(k)}>
          <span className="ap-to">{typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v)}</span>
        </Line>
      ))}
    </div>
  )
}

export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin()
  const sp = await searchParams
  const view = sp.view === 'decided' ? 'decided' : 'pending'
  const db = getDb()
  const base = { a: schema.approvals, leadTitle: schema.leads.title, leadStage: schema.leads.stage, decidedBy: schema.users.name }
  const [rows, [pendingCount]] = await Promise.all([
    db
      .select(base)
      .from(schema.approvals)
      .leftJoin(schema.leads, eq(schema.leads.id, schema.approvals.leadId))
      .leftJoin(schema.users, eq(schema.users.id, schema.approvals.decidedBy))
      .where(view === 'pending' ? eq(schema.approvals.status, 'pending') : ne(schema.approvals.status, 'pending'))
      .orderBy(desc(view === 'pending' ? schema.approvals.createdAt : schema.approvals.decidedAt))
      .limit(view === 'pending' ? 200 : 50),
    db.$count(schema.approvals, eq(schema.approvals.status, 'pending')).then((n) => [n]),
  ])

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Approvals</h1>
          <p>Changes agents have proposed. Nothing touches CRM data until you approve it, and every decision is logged.</p>
        </div>
        <nav className="segmented" aria-label="Filter approvals">
          <Link href="/approvals" aria-current={view === 'pending' ? 'page' : undefined}>
            Waiting <span className="num muted">{pendingCount}</span>
          </Link>
          <Link href="/approvals?view=decided" aria-current={view === 'decided' ? 'page' : undefined}>
            Decided
          </Link>
        </nav>
      </div>

      {rows.length ? (
        <ul className="ap-items">
          {rows.map(({ a, leadTitle, leadStage, decidedBy }) => {
            const fc = a.factCheck as FactCheck | null
            const letter = a.builtinKey && isBuiltinKey(a.builtinKey) ? agentLetter[a.builtinKey] : a.agentName
            return (
              <li key={a.id} className="ap">
                <Avatar name={letter} bot label={a.agentName} />
                <div className="ap-main">
                  <h2 className="ap-title">{a.summary}</h2>
                  <p className="ap-sub">
                    Proposed by {a.agentName} <Ago value={a.createdAt} />
                    {leadTitle && a.leadId ? (
                      <>
                        {' on '}
                        <Link href={`/leads/${a.leadId}`}>{leadTitle}</Link>
                      </>
                    ) : null}
                  </p>
                  <Diff tool={a.tool} args={a.args} currentStage={view === 'pending' ? leadStage : null} />
                  <div className="ap-check">
                    {fc ? (
                      <span className="verdict" data-verdict={fc.verdict}>
                        {verdictLabel[fc.verdict]}
                      </span>
                    ) : (
                      <span className="verdict" data-verdict="none">
                        Not fact checked
                      </span>
                    )}
                    {fc?.checkedFigures.length ? <span>Figures checked: {fc.checkedFigures.join(', ')}</span> : null}
                  </div>
                  {fc?.issues.length ? (
                    <ul className="ap-issues">
                      {fc.issues.map((issue, i) => (
                        <li key={i}>
                          <strong>{issue.problem}</strong>
                          {issue.suggestion ? ` ${issue.suggestion}` : ''}
                          {issue.source ? ` Source: ${issue.source}` : ''}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
                <div className="ap-decide">
                  {a.status === 'pending' ? (
                    <form action={decideApprovalAction} className="ap-decide">
                      <input type="hidden" name="approvalId" value={a.id} />
                      <button type="submit" name="decision" value="reject" className="btn btn-quiet btn-tiny">
                        Reject
                      </button>
                      <button type="submit" name="decision" value="approve" className="btn btn-primary btn-tiny">
                        Approve
                      </button>
                    </form>
                  ) : (
                    <span className="ap-check">
                      <Flag tone={a.status === 'approved' ? 'green' : a.status === 'rejected' ? 'off' : 'red'}>{a.status === 'approved' ? 'Approved' : a.status === 'rejected' ? 'Rejected' : 'Failed'}</Flag>
                      {decidedBy ? <span>by {decidedBy}</span> : null}
                      {a.decidedAt ? <Ago value={a.decidedAt} /> : null}
                    </span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState icon={ClipboardCheck} title={view === 'pending' ? 'Nothing waiting' : 'No decisions yet'}>
          {view === 'pending' ? 'When an agent with approval switched on proposes a note, a stage move, a task or a session, it appears here for you to approve or reject.' : 'Approved and rejected changes are listed here.'}
        </EmptyState>
      )}
    </div>
  )
}
