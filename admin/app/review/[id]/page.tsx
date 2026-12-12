import type { Metadata } from 'next'
import Link from 'next/link'
import { CircleAlert } from 'lucide-react'
import { getCurrentUser } from '@/lib/auth'
import { checkReviewToken, getChange } from '@/lib/cms'
import { preview } from '@/lib/cms/diff'
import { siteLabel } from '@/lib/cms/types'
import { ReviewForm } from './ReviewForm'
import s from './review.module.css'

export const metadata: Metadata = { title: 'Review a website change', robots: { index: false, follow: false } }

const when = (d: Date) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata' }).format(d)

const statusText: Record<string, string> = {
  approved: 'This change was approved and published.',
  rejected: 'This change was rejected. Nothing changed on the site.',
  superseded: 'This change was not applied: the content changed after it was proposed.',
  failed: 'This change could not be applied.',
}

// Reading this page never changes anything (mail scanners prefetch links). Decisions are POSTed by the form.
export default async function ReviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string | string[] }> }) {
  const { id } = await params
  const t = (await searchParams).t
  const token = typeof t === 'string' ? t : ''
  const [user, change] = await Promise.all([getCurrentUser(), getChange(id)])
  const isAdmin = user?.role === 'admin'
  const tokenOk = change ? await checkReviewToken(change.id, token) : false
  const allowed = isAdmin || tokenOk

  if (!change || !allowed) {
    return (
      <main className="auth-plain">
        <div className="auth-card">
          <h1>This link no longer works</h1>
          <p className="alert" role="alert">
            <CircleAlert className="icon" aria-hidden="true" />
            It has expired, was already used, or the change was decided. Sign in to see website changes.
          </p>
          <Link className="btn btn-quiet" href="/login">
            Go to sign in
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="auth-plain">
      <div className={s.wrap}>
        <div className={s.head}>
          <p className="meta">{siteLabel(change.site)} website change</p>
          <h1>{change.title}</h1>
          <p>
            Proposed by {change.authorName} on {when(change.createdAt)}. {change.diffCount} {change.diffCount === 1 ? 'difference' : 'differences'}.
          </p>
          {change.note ? <p className={s.value}>{change.note}</p> : null}
        </div>

        <div className="table-wrap">
          <table className={s.diff}>
            <thead>
              <tr>
                <th scope="col">What</th>
                <th scope="col">Before</th>
                <th scope="col">After</th>
              </tr>
            </thead>
            <tbody>
              {change.diff.map((d, i) => (
                <tr key={`${d.key}-${d.path}-${i}`}>
                  <td>{d.text}</td>
                  <td>{d.kind === 'moved' ? null : <div className={s.value}>{preview(d.before, 2000) || <span className={s.empty}>(empty)</span>}</div>}</td>
                  <td>{d.kind === 'moved' ? null : <div className={s.value}>{preview(d.after, 2000) || <span className={s.empty}>(empty)</span>}</div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {change.status === 'pending' ? (
          <>
            {change.stale ? (
              <p className="alert" role="alert">
                <CircleAlert className="icon" aria-hidden="true" />
                The content changed after this was proposed. Approving will not apply it; reject it and propose again.
              </p>
            ) : null}
            <ReviewForm changeId={change.id} token={isAdmin ? '' : token} />
          </>
        ) : (
          <p className={s.done}>
            {statusText[change.status] ?? `Status: ${change.status}.`}
            {change.decidedByName ? ` Decided by ${change.decidedByName}.` : ''}
            {change.publishResult ? ` ${change.publishResult}` : ''}
          </p>
        )}
      </div>
    </main>
  )
}
