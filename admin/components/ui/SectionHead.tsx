import Link from 'next/link'
import type { ReactNode } from 'react'

// Section title (Poppins 14px), an optional muted count or note, and an optional link on the right.
export function SectionHead({ title, id, meta, href, linkLabel, action, as: Tag = 'h2' }: { title: ReactNode; id?: string; meta?: ReactNode; href?: string; linkLabel?: string; action?: ReactNode; as?: 'h2' | 'h3' }) {
  return (
    <div className="sec-head">
      <Tag id={id}>{title}</Tag>
      {meta !== undefined && meta !== null ? <span className="sec-meta">{meta}</span> : null}
      {href && linkLabel ? (
        <Link className="sec-more" href={href}>
          {linkLabel}
        </Link>
      ) : null}
      {action ? <span className="sec-more">{action}</span> : null}
    </div>
  )
}
