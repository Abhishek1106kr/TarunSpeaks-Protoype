import Link from 'next/link'
import { ArrowRightLeft, Inbox, ListChecks, StickyNote } from 'lucide-react'
import { When } from '@/components/LeadTable'
import { Avatar } from '@/components/ui'
import s from './pipeline.module.css'

export type TimelineEntry = {
  id: string
  kind: string
  body: string
  createdAt: Date
  userName: string | null
  agentName: string | null
  actorLabel: string | null
  leadId?: string | null
  leadTitle?: string | null
}

const kinds = {
  intake: { verb: 'sent the form', Icon: Inbox },
  note: { verb: 'added a note', Icon: StickyNote },
  stage: { verb: 'moved the stage', Icon: ArrowRightLeft },
  task: { verb: 'added a task', Icon: ListChecks },
} as const

// One stream for people, agents and the website form, so it is always clear who did what.
export function Timeline({ items, showLead = false, empty }: { items: TimelineEntry[]; showLead?: boolean; empty: string }) {
  if (!items.length) return <p className={s.note}>{empty}</p>
  return (
    <ol className={s.timeline}>
      {items.map((item) => {
        const kind = kinds[item.kind as keyof typeof kinds] ?? kinds.note
        const agent = item.actorLabel ?? item.agentName
        const actor = agent ?? item.userName ?? (item.kind === 'intake' ? 'Website form' : 'Someone')
        const long = item.kind === 'intake' || item.kind === 'note'
        return (
          <li key={item.id} className={s.event}>
            {agent ? (
              <Avatar name={agent} bot label={`Agent: ${agent}`} />
            ) : item.userName ? (
              <Avatar name={item.userName} />
            ) : (
              <span className={s.eventIcon} data-kind={item.kind} aria-hidden="true">
                <kind.Icon />
              </span>
            )}
            <div>
              <p className={s.eventHead}>
                <b>{actor}</b> {item.kind === 'intake' && item.actorLabel === 'Razorpay' ? 'confirmed a course payment' : item.kind === 'intake' && !agent && !item.userName ? 'brought in a new enquiry' : kind.verb}
                {item.actorLabel && item.userName ? `, approved by ${item.userName}` : ''}
                <When value={item.createdAt} className={s.when} />
              </p>
              {showLead && item.leadId ? (
                <p className={s.eventLead}>
                  On <Link href={`/leads/${item.leadId}`}>{item.leadTitle}</Link>
                </p>
              ) : null}
              {long ? <p className={s.eventBody}>{item.body}</p> : <p className={s.eventLine}>{item.body}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
