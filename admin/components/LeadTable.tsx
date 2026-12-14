import Link from 'next/link'
import { Building2, Mail, Mic, PenLine, type LucideIcon, IndianRupee, Phone } from 'lucide-react'
import { Avatar, Flag, type FlagTone } from '@/components/ui'
import { formatDateTime, timeAgo } from '@/lib/format'
import { stageLabel } from '@/lib/labels'
import { leadType } from '@/lib/ui/lead-type'
import s from '@/app/(app)/leads/pipeline.module.css'

export type LeadRow = {
  id: string
  title: string
  stage: string
  source: string
  interest: string | null
  createdAt: Date
  contactId: string
  contactName: string
  contactEmail: string
  organisationId: string | null
  organisationName: string | null
}

// Stage meaning: new needs a first reply (blue), proposal is waiting on the client (amber), won is good (green).
export const stageTone: Record<string, FlagTone> = { new: 'blue', contacted: 'off', proposal: 'amber', won: 'green', lost: 'off' }

export function StageFlag({ stage }: { stage: string }) {
  return <Flag tone={stageTone[stage] ?? 'off'}>{stageLabel(stage)}</Flag>
}

// Kept for pages that already import it.
export const StageTag = StageFlag

export function TypeTag({ source, interest }: { source: string; interest: string | null }) {
  const type = leadType(source, interest)
  return (
    <span className={s.tag} data-quiet={type === 'Sign-up' || type === 'Enquiry'}>
      {type}
    </span>
  )
}

const sourceMeta: Record<string, { label: string; Icon: LucideIcon }> = {
  'company-enquiry': { label: 'Company site', Icon: Building2 },
  'portfolio-invite': { label: 'Portfolio invite', Icon: Mic },
  'lead-email': { label: 'Email capture', Icon: Mail },
  manual: { label: 'Added by hand', Icon: PenLine },
  'course-payment': { label: 'Course payment', Icon: IndianRupee },
  'callback-request': { label: 'Call-back request', Icon: Phone },
}

export function SourceLabel({ source }: { source: string }) {
  const meta = sourceMeta[source] ?? { label: source, Icon: PenLine }
  return (
    <span className={s.source}>
      <meta.Icon aria-hidden="true" />
      {meta.label}
    </span>
  )
}

export function When({ value, className = 'num' }: { value: Date | string; className?: string }) {
  return (
    <time className={className} dateTime={new Date(value).toISOString()} title={formatDateTime(value)}>
      {timeAgo(value)}
    </time>
  )
}

export function Person({ name, sub }: { name: string; sub?: string | null }) {
  return (
    <span className={s.person}>
      <Avatar name={name} />
      <span>
        <span className={s.personName}>{name}</span>
        {sub ? <span className={s.sub}>{sub}</span> : null}
      </span>
    </span>
  )
}

// The lead list. Each row is one link (the title stretches over the row), so the row is a single tab stop.
export function LeadTable({ rows, compact = false }: { rows: LeadRow[]; compact?: boolean }) {
  return (
    <div className={`${s.scope} ${s.tableWrap}`}>
      <table className={s.table}>
        <thead>
          <tr>
            <th scope="col">Lead</th>
            <th scope="col" className={s.hideSmall}>
              Contact
            </th>
            <th scope="col" className={s.hideNarrow}>
              Type
            </th>
            {compact ? null : (
              <th scope="col" className={s.hideNarrow}>
                Source
              </th>
            )}
            <th scope="col">Stage</th>
            <th scope="col" className={`${s.hideNarrow} ${s.end}`}>
              Received
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className={s.titleCell}>
                <Link className={s.rowLink} href={`/leads/${row.id}`}>
                  {row.title}
                </Link>
                {row.interest || row.organisationName ? <span className={s.sub}>{[row.interest, row.organisationName].filter(Boolean).join(', ')}</span> : null}
              </td>
              <td className={s.hideSmall}>
                <Person name={row.contactName || row.contactEmail} sub={row.contactName ? row.contactEmail : null} />
              </td>
              <td className={s.hideNarrow}>
                <TypeTag source={row.source} interest={row.interest} />
              </td>
              {compact ? null : (
                <td className={s.hideNarrow}>
                  <SourceLabel source={row.source} />
                </td>
              )}
              <td>
                <StageFlag stage={row.stage} />
              </td>
              <td className={`${s.hideNarrow} ${s.end}`}>
                <When value={row.createdAt} className={s.when} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
