import type { Metadata } from 'next'
import Link from 'next/link'
import { Bot, Check, CircleAlert, Inbox, Link2, ListChecks, Sparkles, X } from 'lucide-react'
import { TaskCheck } from '@/components/TaskList'
import { Avatar, EmptyState, Flag, SectionHead, buttonClass } from '@/components/ui'
import { getCurrentUser } from '@/lib/auth'
import { builtinAvailable } from '@/lib/builtin/runner'
import type { BuiltinKey } from '@/lib/builtin/defaults'
import { formatDateTime, plural, timeAgo, todayIso } from '@/lib/format'
import { sourceLabel, stages } from '@/lib/labels'
import { agentRail, activityFeed, boardPreview, briefNumbers, latestBrief, nextScheduledRun, pendingApprovals, shellCounts, tasksNeedingYou, untriagedLeads } from '@/lib/ui/home'
import { leadType } from '@/lib/ui/pipeline'
import { decideApprovalAction } from './actions'

export const metadata: Metadata = { title: 'Home' }

const timeZone = process.env.APP_TIMEZONE || 'Asia/Kolkata'

function greeting(now: Date) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(now))
  if (hour < 5) return 'Good evening'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

const longDate = (now: Date) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone }).format(now)
const shortDue = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`))
const clock = (d: Date) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone }).format(d)
const dayName = (d: Date) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone }).format(d)

function Ago({ value }: { value: Date }) {
  return (
    <time dateTime={value.toISOString()} title={formatDateTime(value)}>
      {timeAgo(value)}
    </time>
  )
}

const laneSwatch: Record<string, string> = { new: 'var(--blue-2)', contacted: 'var(--blue-text)', proposal: 'var(--amber)', won: 'var(--green)', lost: 'var(--text-3)' }
const laneEmpty: Record<string, string> = {
  new: 'New enquiries from the website land here',
  contacted: 'Move a lead here once you have replied',
  proposal: 'Nothing out for review',
  won: 'No wins yet',
  lost: 'None lost',
}

function dueFlag(due: string | null, today: string) {
  if (!due) return <Flag tone="off">No date</Flag>
  if (due < today) {
    const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${due}T00:00:00Z`)) / 86_400_000)
    return <Flag tone="red">Overdue {plural(days, 'day')}</Flag>
  }
  if (due === today) return <Flag tone="amber">Due today</Flag>
  return <Flag tone="off">Due {shortDue(due)}</Flag>
}

function agentLine(agent: Awaited<ReturnType<typeof agentRail>>[number], now: Date) {
  const next = nextScheduledRun(agent.key as BuiltinKey, now)
  if (agent.lastRun && agent.lastRun.status === 'running') return 'Running now'
  if (agent.lastRun) {
    const when = timeAgo(agent.lastRun.startedAt)
    const failed = agent.lastRun.status !== 'done'
    return `${failed ? 'Last run failed' : 'Ran'} ${when}${agent.lastRun.leadTitle && !failed ? ` on ${agent.lastRun.leadTitle}` : ''}`
  }
  if (next) {
    const tomorrow = new Date(now.getTime() + 86_400_000)
    const day = todayIsoOf(next) === todayIsoOf(now) ? 'today' : todayIsoOf(next) === todayIsoOf(tomorrow) ? 'tomorrow' : dayName(next)
    return `Next run ${day}, ${clock(next)}`
  }
  if (agent.key === 'triage') return 'Runs on each new enquiry'
  if (agent.key === 'keynote') return 'Runs on each speaking invite'
  if (agent.key === 'factcheck') return 'Checks drafts before they reach you'
  return 'Runs when you ask on a lead'
}

const todayIsoOf = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(d)

export default async function HomePage({ searchParams }: PageProps<'/'>) {
  const user = await getCurrentUser()
  const isAdmin = user?.role === 'admin'
  const [params, counts, board, tasks, approvals, untriaged, agents, feed, brief, numbers] = await Promise.all([
    searchParams,
    shellCounts(),
    boardPreview(4),
    tasksNeedingYou(4),
    isAdmin ? pendingApprovals(3) : Promise.resolve([]),
    untriagedLeads(3),
    agentRail(),
    activityFeed(8, user ?? undefined),
    latestBrief(),
    briefNumbers(),
  ])
  const now = new Date()
  const today = todayIso()
  const openLeads = counts.leads
  const totalLeads = [...board.counts.values()].reduce((a, b) => a + b, 0)
  const needsCount = tasks.length + approvals.length + untriaged.rows.length
  const agentsOn = agents.filter((a) => a.enabled).length
  const apiReady = builtinAvailable()

  return (
    <div className="home">
      <div className="home-col">
        <div className="home-head">
          <h1>{greeting(now)}</h1>
          <p>{longDate(now)}</p>
        </div>

        {params.denied ? (
          <p className="alert" role="alert">
            <CircleAlert className="icon" aria-hidden="true" />
            That page is for admins. Ask an admin if you need access.
          </p>
        ) : null}

        <section className="home-brief" aria-label="Today's brief">
          {brief ? (
            <>
              <div className="home-brief-top">
                <Avatar name={brief.agentKey === 'digest' ? 'Digest' : 'Triage'} bot />
                {brief.agentKey === 'digest' ? 'Brief from the weekly digest agent' : 'Latest note from the enquiry triage agent'}
                <span className="when">
                  Updated <Ago value={brief.finishedAt ?? brief.startedAt} />
                </span>
              </div>
              <p className="home-brief-text agent">{brief.output.length > 700 ? `${brief.output.slice(0, 680).trimEnd()}...` : brief.output}</p>
            </>
          ) : (
            <>
              <div className="home-brief-top">
                <span className="av av-bot" aria-hidden="true">
                  <Sparkles className="icon-xs" />
                </span>
                Today in numbers, from your pipeline
                <span className="when">Live</span>
              </div>
              <p className="home-brief-text">
                <ComputedBrief numbers={numbers} openLeads={openLeads} approvals={counts.approvals} untriaged={untriaged.total} unread={counts.inbox} isAdmin={isAdmin} />
              </p>
            </>
          )}
          <div className="home-chips">
            {isAdmin && counts.approvals ? (
              <Link className="home-chip" href="/approvals">
                <Check className="icon-sm" aria-hidden="true" />
                Review {counts.approvals === 1 ? 'the draft' : `${counts.approvals} drafts`}
              </Link>
            ) : null}
            <Link className="home-chip" href="/inbox">
              <Inbox className="icon-sm" aria-hidden="true" />
              Open the inbox{counts.inbox ? ` (${counts.inbox} unread)` : ''}
            </Link>
            {numbers.overdueTasks ? (
              <Link className="home-chip" href="/tasks?view=overdue">
                <ListChecks className="icon-sm" aria-hidden="true" />
                Overdue tasks
              </Link>
            ) : null}
            {brief && brief.sources.length ? (
              <Link className="home-chip" href={`/agents/${brief.agentKey}`}>
                <Link2 className="icon-sm" aria-hidden="true" />
                {plural(brief.sources.length, 'source')}
              </Link>
            ) : brief && isAdmin ? (
              <Link className="home-chip" href={`/agents/${brief.agentKey}`}>
                <Bot className="icon-sm" aria-hidden="true" />
                All runs
              </Link>
            ) : null}
          </div>
        </section>

        <section aria-labelledby="pipeline-title">
          <SectionHead id="pipeline-title" title="Pipeline" meta={`${openLeads} open`} href={totalLeads ? '/leads' : undefined} linkLabel="Open board" />
          <div className="home-board">
            {stages.map((stage) => {
              const cards = board.cards.get(stage.value) ?? []
              const n = board.counts.get(stage.value) ?? 0
              return (
                <div className="home-lane" key={stage.value}>
                  <div className="home-lane-head">
                    <i style={{ background: laneSwatch[stage.value] }} aria-hidden="true" />
                    <Link href={`/leads?stage=${stage.value}`}>{stage.label}</Link>
                    <span aria-label={plural(n, 'lead')}>{n}</span>
                  </div>
                  {cards.length ? (
                    <>
                      {cards.map((card) => {
                        const type = leadType(card.source, card.interest)
                        const org = card.organisationName ?? card.contactEmail.split('@')[1] ?? card.contactEmail
                        return (
                          <Link className="home-deal" href={`/leads/${card.id}`} key={card.id}>
                            <span className={type === 'Sign-up' ? 'home-tag plain' : 'home-tag'}>{type}</span>
                            <b>{card.title}</b>
                            <span className="home-deal-row">
                              <Avatar name={card.contactName || card.contactEmail} size="sm" />
                              <span className="org">{org}</span>
                            </span>
                          </Link>
                        )
                      })}
                      {n > cards.length ? (
                        <Link className="home-lane-more" href={`/leads?stage=${stage.value}`}>
                          {n - cards.length} more
                        </Link>
                      ) : null}
                    </>
                  ) : (
                    <div className="home-lane-empty">{laneEmpty[stage.value]}</div>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        <section aria-labelledby="needs-title">
          <SectionHead id="needs-title" title="Needs you" meta={needsCount || undefined} href="/tasks" linkLabel="All tasks" />
          {needsCount ? (
            <ul className="home-list">
              {tasks.map((task) => (
                <li className="home-item" key={`t-${task.id}`}>
                  <span className="home-item-lead above">
                    <TaskCheck task={task} />
                  </span>
                  <span className="home-item-text">
                    {task.leadId ? (
                      <Link className="home-item-link" href={`/leads/${task.leadId}`}>
                        {task.title}
                      </Link>
                    ) : (
                      <Link className="home-item-link" href="/tasks">
                        {task.title}
                      </Link>
                    )}
                    <small>{task.leadTitle ? (task.organisationName && !task.leadTitle.includes(task.organisationName) ? `${task.leadTitle}, ${task.organisationName}` : task.leadTitle) : 'Not linked to a lead'}</small>
                  </span>
                  <span className="home-item-end">
                    {dueFlag(task.dueDate, today)}
                    {task.assigneeName ? <Avatar name={task.assigneeName} label={`Assigned to ${task.assigneeName}`} /> : null}
                  </span>
                </li>
              ))}
              {approvals.map((a) => {
                const verdict = (a.factCheck as { verdict?: string } | null)?.verdict
                return (
                  <li className="home-item" key={`a-${a.id}`}>
                    <span className="home-item-lead">
                      <Avatar name={a.agentName} bot />
                    </span>
                    <span className="home-item-text">
                      <Link className="home-item-link" href="/approvals">
                        Approve: {a.summary}
                      </Link>
                      <small>
                        Proposed by {a.agentName}
                        {verdict ? `, fact check ${verdict === 'pass' ? 'passed' : verdict === 'revise' ? 'asks for changes' : 'blocked it'}` : ''}
                        {a.leadTitle ? `, ${a.leadTitle}` : ''}
                      </small>
                    </span>
                    <form className="home-item-end above" action={decideApprovalAction}>
                      <input type="hidden" name="approvalId" value={a.id} />
                      <button type="submit" name="decision" value="reject" className={buttonClass({ variant: 'quiet', tiny: true })}>
                        <X className="icon-xs" aria-hidden="true" />
                        Reject
                      </button>
                      <button type="submit" name="decision" value="approve" className={buttonClass({ variant: 'primary', tiny: true })}>
                        <Check className="icon-xs" aria-hidden="true" />
                        Approve
                      </button>
                    </form>
                  </li>
                )
              })}
              {untriaged.rows.map((lead) => (
                <li className="home-item" key={`l-${lead.id}`}>
                  <span className="home-item-lead">
                    <Avatar name={lead.contactName || lead.contactEmail} />
                  </span>
                  <span className="home-item-text">
                    <Link className="home-item-link" href={`/leads/${lead.id}`}>
                      Triage: {lead.title}
                    </Link>
                    <small>{[lead.organisationName ?? (lead.contactName || lead.contactEmail), sourceLabel(lead.source)].join(', ')}</small>
                  </span>
                  <span className="home-item-end">
                    <Flag tone="blue">New</Flag>
                    <Ago value={lead.createdAt} />
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="home-list">
              <EmptyState icon={ListChecks} title="Nothing needs you right now" compact>
                Overdue and upcoming tasks, agent drafts waiting for approval and new enquiries nobody has sorted yet show up here.
              </EmptyState>
            </div>
          )}
          {untriaged.total > untriaged.rows.length ? (
            <p className="home-list-foot">
              <Link href="/leads?stage=new">{plural(untriaged.total - untriaged.rows.length, 'more new lead')} to sort</Link>
            </p>
          ) : null}
        </section>
      </div>

      <aside className="home-col home-rail" aria-label="Agents and activity">
        <section aria-labelledby="agents-title">
          <SectionHead id="agents-title" title="Agents" meta={`${agentsOn} of ${agents.length} on`} href={isAdmin ? '/agents' : undefined} linkLabel="Manage" />
          <ul className="home-list">
            {agents.map((agent) => (
              <li className="home-agent" key={agent.key}>
                <Avatar name={agent.name} bot />
                <span className="home-item-text">
                  {isAdmin ? (
                    <Link className="home-item-link" href={`/agents/${agent.key}`}>
                      {agent.name}
                    </Link>
                  ) : (
                    <b>{agent.name}</b>
                  )}
                  <small>{agentLine(agent, now)}</small>
                </span>
                <span className="home-item-end">
                  {agent.waiting ? <Flag tone="amber">{agent.waiting} waiting</Flag> : agent.lastRun && agent.lastRun.status === 'failed' ? <Flag tone="red">Failed</Flag> : agent.enabled ? <Flag tone="green">On</Flag> : <Flag tone="off">Off</Flag>}
                </span>
              </li>
            ))}
          </ul>
          {!apiReady ? <p className="home-list-foot muted">The agents are switched on but cannot run until an Anthropic API key is added to the server environment.</p> : null}
        </section>

        <section aria-labelledby="activity-title">
          <SectionHead id="activity-title" title="Activity" href={isAdmin ? '/usage' : undefined} linkLabel="View all" />
          {feed.length ? (
            <ul className="home-feed">
              {feed.map((item) => (
                <li key={`${item.bot ? 'r' : 'a'}-${item.id}`}>
                  <Avatar name={item.who} bot={item.bot} />
                  <p>
                    {item.href ? (
                      <Link href={item.href}>
                        <b>{item.who}</b> {item.text}
                      </Link>
                    ) : (
                      <>
                        <b>{item.who}</b> {item.text}
                      </>
                    )}
                    <Ago value={item.at} />
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={Bot} title="No activity yet" compact>
              Enquiries, notes, stage moves and agent runs appear here as they happen, by people and agents alike.
            </EmptyState>
          )}
        </section>
      </aside>
    </div>
  )
}

function ComputedBrief({ numbers, openLeads, approvals, untriaged, unread, isAdmin }: { numbers: Awaited<ReturnType<typeof briefNumbers>>; openLeads: number; approvals: number; untriaged: number; unread: number; isAdmin: boolean }) {
  const parts: React.ReactNode[] = []
  parts.push(
    numbers.newLeads24h ? (
      <span key="new">
        <em>{plural(numbers.newLeads24h, 'enquiry', 'enquiries')}</em> came in since yesterday
        {untriaged ? `, and ${untriaged === 1 ? '1 new lead has' : `${untriaged} new leads have`} not been sorted yet. ` : '. '}
      </span>
    ) : (
      <span key="new">
        No new enquiries since yesterday. {untriaged ? `${untriaged === 1 ? '1 new lead has' : `${untriaged} new leads have`} not been sorted yet. ` : ''}
      </span>
    ),
  )
  if (numbers.overdueTasks || numbers.dueToday) {
    parts.push(
      <span key="tasks">
        {numbers.overdueTasks ? <em>{plural(numbers.overdueTasks, 'task')} overdue</em> : null}
        {numbers.overdueTasks && numbers.dueToday ? ' and ' : ''}
        {numbers.dueToday ? `${plural(numbers.dueToday, 'task')} due today` : ''}.{' '}
      </span>,
    )
  } else parts.push(<span key="tasks">No task is overdue. </span>)
  if (isAdmin && approvals) parts.push(<span key="appr">{approvals === 1 ? '1 agent draft is' : `${approvals} agent drafts are`} waiting for your approval. </span>)
  parts.push(
    <span key="open">
      {plural(openLeads, 'lead')} {openLeads === 1 ? 'is' : 'are'} open in the pipeline{unread ? `, and the inbox has ${unread} unread` : ''}.
    </span>,
  )
  return <>{parts}</>
}
