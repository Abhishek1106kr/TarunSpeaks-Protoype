import type { Metadata } from 'next'
import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { requireUser } from '@/lib/auth'
import { listCourses } from '@/lib/courses'

export const metadata: Metadata = { title: 'Courses' }

const day = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(`${iso}T00:00:00+05:30`)) : 'Not set')

export default async function CoursesPage() {
  await requireUser()
  const courses = await listCourses()
  return (
    <div className="page crs-page">
      <div className="page-head">
        <div>
          <h1>Courses</h1>
          <p>Every course on tarunspeaks.in: price, dates, seats, codes and all of its content. Edits are sent for approval and go live once approved.</p>
        </div>
      </div>
      <div className="crs-grid">
        {courses.map((c) => (
          <article key={c.id} className="panel crs-card">
            <div className="crs-card-head">
              <h2>
                <Link href={`/courses/${c.id}`}>{c.name}</Link>
              </h2>
              {c.badge ? <span className="flag crs-badge">{c.badge}</span> : null}
            </div>
            <p className="crs-price">
              <strong>{c.price || 'No price'}</strong>
              {c.was ? <s>{c.was}</s> : null}
            </p>
            <dl className="crs-facts">
              <div><dt>Starts</dt><dd>{day(c.startDate)}</dd></div>
              <div><dt>Seats</dt><dd>{c.seats ?? 'Not set'}{c.seatsTaken != null ? ` (${c.seatsTaken} taken)` : ''}</dd></div>
              <div><dt>Codes</dt><dd>{c.publicCodes.filter((x) => x.active).length} public, {c.personalCodes.active} personal</dd></div>
              <div><dt>Waiting for approval</dt><dd>{c.pending ? <Link href="/website/changes">{c.pending}</Link> : 'None'}</dd></div>
            </dl>
            <div className="crs-actions">
              <Link className="btn btn-primary" href={`/courses/${c.id}`}>Manage course</Link>
              <a className="btn btn-quiet" href={c.url} target="_blank" rel="noreferrer">
                View on site <ExternalLink size={14} aria-hidden="true" />
              </a>
            </div>
          </article>
        ))}
      </div>
      <p className="meta crs-foot">A new course needs its page built on the website first; ask the developer, then it appears here.</p>
    </div>
  )
}
