import type { Metadata } from 'next'
import type { CSSProperties } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { Check, X } from 'lucide-react'
import { EnquiryCta } from '../../../components/blocks/EnquiryCta'
import { Countdown, EnrollingBadge } from '../../../components/course/Countdown'
import { CourseCheckout } from '../../../components/course/CourseCheckout'
import { CurriculumAccordion } from '../../../components/course/CurriculumAccordion'
import { ExperimentCookie } from '../../../components/course/ExperimentCookie'
import { StickyEnrol } from '../../../components/course/StickyEnrol'
import { TrackView } from '../../../components/course/TrackView'
import { FaqList } from '../../../components/blocks/FaqList'
import { formatIstDate, parseIst } from '../../../components/course/cohort'
import { JsonLd } from '../../../components/seo/JsonLd'
import { Button } from '../../../components/ui/Button'
import { Eyebrow } from '../../../components/ui/Eyebrow'
import { SectionHeader } from '../../../components/ui/SectionHeader'
import { proofStats } from '../../../data/company'
import { pbc, pbcPage, pbcPlans, rmdmImages, type PbcPlanId } from '../../../data/courses'
import { experimentCookie, pickVariant } from '../../../lib/experiments'
import { razorpayConfigured } from '../../../lib/razorpay'
import { absoluteUrl, breadcrumbJsonLd, pageMetadata } from '../../../lib/seo'
import { checkoutLink, lookupCoupon, planOf } from './coupon'

type Search = Promise<Record<string, string | string[] | undefined>>

// Shared by the two Personal Branding courses: /courses/personal-branding (live cohort, Topmate 2455410) and
// /courses/personal-branding-mentorship (live cohort + two 1:1 calls, Topmate 2455488). Same curriculum and dates.
export function pbcMetadata(planId: PbcPlanId): Metadata {
  const plan = planOf(planId)
  return pageMetadata({
    title: plan.id === 'premium' ? `${plan.title}: 6 weeks live + two 1:1 calls with Tarun` : `${plan.title}: 6-week live cohort`,
    description: `${pbc.hero} ${pbc.liveSessions} live sessions with Tarun Makhija${plan.id === 'premium' ? ', plus two private 30-minute 1:1 calls' : ''}. ${pbc.seats} seats. Starts ${pbc.introSession}. ${plan.price}.`,
    path: `/courses/${plan.slug}`,
    image: `/images/banners/${plan.slug}-link.jpg`,
  })
}

const delay = (s: number) => ({ '--enter-delay': `${s}s` }) as CSSProperties

export async function PbcCoursePage({ planId, searchParams }: { planId: PbcPlanId; searchParams: Search }) {
  const sp = await searchParams
  const plan = planOf(planId)
  const other = pbcPlans.find((p) => p.id !== plan.id)
  const path = `/courses/${plan.slug}`
  // ?coupon=WEBINAR20 (or Topmate's own ?coupon_code=) arrives with the code already applied.
  const raw = [sp.coupon, sp.coupon_code].find((v) => typeof v === 'string') as string | undefined
  const coupon = raw ? lookupCoupon(raw, plan.id) : null
  const initial = coupon?.ok ? { code: coupon.code, plan: coupon.plan, off: coupon.off, total: coupon.total, label: coupon.label, href: checkoutLink(coupon.plan, coupon.code) } : null
  // A code that is not one of the course's public codes may be a personal code from the admin panel. Those can be
  // tied to an email, so the code is filled in and checked when the visitor clicks Apply, after typing their email.
  const adminCode = coupon && !coupon.ok && !coupon.message.includes(' works on ') ? coupon.code : ''
  const initialError = coupon && !coupon.ok && !adminCode ? coupon.message : ''
  const plans = [{ id: plan.id, name: plan.name, price: plan.price, was: plan.was, badge: plan.badge, summary: plan.summary, topmate: plan.checkoutUrl }]
  const call = `/contact?interest=branding&course=${plan.slug}`

  const start = parseIst(pbc.startDate, false)
  const clock = start ? { at: start, label: 'Classes begin', suffix: 'until day one', closed: 'This cohort has begun. Ask the team about the next one.' } : null
  const startLabel = start ? formatIstDate(start) : ''
  const proof = proofStats.slice(0, 3)
  const trained = proofStats[0]
  const premium = plan.id === 'premium'
  // The 1:1 review leads on the mentorship page, where 1:1 time is what the extra money buys.
  const reviews = premium ? [...pbcPage.reviews].sort((a, b) => Number(b.about.startsWith('1:1')) - Number(a.about.startsWith('1:1'))) : pbcPage.reviews
  const exp = pickVariant('pbc_proof_first', (await cookies()).get(experimentCookie('pbc_proof_first'))?.value)
  const save = (was: string, now: string) => `₹${(Number(was.replace(/[^0-9]/g, '')) - Number(now.replace(/[^0-9]/g, ''))).toLocaleString('en-IN')}`

  const structuredData = [
    breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Courses', path: '/courses' }, { name: plan.title, path }]),
    {
      '@context': 'https://schema.org',
      '@type': 'Course',
      name: plan.title,
      description: `${pbc.hero} ${pbc.opening}`,
      url: absoluteUrl(path),
      provider: { '@type': 'Organization', name: 'TarunSpeaks', sameAs: absoluteUrl('/') },
      offers: { '@type': 'Offer', price: String(Number(plan.price.replace(/[^0-9]/g, ''))), priceCurrency: 'INR', url: absoluteUrl(path) },
    },
  ]

  const proofSection = (
    <section key="proof" id="proof" aria-labelledby="proof-title" className="border-y border-line-soft bg-canvas-2 section-y">
      <div className="container-x">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <Eyebrow>Your instructor</Eyebrow>
            <h2 id="proof-title" className="t-h2 mt-4">Tarun Makhija</h2>
            <p className="t-lead mt-4">Founder of TarunSpeaks, and the one leading this programme. 100% live and instructor-led.</p>
          </div>
          <div className="lg:col-span-7">
            <dl className="grid grid-cols-3 gap-6">
              {proof.map((s) => (
                <div key={s.label} className="flex flex-col-reverse gap-2 border-l-2 border-brand-bright pl-4">
                  <dt className="text-[0.95rem] text-fg-2">{s.label}</dt>
                  <dd className="nums font-primary text-[1.7rem] font-semibold leading-none sm:text-[2rem]">{s.value.toLocaleString('en-IN')}{s.suffix}</dd>
                </div>
              ))}
            </dl>
            <ul className="mt-8 grid gap-3 sm:grid-cols-3">
              {rmdmImages.awards.map((a) => (
                <li key={a.src} className="flex items-center gap-3 rounded-[0.4rem] border border-line bg-canvas p-3">
                  <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-[0.3rem] bg-black p-1.5"><Image src={a.src} alt="" width={a.w} height={a.h} sizes="64px" className="max-h-full w-auto max-w-full object-contain" /></span>
                  <span className="text-[0.85rem] leading-snug"><span className="block font-semibold">{a.title}</span><span className="text-fg-2">{a.by}</span></span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-16 border-t border-line pt-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h3 className="font-primary text-[1.5rem] font-semibold">What people say about Tarun’s sessions</h3>
              <p className="mt-2 max-w-2xl text-[0.95rem] text-fg-2">Reviews of Tarun’s masterclasses and 1:1 calls, quoted from his Topmate page. This course starts in January 2027, so it has no reviews of its own yet.</p>
            </div>
            <p className="text-[0.95rem]"><span className="nums font-semibold">{pbcPage.topmate.ratings} ratings · {pbcPage.topmate.bookings} bookings</span> <span className="text-fg-2">{pbcPage.topmate.note}</span></p>
          </div>
          <ul className="mt-8 grid gap-4 md:grid-cols-2">
            {reviews.map((rv, i) => (
              <li key={rv.name} data-reveal="tile" style={{ '--i': i } as CSSProperties} className="course-tile flex flex-col rounded-[0.4rem] border border-line bg-canvas p-6">
                <blockquote className="flex-1 text-[1rem] leading-relaxed"><p>“{rv.quote}”</p></blockquote>
                <p className="mt-4 text-[0.9rem]"><span className="font-semibold">{rv.name}</span><span className="text-fg-2"> · {rv.about} · {rv.date}</span></p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )

  const curriculumSection = (
    <section key="curriculum" id="curriculum" aria-labelledby="curriculum-title" className="section-y scroll-mt-20">
      <div className="container-x grid gap-10 lg:grid-cols-12">
        <div className="lg:sticky lg:top-[calc(7rem+var(--status-h,0px))] lg:col-span-4 lg:self-start">
          <SectionHeader id="curriculum-title" eyebrow="Curriculum, week by week" title="Six weeks. Two live sessions a week." lead={`${pbc.liveSessions} sessions on ${pbc.schedule}, ${pbc.sessionMinutes} minutes each. Open any week to see its sessions.`} />
          <dl className="mt-8 grid grid-cols-3 gap-4 border-t border-line pt-6">
            {[[`${pbc.weeks}`, 'weeks'], [`${pbc.liveSessions}`, 'live sessions'], [`${pbc.liveHours}`, 'live hours']].map(([k, v]) => (
              <div key={v}><dt className="sr-only">{v}</dt><dd><span className="nums block font-primary text-[1.7rem] font-semibold leading-none">{k}</span><span className="text-[0.9rem] text-fg-2">{v}</span></dd></div>
            ))}
          </dl>
          <p className="mt-4 text-[0.9rem] text-fg-2">No recordings. Every session is live, so you build while you learn.</p>
        </div>
        <div className="lg:col-span-7 lg:col-start-6">
          <CurriculumAccordion weeks={pbc.curriculum} intro={pbc.introSession} minutes={pbc.sessionMinutes} />
        </div>
      </div>
    </section>
  )

  return (
    <>
      {structuredData.map((d, i) => <JsonLd key={i} data={d} />)}
      <TrackView event="course_viewed" props={{ course: plan.id === 'premium' ? 'pbc-mentorship' : 'pbc', price: Number(plan.price.replace(/[^0-9]/g, '')), coupon: initial ? 'yes' : 'no' }} />
      {exp.fresh ? <ExperimentCookie name="pbc_proof_first" value={exp.variant} /> : null}

      <section id="course-hero" aria-labelledby="hero-title" className="border-b border-line-soft pt-[4.5rem]">
        <div className="container-x grid gap-10 pt-10 lg:grid-cols-12 lg:gap-8 lg:pt-14">
          <div className="pb-12 lg:col-span-7 lg:pb-16">
            <nav aria-label="Breadcrumb" className="enter t-meta mb-6"><ol className="flex flex-wrap items-center gap-2"><li><Link href="/" className="inline-flex min-h-11 items-center hover:text-fg">Home</Link></li><li aria-hidden="true">/</li><li><Link href="/courses" className="inline-flex min-h-11 items-center hover:text-fg">Courses</Link></li><li aria-hidden="true">/</li><li aria-current="page" className="text-fg-2">{premium ? 'Personal branding + mentorship' : 'Personal branding'}</li></ol></nav>
            <Eyebrow className="enter mb-5">{plan.title}</Eyebrow>
            <h1 id="hero-title" className="t-h1 enter max-w-[16ch]" style={delay(0.06)}>Become the name people think of <span className="text-brand-text">when opportunity knocks.</span></h1>
            <p className="t-lead enter mt-6 max-w-xl" style={delay(0.14)}>
              {pbc.opening} A {pbc.weeks}-week live cohort with Tarun Makhija{premium ? ', plus two private 1:1 calls with him' : ''}: you leave with a clear position, an optimised profile and 10 to 15 published posts.
            </p>
            <div className="enter mt-8 flex flex-wrap items-center gap-x-5 gap-y-3" style={delay(0.2)}>
              <Button to="#checkout" size="lg" arrow track={`${premium ? 'pbcm' : 'pbc'}-hero-enrol`}>Book your seat for {initial ? `₹${initial.total.toLocaleString('en-IN')}` : plan.price}</Button>
              <Button to="#curriculum" variant="secondary" size="lg" track={`${premium ? 'pbcm' : 'pbc'}-hero-curriculum`}>See the six weeks</Button>
            </div>
            <p className="enter mt-3 text-[0.92rem] text-fg-2" style={delay(0.24)}>
              {plan.was ? <><span className="nums line-through decoration-[#ff5a5a]">{plan.was}</span> list price, you save {save(plan.was, plan.price)}. </> : null}Lifetime access. {pbc.seats} seats.
            </p>
            <div className="enter mt-10 grid gap-6 border-t border-line pt-6 sm:grid-cols-2" style={delay(0.28)}>
              <div>
                {start ? <EnrollingBadge until={start} text="Now enrolling" className="mb-2 text-[0.85rem]" /> : null}
                <p className="font-primary text-[1.05rem] font-semibold">Starts {startLabel || pbc.introSession}</p>
                {clock ? <div className="mt-3"><Countdown deadline={clock.at} label={clock.label} suffix={clock.suffix} closed={clock.closed} /></div> : null}
              </div>
              <dl className="grid grid-cols-2 gap-4">
                {(premium ? [[`${pbc.liveSessions}`, 'live sessions'], [`${pbc.liveHours}`, 'live hours'], ['2', 'private 1:1 calls with Tarun'], [`${pbc.seats}`, 'seats only']] : [[`${pbc.weeks}`, 'weeks'], [`${pbc.liveSessions}`, 'live sessions'], [`${pbc.liveHours}`, 'live hours'], [`${pbc.seats}`, 'seats only']]).map(([k, v]) => (
                  <div key={v}><dt className="sr-only">{v}</dt><dd><span className="nums block font-primary text-[1.8rem] font-semibold leading-none">{k}</span><span className="text-[0.9rem] text-fg-2">{v}</span></dd></div>
                ))}
              </dl>
            </div>
          </div>
          <div className="enter relative -mx-[var(--gutter)] aspect-[4/5] overflow-hidden sm:mx-0 lg:col-span-5 lg:aspect-auto lg:min-h-[38rem]" style={delay(0.18)}>
            <Image src="/images/rmdm/tarun/portrait-white-shirt.webp" alt="Tarun Makhija" fill priority sizes="(min-width: 1024px) 34rem, 100vw" className="object-cover object-top" />
            <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-canvas/90 to-transparent px-5 pb-4 pt-16 text-[0.9rem] text-fg-2">Led by Tarun Makhija. {trained.value.toLocaleString('en-IN')}{trained.suffix} {trained.label.toLowerCase()}.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="who-title" className="on-paper section-y">
        <div className="container-x grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <SectionHeader id="who-title" eyebrow="Is it for you?" title="For anyone whose next opportunity depends on being known." lead={premium ? `${pbc.audienceLine} Especially suited for those who want more than just learning frameworks and would value personalised guidance while building their brand.` : pbc.audienceLine} />
            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              <div>
                <h3 className="font-semibold">This is for you if</h3>
                <ul className="mt-3 grid gap-3 text-[0.98rem]">{pbcPage.fitFor.map((f) => <li key={f} className="flex gap-2.5"><Check aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[#1b7f45]" />{f}</li>)}</ul>
              </div>
              <div>
                <h3 className="font-semibold">It is not for you if</h3>
                <ul className="mt-3 grid gap-3 text-[0.98rem]">{pbcPage.notFor.map((f) => <li key={f} className="flex gap-2.5"><X aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[#c62828]" />{f}</li>)}</ul>
              </div>
            </div>
          </div>
          <div className="lg:col-span-5 lg:col-start-8">
            <h3 className="font-primary text-[1.2rem] font-semibold">What you leave with</h3>
            <ol className="mt-4 border-t border-paper-line">
              {(premium ? [...pbc.outcomes, 'Two personalised 1:1 mentorship consultations with Tarun'] : pbc.outcomes).map((o, i) => (
                <li key={o} data-reveal="stage" className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 border-b border-paper-line py-4">
                  <span className="nums font-primary text-[1.3rem] italic text-brand">{String(i + 1).padStart(2, '0')}</span>
                  <p className="text-[1.05rem]">{o}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section aria-labelledby="work-title" className="section-y-sm border-b border-line-soft">
        <div className="container-x">
          <SectionHeader id="work-title" eyebrow="What you will work on" title="Five things, built live over six weeks." />
          <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {pbc.workOn.map((w, i) => (
              <li key={w.title} data-reveal="tile" style={{ '--i': i } as CSSProperties} className="course-tile course-lift rounded-[0.4rem] border border-line bg-canvas-2 p-5">
                <span className="nums font-primary text-[1.3rem] italic text-brand-text">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="mt-2 font-semibold">{w.title}</h3>
                <p className="mt-2 text-[0.92rem] text-fg-2">{w.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {exp.variant === 'proof_first' ? [proofSection, curriculumSection] : [curriculumSection, proofSection]}

      <section id="enrol" aria-labelledby="enrol-title" className="relative overflow-hidden section-y scroll-mt-20">
        <div aria-hidden="true" className="course-glow pointer-events-none absolute inset-0" />
        <div className="container-x relative grid gap-10 lg:grid-cols-12 lg:items-start lg:gap-12">
          <div className="lg:col-span-6">
            {start ? <EnrollingBadge until={start} text="Now enrolling" className="text-[0.9rem]" /> : null}
            <h2 id="enrol-title" className="t-h2 mt-3 max-w-[18ch]">{pbc.seats} seats. Day one is {startLabel || pbc.introSession}.</h2>
            <p className="t-lead mt-4 max-w-xl">Sessions are live and the cohort is small, so seats are limited to {pbc.seats}.</p>
            {clock ? <div className="mt-8 hidden sm:block"><Countdown deadline={clock.at} label={clock.label} suffix={clock.suffix} closed={clock.closed} size="lg" /></div> : null}
            <div className="mt-10 grid gap-8 sm:grid-cols-2">
              <div>
                <h3 className="font-semibold">{premium ? 'The full live cohort' : 'What is included'}</h3>
                <ul className="mt-3 grid gap-2 text-[0.95rem]">{pbc.includes.map((i) => <li key={i} className="flex gap-2"><Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-text" />{i}</li>)}</ul>
              </div>
              {plan.extras.length ? (
                <div>
                  <h3 className="font-semibold">Plus, only in this course</h3>
                  <ul className="mt-3 grid gap-2 text-[0.95rem]">{plan.extras.map((i) => <li key={i} className="flex gap-2"><span aria-hidden="true" className="text-[#ffb020]">★</span>{i}</li>)}</ul>
                </div>
              ) : other ? (
                <div className="rounded-[0.4rem] border border-line bg-canvas-2 p-5">
                  <h3 className="font-semibold">Want 1:1 time with Tarun?</h3>
                  <p className="mt-2 text-[0.95rem] text-fg-2">{other.title} is the same cohort plus two private 30-minute calls with Tarun, for {other.price}{other.was ? ` (list ${other.was})` : ''}.</p>
                  <Link href={`/courses/${other.slug}#checkout`} className="mt-2 inline-flex min-h-11 items-center font-semibold underline decoration-brand-bright underline-offset-4">See that course</Link>
                </div>
              ) : null}
            </div>
            {premium && other ? <p className="mt-8 text-[0.95rem] text-fg-2">Only want the live cohort? <Link href={`/courses/${other.slug}`} className="font-semibold text-fg underline decoration-brand-bright underline-offset-4">{other.title}</Link> is {other.price}.</p> : null}
          </div>
          <aside id="checkout" aria-label="Checkout" className="on-paper scroll-mt-24 overflow-hidden rounded-[0.4rem] border border-paper-line bg-paper shadow-[0_24px_60px_-34px_rgb(0_0_0/0.5)] lg:sticky lg:top-[calc(6rem+var(--status-h,0px))] lg:col-span-5 lg:col-start-8">
            <p className="flex flex-wrap justify-between gap-2 bg-ink px-6 py-2.5 text-[0.85rem] font-semibold text-paper sm:px-8"><span>Starts {pbc.introSession}</span><span>{pbc.seats} seats</span></p>
            <CourseCheckout course={pbc.slug} courseName={plan.title} plans={plans} onsite={razorpayConfigured()} initialPlan={plan.id} initial={initial} initialError={initialError} initialCode={adminCode} askHref={call} />
          </aside>
        </div>
      </section>

      <section aria-labelledby="faq-title" className="section-y border-t border-line-soft">
        <div className="container-x grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <SectionHeader id="faq-title" eyebrow="Questions" title="Before you book." lead="The answers people ask for most. Anything else, the team will answer before you pay." />
            <p className="mt-6 text-[0.95rem]"><a href="/refund-policy" className="inline-flex min-h-11 items-center font-semibold underline decoration-brand-bright underline-offset-4">Read the refund policy</a></p>
          </div>
          <div className="lg:col-span-7 lg:col-start-6"><FaqList items={pbcPage.faq} /></div>
        </div>
      </section>

      <EnquiryCta
        title="Not sure it is the right fit?"
        body="Ask the team anything about the course, the schedule or the format before you book."
        primary={{ label: 'Ask the team', to: call }}
      />

      <StickyEnrol
        price={initial ? `₹${initial.total.toLocaleString('en-IN')}` : plan.price}
        was={plan.was}
        apply="#checkout"
        applyLabel="Book your seat"
        call={call}
        callLabel="Ask a question"
        batch=""
        seatsLeft={null}
        clock={clock}
        note={`${pbc.seats} seats · starts ${pbc.introSession}`}
        blockers={['enrol', 'site-footer']}
        trackPrefix={premium ? 'pbcm' : 'pbc'}
      />
    </>
  )
}
