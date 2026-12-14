import type { Metadata } from 'next'
import type { CSSProperties } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { EnquiryCta } from '../../components/blocks/EnquiryCta'
import { Countdown, EnrollingBadge } from '../../components/course/Countdown'
import { cohortFacts, courseMoney, formatIstDate, parseIst } from '../../components/course/cohort'
import { CourseFinder } from '../../components/course/CourseFinder'
import { TrackView } from '../../components/course/TrackView'
import { JsonLd } from '../../components/seo/JsonLd'
import { Button } from '../../components/ui/Button'
import { Eyebrow } from '../../components/ui/Eyebrow'
import { SectionHeader } from '../../components/ui/SectionHeader'
import { proofStats } from '../../data/company'
import { pbc, pbcPage, pbcPlans, rmdm, rmdmCohort, rmdmImages } from '../../data/courses'
import { absoluteUrl, breadcrumbJsonLd, pageMetadata } from '../../lib/seo'

// All three live courses, side by side. Each has its own full page: /courses/personal-branding and
// /courses/digital-marketing (the old /courses/rmdm redirects there).
const path = '/courses'

export const metadata: Metadata = {
  ...pageMetadata({
    title: 'Live courses with Tarun Makhija',
    description: `Three live courses starting January 2027: ${pbc.name} (6 weeks, ${pbcPlans[0]?.price ?? ''}), the same with 1:1 mentorship, and ${rmdm.name} (90 days, ${rmdm.pricing.price}). Compare them and book your seat.`,
    path,
    image: '/images/banners/all-courses-link.jpg',
  }),
}

const rupeesOf = (v: string) => Number(v.replace(/[^0-9]/g, ''))
const delay = (s: number) => ({ '--enter-delay': `${s}s` }) as CSSProperties

export default function Page() {
  const r = cohortFacts(rmdmCohort)
  const { inr, monthly } = courseMoney(rmdm.pricing.price, rmdm.pricing.was)
  const pbcStart = parseIst(pbc.startDate, false)
  const sameStart = pbcStart !== null && r.start === pbcStart
  const firstStart = [pbcStart, r.start].filter((v): v is number => v !== null).sort((a, b) => a - b)[0] ?? null

  const courses = [
    ...pbcPlans.map((plan) => ({
      key: plan.id === 'premium' ? 'pbc-mentorship' : 'pbc',
      href: `/courses/${plan.slug}`,
      cta: { label: 'Book your seat', to: `/courses/${plan.slug}#checkout` },
      image: plan.id === 'premium' ? '/images/profile/founder-portrait.webp' : '/images/rmdm/tarun/portrait-white-shirt.webp',
      imageAlt: 'Tarun Makhija',
      imagePos: 'object-top',
      kicker: plan.id === 'premium' ? '6 weeks · Live cohort + 1:1' : '6 weeks · Live cohort',
      badge: plan.badge,
      name: plan.title,
      line: plan.id === 'premium' ? 'The full live cohort, plus two private 30-minute calls with Tarun.' : pbc.hero,
      start: pbcStart,
      facts: [
        ['Starts', pbcStart ? formatIstDate(pbcStart) : pbc.introSession],
        ['Format', `${pbc.liveSessions} live sessions, Tue and Thu`],
        ['Live time', plan.id === 'premium' ? `${pbc.liveHours} hours + 2 × 30 min 1:1` : `${pbc.liveHours} hours`],
        ['Seats', `${pbc.seats}`],
      ],
      outcomes: plan.id === 'premium' ? [plan.extras[0], plan.extras[1], pbc.outcomes[4]] : [pbc.outcomes[0], pbc.outcomes[2], pbc.outcomes[4]],
      price: plan.price,
      was: plan.was,
      priceNote: plan.id === 'premium' ? 'Lifetime access to the course. Pay online, here.' : 'Lifetime access. Pay online, coupon codes accepted.',
      enrolNote: 'Book directly. No application needed.',
    })),
    {
      key: 'rmdm',
      badge: '',
      href: `/courses/digital-marketing`,
      cta: { label: 'Apply for the batch', to: '/contact?interest=career&course=rmdm&request=enquiry' },
      image: '/images/rmdm/tarun/classroom-teaching.webp',
      imageAlt: 'Tarun Makhija teaching a live session to a room of learners',
      imagePos: 'object-[50%_35%]',
      kicker: '90 days · Live cohort',
      name: rmdm.name,
      line: 'Become digital savvy in 90 days.',
      start: r.start,
      facts: [
        ['Starts', r.start ? formatIstDate(r.start) : 'Ask the team'],
        ['Format', 'Live weekend sessions'],
        ['Live time', `${rmdm.hours.live} hours, plus ${rmdm.hours.recorded} recorded`],
        ['Seats', `${r.seatsTotal}`],
      ],
      outcomes: [rmdm.outcomes[0].title, `${rmdm.mentors.length} industry mentors`, 'Job and internship support'],
      price: rmdm.pricing.price,
      was: rmdm.pricing.was,
      priceNote: `or ${inr(monthly)} a month on 0% EMI. Scholarships up to ₹17,000.`,
      enrolNote: 'Apply, then a short call with the team.',
    },
  ]

  const [pStd, pPro] = [pbcPlans.find((p) => p.id === 'standard')!, pbcPlans.find((p) => p.id === 'premium')!]
  const compare: [string, string, string, string][] = [
    ['Best for', 'Building visibility and credibility around your own name', 'The same, with personal guidance from Tarun', 'A career or business in digital marketing'],
    ['Length', `${pbc.weeks} weeks`, `${pbc.weeks} weeks`, `${rmdm.durationDays} days`],
    ['Schedule', 'Tuesdays and Thursdays', 'Tuesdays and Thursdays', 'Saturdays and Sundays'],
    ['Live time', `${pbc.liveHours} hours, no recordings`, `${pbc.liveHours} hours, plus two 30-minute 1:1 calls`, `${rmdm.hours.live} live hours and ${rmdm.hours.recorded} recorded`],
    ['You finish with', '10 to 15 published posts and a 90-day plan', 'The same, plus personal feedback on your brand', 'Portfolio projects and job support'],
    ['Seats', `${pbc.seats}`, `${pbc.seats}`, `${r.seatsTotal}`],
    ['Fee', `${pStd.price} (was ${pStd.was})`, `${pPro.price} (was ${pPro.was})`, `${rmdm.pricing.price} (was ${rmdm.pricing.was}), 0% EMI`],
    ['How you join', 'Book and pay online, here', 'Book and pay online, here', 'Apply, a call with the team, then pay online here'],
  ]

  const finder = {
    pbc: { key: 'pbc', name: pStd.title, href: `/courses/${pStd.slug}`, price: `${pStd.price}, 6 weeks`, why: 'Six weeks of live sessions to define your position, rebuild your profile and publish 10 to 15 posts in your own voice.' },
    mentorship: { key: 'pbc-mentorship', name: pPro.title, href: `/courses/${pPro.slug}`, price: `${pPro.price}, 6 weeks`, why: 'The same six-week live cohort, plus two private 30-minute calls with Tarun for feedback on your positioning and content.' },
    rmdm: { key: 'rmdm', name: rmdm.name, href: '/courses/digital-marketing', price: `${rmdm.pricing.price}, 90 days, 0% EMI`, why: `A 90-day live weekend programme with ${rmdm.mentors.length} industry mentors, portfolio projects and job and internship support. You apply first.` },
  }
  const reviews = pbcPage.reviews.slice(0, 2)

  const structuredData = [
    breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Courses', path }]),
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      itemListElement: courses.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: absoluteUrl(c.href), name: c.name })),
    },
  ]

  return (
    <>
      {structuredData.map((d, i) => <JsonLd key={i} data={d} />)}
      <TrackView event="course_viewed" props={{ course: 'catalog' }} />
      <TrackView event="plan_compared" props={{ source: 'table' }} watch="compare" />

      <section id="course-hero" aria-labelledby="hero-title" className="relative overflow-hidden border-b border-line-soft pt-[4.5rem]">
        <div aria-hidden="true" className="course-glow pointer-events-none absolute inset-0" />
        <div className="container-x relative grid gap-8 pb-12 pt-10 lg:grid-cols-12 lg:items-end lg:pb-14 lg:pt-14">
          <div className="lg:col-span-8">
            <nav aria-label="Breadcrumb" className="enter t-meta mb-6"><ol className="flex flex-wrap items-center gap-2"><li><Link href="/" className="inline-flex min-h-11 items-center hover:text-fg">Home</Link></li><li aria-hidden="true">/</li><li aria-current="page" className="text-fg-2">Courses</li></ol></nav>
            {firstStart ? <EnrollingBadge until={firstStart} text="Now enrolling for January 2027" className="enter mb-4 text-[0.9rem]" /> : <Eyebrow className="enter mb-4">Live courses</Eyebrow>}
            <h1 id="hero-title" className="t-h1 enter max-w-[18ch]" style={delay(0.06)}>Three live courses. <span className="text-brand-text">{sameStart && firstStart ? `All start ${formatIstDate(firstStart)}.` : 'Pick yours.'}</span></h1>
            <p className="t-lead enter mt-5 max-w-2xl" style={delay(0.14)}>Taught live by Tarun Makhija, in small cohorts of {pbc.seats}. Build the brand people remember you by, with or without 1:1 time with Tarun, or the marketing career you want. Compare all three below.</p>
          </div>
          {firstStart ? (
            <div className="enter lg:col-span-4 lg:justify-self-end" style={delay(0.2)}>
              <Countdown deadline={firstStart} label="Classes begin" suffix="until day one" closed="These cohorts have begun. Ask the team about the next ones." />
            </div>
          ) : null}
        </div>
      </section>

      <section aria-label="The three courses" className="section-y-sm">
        <ul className="container-x grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((c, i) => (
            <li key={c.key} className="enter course-lift flex flex-col overflow-hidden rounded-[0.4rem] border border-line bg-canvas-2" style={delay(0.1 + i * 0.08)}>
              <Link href={c.href} className="group relative block aspect-[16/9] overflow-hidden" tabIndex={-1} aria-hidden="true">
                <Image src={c.image} alt="" fill sizes="(min-width: 1024px) 40rem, 100vw" className={`object-cover ${c.imagePos} transition-transform duration-700 group-hover:scale-[1.03]`} />
                <span className="absolute left-4 top-4 rounded-full bg-canvas/85 px-3 py-1 text-[0.8rem] font-semibold backdrop-blur-sm">{c.kicker}</span>
                {c.badge ? <span className="absolute right-4 top-4 rounded-full bg-[#ffb020] px-3 py-1 text-[0.75rem] font-bold uppercase tracking-wide text-ink">{c.badge}</span> : null}
              </Link>
              <div className="flex flex-1 flex-col p-6 sm:p-8">
                <h2 className="font-primary text-[1.6rem] font-semibold leading-tight"><Link href={c.href} className="hover:text-brand-text">{c.name}</Link></h2>
                <p className="mt-2 text-[1.05rem] text-fg-2">{c.line}</p>
                <dl className="mt-6 grid grid-cols-2 gap-x-6 border-t border-line">
                  {c.facts.map(([k, v]) => (
                    <div key={k} className="border-b border-line py-3"><dt className="t-meta">{k}</dt><dd className="mt-0.5 font-medium">{v}</dd></div>
                  ))}
                </dl>
                <ul className="mt-5 grid gap-2 text-[0.95rem]">
                  {c.outcomes.map((o) => <li key={o} className="flex gap-2"><span aria-hidden="true" className="mt-[0.55rem] size-1.5 shrink-0 rounded-full bg-brand-bright" />{o}</li>)}
                </ul>
                <div className="mt-auto pt-8">
                  <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    {c.was ? <span className="nums text-[1.15rem] text-fg-2 line-through decoration-[#ff5a5a] decoration-2">{c.was}</span> : null}
                    <span className="nums font-primary text-[2.2rem] font-semibold leading-none">{c.price}</span>
                    {c.was ? <span className="rounded-full bg-[#3ddc84]/15 px-2.5 py-0.5 text-[0.8rem] font-semibold text-[#3ddc84]">Save {inr(rupeesOf(c.was) - rupeesOf(c.price))}</span> : null}
                  </p>
                  <p className="mt-1 text-[0.9rem] text-fg-2">{c.priceNote}</p>
                  <div className="mt-5 grid gap-3">
                    <Button to={c.cta.to} size="lg" arrow track={`courses-${c.key}-enrol`}>{c.cta.label}</Button>
                    <Button to={c.href} variant="secondary" size="lg" track={`courses-${c.key}-details`}>See the full course</Button>
                  </div>
                  <p className="mt-3 text-[0.85rem] text-fg-2">{c.enrolNote}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="finder-title" className="on-paper section-y">
        <div className="container-x">
          <SectionHeader id="finder-title" eyebrow="Not sure which?" title="Which one is for you?" lead="Two questions, then the course that fits. Every course and fee is also in the table below." />
          <div className="mt-10"><CourseFinder courses={finder} /></div>
        </div>
      </section>

      <section id="compare" aria-labelledby="compare-title" className="on-paper section-y border-t border-paper-line">
        <div className="container-x">
          <SectionHeader id="compare-title" eyebrow="Compare" title="All three, side by side." />
          <div className="mt-10 overflow-x-auto">
            <table className="w-full min-w-[52rem] border-collapse text-left">
              <caption className="sr-only">The three courses compared</caption>
              <thead>
                <tr className="border-b-2 border-ink">
                  <th scope="col" className="w-[16%] py-3 pr-4 t-meta">&nbsp;</th>
                  {courses.map((c) => <th key={c.key} scope="col" className="py-3 pr-4 align-bottom font-primary text-[1.05rem] font-semibold"><Link href={c.href} className="underline decoration-brand underline-offset-4">{c.name}</Link></th>)}
                </tr>
              </thead>
              <tbody>
                {compare.map(([k, a, b, d]) => (
                  <tr key={k} className="border-b border-paper-line">
                    <th scope="row" className="py-3 pr-4 align-top text-[0.95rem] font-semibold">{k}</th>
                    {[a, b, d].map((v, i) => <td key={i} className="py-3 pr-4 align-top">{v}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-8 grid gap-3 sm:flex sm:flex-wrap">
            {courses.map((c) => (
              <Link key={c.key} href={c.href} className="inline-flex min-h-11 items-center gap-2 font-semibold underline decoration-brand underline-offset-4">{c.name}<ArrowRight aria-hidden="true" className="size-4" /></Link>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="teacher-title" className="section-y border-b border-line-soft">
        <div className="container-x grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Eyebrow>Who teaches</Eyebrow>
            <h2 id="teacher-title" className="t-h2 mt-4">Every course is led by Tarun Makhija.</h2>
            <p className="t-lead mt-4">{rmdm.instructor.line}</p>
            <dl className="mt-8 grid grid-cols-3 gap-6">
              {proofStats.slice(0, 3).map((st) => (
                <div key={st.label} className="flex flex-col-reverse gap-2 border-l-2 border-brand-bright pl-4">
                  <dt className="text-[0.92rem] text-fg-2">{st.label}</dt>
                  <dd className="nums font-primary text-[1.6rem] font-semibold leading-none sm:text-[1.9rem]">{st.value.toLocaleString('en-IN')}{st.suffix}</dd>
                </div>
              ))}
            </dl>
            <ul className="mt-8 flex flex-wrap gap-3">
              {rmdmImages.awards.map((a) => (
                <li key={a.src} className="flex items-center gap-3 rounded-[0.4rem] border border-line bg-canvas-2 py-2 pl-2 pr-4">
                  <span className="flex h-10 w-14 shrink-0 items-center justify-center rounded-[0.3rem] bg-black p-1"><Image src={a.src} alt="" width={a.w} height={a.h} sizes="56px" className="max-h-full w-auto max-w-full object-contain" /></span>
                  <span className="text-[0.85rem] font-semibold leading-snug">{a.title}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            <p className="text-[0.95rem] text-fg-2">From Tarun’s Topmate page: <span className="nums font-semibold text-fg">{pbcPage.topmate.ratings} ratings and {pbcPage.topmate.bookings} bookings</span> {pbcPage.topmate.note}. Two of those reviews:</p>
            <ul className="mt-6 grid gap-4">
              {reviews.map((rv) => (
                <li key={rv.name} className="rounded-[0.4rem] border border-line bg-canvas-2 p-6">
                  <blockquote className="text-[1rem] leading-relaxed"><p>“{rv.quote}”</p></blockquote>
                  <p className="mt-4 text-[0.9rem]"><span className="font-semibold">{rv.name}</span><span className="text-fg-2"> · {rv.about} · {rv.date}</span></p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <EnquiryCta
        title="Still deciding?"
        body="Tell the team what you want to get out of a course, and they will point you to the right one."
        primary={{ label: 'Book a free call', to: '/contact?interest=career' }}
      />
    </>
  )
}
