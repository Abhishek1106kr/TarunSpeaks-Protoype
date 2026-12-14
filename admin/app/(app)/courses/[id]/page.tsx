import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ExternalLink } from 'lucide-react'
import { ActionForm } from '@/components/ActionForm'
import { updateCourseAction } from '@/lib/actions/courses'
import { requireUser } from '@/lib/auth'
import { getCourse, isCourseId } from '@/lib/courses'

export async function generateMetadata({ params }: PageProps<'/courses/[id]'>): Promise<Metadata> {
  const { id } = await params
  const c = isCourseId(id) ? await getCourse(id) : null
  return { title: c ? c.name : 'Course' }
}

const what: Record<string, string> = {
  pbcPlans: 'Name, price, struck-through price, badge, summary, extras and Topmate link of both Personal Branding courses',
  pbc: 'Hero line, audience, outcomes, what you work on, start date, schedule, the week-by-week curriculum, seats and what is included (shared by both Personal Branding courses)',
  pbcCoupons: 'Public discount codes such as WEBINAR20',
  pbcPage: 'Who it is and is not for, questions and answers, reviews',
  rmdm: 'Everything on the course page: summary, audiences, stages, modules, tools, pricing, FAQ, mentors, testimonials',
  rmdmCohort: 'The current batch: dates, seats, scholarships',
}

export default async function CoursePage({ params }: PageProps<'/courses/[id]'>) {
  await requireUser()
  const { id } = await params
  if (!isCourseId(id)) notFound()
  const c = await getCourse(id)
  if (!c) notFound()
  const shared = c.fields.some((f) => f.shared)
  return (
    <div className="page crs-page">
      <div className="page-head">
        <div>
          <h1>{c.name}</h1>
          <p>
            <a href={c.url} target="_blank" rel="noreferrer">
              {c.url.replace(/^https?:\/\//, '')} <ExternalLink size={13} aria-hidden="true" />
            </a>
            {c.pending ? <> · <Link href="/website/changes">{c.pending} {c.pending === 1 ? 'change' : 'changes'} waiting for approval</Link></> : null}
          </p>
        </div>
      </div>

      <section className="panel crs-section" aria-labelledby="quick">
        <h2 id="quick">Price, dates and seats</h2>
        <p className="meta">Change any field and send it for approval. Only what you change is sent.{shared ? ' Fields marked "both courses" also change the other Personal Branding course.' : ''}</p>
        <ActionForm action={updateCourseAction} submitLabel="Send for approval" pendingLabel="Sending" className="crs-form" reset={false}>
          <input type="hidden" name="courseId" value={c.id} />
          <div className="crs-fields">
            {c.fields.map((f) => (
              <label key={f.name} className={`field${f.type === 'textarea' ? ' wide' : ''}`}>
                <span>
                  {f.label}
                  {f.required ? ' *' : ''}
                  {f.shared ? <em className="crs-shared"> both courses</em> : null}
                </span>
                {f.type === 'textarea' ? (
                  <textarea className="input" name={`f_${f.name}`} defaultValue={f.value} rows={2} />
                ) : (
                  <input
                    className="input"
                    name={`f_${f.name}`}
                    defaultValue={f.value}
                    type={f.type === 'date' ? 'date' : f.type === 'number' ? 'number' : f.type === 'url' ? 'url' : 'text'}
                    inputMode={f.type === 'price' ? 'numeric' : undefined}
                    min={f.type === 'number' ? 0 : undefined}
                    required={f.required}
                  />
                )}
                {f.hint ? <span className="small muted">{f.hint}</span> : null}
              </label>
            ))}
          </div>
          <label className="field wide">
            <span>Note for the approver (optional)</span>
            <textarea className="input" name="note" rows={2} maxLength={4000} placeholder="Why this change, and where the new figure comes from." />
          </label>
        </ActionForm>
      </section>

      <section className="panel crs-section" aria-labelledby="content">
        <h2 id="content">All course content</h2>
        <p className="meta">Every word, list and image on the course page. Each opens the full editor (add, edit, reorder and remove items).</p>
        <ul className="crs-docs">
          {c.docs.map((d) => (
            <li key={d.key}>
              <Link href={`/website/brand/${d.key}`}>{d.label}</Link>
              <span className="small muted">{what[d.key] ?? ''}</span>
              <span className="small muted">
                Version {d.version}
                {d.pending ? ` · ${d.pending} waiting for approval` : ''}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel crs-section" aria-labelledby="codes">
        <h2 id="codes">Discount codes</h2>
        {c.id !== 'rmdm' ? (
          <>
            <p className="meta">Public codes (anyone who has the code can use it). Edit them in <Link href="/website/brand/pbcCoupons">Personal Branding coupon codes</Link>. A code&apos;s price is fixed, so check it after changing the course price.</p>
            {c.publicCodes.length ? (
              <ul className="crs-codes">
                {c.publicCodes.map((x) => (
                  <li key={x.code}>
                    <code>{x.code}</code> {x.price} ({x.label}){x.active ? '' : ' · switched off'}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="meta">None for this course.</p>
            )}
          </>
        ) : null}
        <p className="meta">
          Personal codes (for chosen people, emailed): {c.personalCodes.active} active of {c.personalCodes.total}. <Link href="/coupons">Create or manage them in Coupons</Link>.
        </p>
      </section>
    </div>
  )
}
