import type { Metadata } from 'next'
import Link from 'next/link'
import { cohortFacts, courseMoney, formatIstDate } from '../../../components/course/cohort'
import { PayForm } from '../../../components/course/PayForm'
import { Button } from '../../../components/ui/Button'
import { Eyebrow } from '../../../components/ui/Eyebrow'
import { rmdm, rmdmCohort } from '../../../data/courses'
import { razorpayConfigured } from '../../../lib/razorpay'
import { pageMetadata } from '../../../lib/seo'

export const metadata: Metadata = {
  ...pageMetadata({ title: 'Confirm your seat', description: `Pay the fee for ${rmdm.name} and confirm your seat in the batch.`, path: '/courses/enrol' }),
  robots: { index: false, follow: true },
}

// Payment for accepted applicants (after the call and the scholarship test). The fee and any scholarship are
// decided on the server; see app/courses/enrol/actions.ts.
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const code = typeof sp.code === 'string' ? sp.code.trim().toUpperCase().slice(0, 40) : ''
  const p = rmdm.pricing
  const c = cohortFacts(rmdmCohort)
  const { inr, monthly } = courseMoney(p.price, p.was)
  const open = razorpayConfigured()
  return (
    <section aria-labelledby="enrol-title" className="pt-[4.5rem]">
      <div className="container-x grid gap-12 py-12 lg:grid-cols-12 lg:py-16">
        <div className="lg:col-span-5">
          <nav aria-label="Breadcrumb" className="t-meta mb-6"><ol className="flex flex-wrap items-center gap-2"><li><Link href="/courses/digital-marketing" className="inline-flex min-h-11 items-center hover:text-fg">Digital marketing course</Link></li><li aria-hidden="true">/</li><li aria-current="page" className="text-fg-2">Confirm your seat</li></ol></nav>
          <Eyebrow>{rmdm.name}</Eyebrow>
          <h1 id="enrol-title" className="t-h1 mt-4 max-w-[14ch]">Confirm your seat.</h1>
          <p className="t-lead mt-5">For applicants the team has accepted after the call. Not applied yet? <Link href="/contact?interest=career&course=rmdm&request=enquiry" className="underline decoration-brand-bright underline-offset-4">Start here</Link>.</p>
          <dl className="mt-10 border-t border-line">
            {[
              ['Course', rmdm.name],
              ['Batch', [c.batch, c.start ? `starts ${formatIstDate(c.start)}` : ''].filter(Boolean).join(', ') || 'The next batch'],
              ['Fee', `${p.price}, inclusive of all taxes`],
              ['Or on EMI', `from ${inr(monthly)} a month at 0% over 12 months (card EMI at checkout)`],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-4 border-b border-line py-3"><dt className="t-meta">{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </div>
        <div className="lg:col-span-6 lg:col-start-7">
          <div className="rounded-[0.4rem] border border-line bg-canvas-2 p-6 sm:p-8">
            {open ? (
              <PayForm initialCode={code} />
            ) : (
              <div>
                <h2 className="font-primary text-[1.4rem] font-semibold">Online payment is not open yet.</h2>
                <p className="mt-3 text-fg-2">The team shares payment details after your call. Book one and they will take you through the fee, scholarships and EMI.</p>
                {code ? <p className="mt-4 rounded-[0.3rem] border border-brand-bright/50 px-4 py-3 text-[0.95rem]">Your code <span className="nums font-semibold">{code}</span> is saved in this link. Keep the email: it will work here once online payment opens.</p> : null}
                <div className="mt-6"><Button to="/contact?interest=career&course=rmdm" size="lg" arrow track="enrol-call">Book a free call</Button></div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
