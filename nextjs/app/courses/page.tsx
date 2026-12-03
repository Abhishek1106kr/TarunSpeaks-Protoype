import type { Metadata } from 'next'
import Link from 'next/link'
import { EnquiryCta } from '../../components/blocks/EnquiryCta'
import { PageIntro } from '../../components/blocks/PageIntro'
import { JsonLd } from '../../components/seo/JsonLd'
import { Button } from '../../components/ui/Button'
import { Photo } from '../../components/ui/Photo'
import { SectionHeader } from '../../components/ui/SectionHeader'
import { rmdm } from '../../data/courses'
import { breadcrumbJsonLd, pageMetadata } from '../../lib/seo'

export const metadata: Metadata = pageMetadata({
  title: 'Courses',
  description: 'Cohort-based courses by Tarun Makhija for individuals. RMDM is a 90-day, AI-first marketing career accelerator with live weekend sessions and 1:1 feedback.',
  path: '/courses',
})

// How joining works: the "application process" answer on the RMDM page (data/courses.ts, faq[0]).
const steps = [
  { title: 'Apply', text: 'Fill a short form with your background and goals.' },
  { title: 'Talk to the team', text: 'A 15 to 20 minute conversation to check RMDM is the right fit for you right now.' },
  { title: 'Confirm', text: 'If accepted, you receive a confirmation and payment details. Not every applicant is accepted.' },
  { title: 'Start', text: 'Live sessions on Saturday and Sunday, with recorded content to catch up.' },
]

export default function Page() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Courses', path: '/courses' }])} />
      <PageIntro
        crumbs={[{ name: 'Home', path: '/' }, { name: 'Courses', path: '/courses' }]}
        eyebrow="Courses"
        title="Learn the system, with a practitioner in the room."
        lead={<p>Cohort-based courses for individuals, led by Tarun Makhija. Looking to train a team instead? See our <Link href="/programs" className="underline decoration-line underline-offset-4 hover:decoration-brand-bright">corporate programs</Link>.</p>}
      />

      <section aria-labelledby="rmdm-title" className="section-y">
        <div className="container-x grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="relative aspect-[4/3] overflow-hidden rounded-[0.3rem] lg:col-span-6"><Photo name="photo-workshop-tables" alt="Tarun Makhija working with participants at round tables during a workshop" sizes="(min-width: 1024px) 40rem, 100vw" className="size-full object-cover" /></div>
          <div className="lg:col-span-6">
            <p className="t-meta">{rmdm.durationDays} days, cohort of {rmdm.cohortCap}</p>
            <h2 id="rmdm-title" className="t-h2 mt-2">RMDM: Real Marketing. Real Results.</h2>
            <p className="t-lead mt-4">{rmdm.summary}</p>
            <ul className="mt-6 border-t border-line">
              {['70+ hours of live weekend sessions', '1:1 guidance from Tarun and the team', 'Portfolio projects you can show in an interview', 'Merit-based scholarships and 0% EMI plans'].map((i) => <li key={i} className="border-b border-line-soft py-3 text-fg-2">{i}</li>)}
            </ul>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <Button to="/courses/rmdm" size="lg" arrow track="courses-rmdm">See the RMDM course</Button>
              <Button to="/contact?interest=career&course=rmdm" variant="quiet">Ask about the next cohort</Button>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="how-title" className="on-paper section-y">
        <div className="container-x">
          <SectionHeader id="how-title" eyebrow="How joining works" title="Four steps from enquiry to your first session." />
          <ol className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="border-t-2 border-brand pt-4">
                <span className="nums font-primary text-[2.2rem] font-semibold leading-none">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="mt-4 font-primary text-[1.15rem] font-semibold">{s.title}</h3>
                <p className="mt-2 text-[0.95rem] text-ink-2">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <EnquiryCta
        title="Not sure RMDM is right for you?"
        body="Tell us your background and goals. We’ll share the next cohort details and the full syllabus, and tell you honestly if it’s a fit."
        primary={{ label: 'Ask about RMDM', to: '/contact?interest=career&course=rmdm' }}
      />
    </>
  )
}
