import type { Metadata } from 'next'
import type { CSSProperties, ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { EnquiryCta } from '../../../components/blocks/EnquiryCta'
import { FaqList } from '../../../components/blocks/FaqList'
import { Countdown, EnrollingBadge } from '../../../components/course/Countdown'
import { cohortClock, cohortFacts, courseMoney, formatIstDate } from '../../../components/course/cohort'
import { FillBar, SeatDots } from '../../../components/course/Meters'
import { StickyEnrol } from '../../../components/course/StickyEnrol'
import { TrackView } from '../../../components/course/TrackView'
import { JsonLd } from '../../../components/seo/JsonLd'
import { Button } from '../../../components/ui/Button'
import { Eyebrow } from '../../../components/ui/Eyebrow'
import { SectionHeader } from '../../../components/ui/SectionHeader'
import { proofStats } from '../../../data/company'
import { rmdm, rmdmCohort, rmdmImages } from '../../../data/courses'
import { pageLayout } from '../../../data/layouts'
import { absoluteUrl, breadcrumbJsonLd, pageMetadata } from '../../../lib/seo'

// /courses lists both live courses; this is the digital marketing course. /courses/rmdm redirects here.
const path = '/courses/digital-marketing'
const apply = '/contact?interest=career&course=rmdm&request=enquiry'
const call = '/contact?interest=career&course=rmdm'

export const metadata: Metadata = {
  ...pageMetadata({
    title: 'Roadmap to Digital Marketing 2.0: 90-day live course',
    description: 'A live, practical, AI-powered digital marketing course with Tarun Makhija and 12 industry mentors. 100 hours over 90 days, weekends only, batches of 30. Curriculum, mentors, pricing, scholarships and how to apply.',
    path,
    image: '/images/banners/digital-marketing-link.jpg',
  }),
}

const structuredData = [
  breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Courses', path: '/courses' }, { name: rmdm.name, path }]),
  {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: rmdm.name,
    description: rmdm.summary,
    url: absoluteUrl(path),
    provider: { '@type': 'Organization', name: 'TarunSpeaks', sameAs: absoluteUrl('/') },
    offers: { '@type': 'Offer', price: '97000', priceCurrency: 'INR', url: absoluteUrl(path) },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: rmdm.faq.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  },
]

const delay = (s: number) => ({ '--enter-delay': `${s}s` }) as CSSProperties

// How joining works, from the course FAQ ("What does the application process involve?") and the syllabus p.22.
const joinSteps = [
  { title: 'Apply', text: 'A short form about your background and what you want from the course.' },
  { title: 'Talk to the team', text: 'A 15 to 20 minute call to check the course is right for you right now.' },
  { title: 'Take the scholarship test', text: 'Score 85% or more and up to ₹17,000 comes off the fee.' },
  { title: 'Confirm your seat', text: 'Pay in full or on a 0% EMI plan, and you are in the batch.' },
]

export default function Page() {
  const p = rmdm.pricing
  const c = cohortFacts(rmdmCohort)
  const proof = proofStats.slice(0, 3)
  const half = Math.ceil(rmdm.mentors.length / 2)
  const mentorRows = [rmdm.mentors.slice(0, half), rmdm.mentors.slice(half)]
  const logoTools = rmdm.tools.filter((t) => rmdmImages.toolLogos[t])
  const statusLine = [c.batch, c.start ? `starts ${formatIstDate(c.start)}` : ''].filter(Boolean).join(', ')
  const statusTitle = statusLine ? statusLine[0].toUpperCase() + statusLine.slice(1) : ''
  const { inr, saving, monthly } = courseMoney(p.price, p.was)
  const clock = cohortClock(c)

  const sections: Record<string, ReactNode> = {
    hero: (
      <section key="hero" id="course-hero" aria-labelledby="hero-title" className="border-b border-line-soft pt-[4.5rem]">
        <div className="container-x grid gap-10 pt-10 lg:grid-cols-12 lg:gap-8 lg:pt-14">
          <div className="pb-12 lg:col-span-7 lg:pb-16">
            <nav aria-label="Breadcrumb" className="enter t-meta mb-6"><ol className="flex flex-wrap items-center gap-2"><li><Link href="/" className="inline-flex min-h-11 items-center hover:text-fg">Home</Link></li><li aria-hidden="true">/</li><li><Link href="/courses" className="inline-flex min-h-11 items-center hover:text-fg">Courses</Link></li><li aria-hidden="true">/</li><li aria-current="page" className="text-fg-2">Digital marketing</li></ol></nav>
            <Eyebrow className="enter mb-5">Roadmap to Digital Marketing 2.0 · Powered by AI</Eyebrow>
            <h1 id="hero-title" className="t-h1 enter max-w-[15ch]" style={delay(0.06)}>Become digital savvy <span className="text-brand-text">in 90 days.</span></h1>
            <p className="t-lead enter mt-6 max-w-xl" style={delay(0.14)}>
              A live, practical digital marketing course with Tarun Makhija and {rmdm.mentors.length} industry mentors. {rmdm.hours.total} hours, weekends only, and every batch is capped at {c.seatsTotal} people so everyone gets 1:1 guidance.
            </p>
            <div className="enter mt-8 flex flex-wrap items-center gap-x-5 gap-y-3" style={delay(0.2)}>
              <Button to={apply} size="lg" arrow track="course-hero-apply">{c.batch ? `Apply for ${c.batch}` : 'Apply for the next batch'}</Button>
              <Button to={call} variant="secondary" size="lg" track="course-hero-call">Book a free 1:1 call</Button>
            </div>

            {/* Batch status: only what the team has entered in the admin panel is shown. */}
            <div className="enter mt-10 grid gap-6 border-t border-line pt-6 sm:grid-cols-2" style={delay(0.28)}>
              <div>
                {c.start ? <EnrollingBadge until={c.start} text="Now enrolling" className="mb-2 text-[0.85rem]" /> : null}
                <p className="font-primary text-[1.05rem] font-semibold">{statusTitle || `Batches of ${c.seatsTotal}, live on weekends`}</p>
                {clock ? <div className="mt-3"><Countdown deadline={clock.at} label={clock.label} suffix={clock.suffix} closed={clock.closed} /></div> : <p className="mt-2 text-[0.95rem] text-fg-2">{rmdm.batchesCompleted} batches completed. Ask the team for the next start date.</p>}
              </div>
              <div>{c.seatsLeft !== null ? <SeatDots total={c.seatsTotal} left={c.seatsLeft} /> : <p className="text-[0.95rem] text-fg-2"><span className="block font-primary text-[1.05rem] font-semibold text-fg">{c.scholarshipsTotal} merit scholarships</span>Up to ₹17,000 off, on your test score.</p>}</div>
            </div>
          </div>
          <div className="enter relative -mx-[var(--gutter)] aspect-[4/5] overflow-hidden sm:mx-0 lg:col-span-5 lg:aspect-auto lg:min-h-[38rem]" style={delay(0.18)}>
            <Image src="/images/rmdm/tarun/classroom-teaching.webp" alt="Tarun Makhija teaching a live session to a room of learners" fill priority sizes="(min-width: 1024px) 34rem, 100vw" className="object-cover object-[50%_35%]" />
            <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-canvas/90 to-transparent px-5 pb-4 pt-16 text-[0.9rem] text-fg-2">Live sessions every Saturday and Sunday, with 1:1 guidance on your own work.</p>
          </div>
        </div>
      </section>
    ),

    proof: (
      <section key="proof" aria-labelledby="proof-title" className="border-b border-line-soft bg-canvas-2 section-y-sm">
        <h2 id="proof-title" className="sr-only">Proof</h2>
        <div className="container-x">
          <dl className="grid grid-cols-2 gap-x-8 gap-y-8 border-b border-line pb-10 sm:grid-cols-4">
            {[...proof.map((s) => ({ k: `${s.value.toLocaleString('en-IN')}${s.suffix}`, v: s.label })), { k: String(rmdm.batchesCompleted), v: 'Batches of this course completed' }].map((x) => (
              <div key={x.v} className="flex flex-col-reverse gap-2 border-l-2 border-brand-bright pl-4">
                <dt className="text-[0.95rem] text-fg-2">{x.v}</dt>
                <dd className="nums font-primary text-[2.4rem] font-semibold leading-none">{x.k}</dd>
              </div>
            ))}
          </dl>
          <p className="t-meta mt-8">Tarun has been recognised by</p>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            {rmdmImages.awards.map((a) => (
              <li key={a.src} className="course-lift flex items-center gap-4 rounded-[0.4rem] border border-line bg-canvas p-3 pr-5">
                <span className="flex h-[4.5rem] w-[7.5rem] shrink-0 items-center justify-center overflow-hidden rounded-[0.3rem] bg-black p-2">
                  <Image src={a.src} alt="" width={a.w} height={a.h} sizes="120px" className="max-h-full w-auto max-w-full object-contain" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug">{a.title}</span>
                  <span className="mt-1 block text-[0.85rem] leading-snug text-fg-2">{a.by}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    ),

    audiences: (
      <section key="audiences" aria-labelledby="who-title" className="on-paper section-y">
        <div className="container-x">
          <SectionHeader id="who-title" eyebrow="Who it is for" title="Wherever you are stuck, this is built to move you." />
          <ul className="mt-10 border-t border-paper-line">
            {rmdm.audiences.map((a) => (
              <li key={a.who} className="grid gap-2 border-b border-paper-line py-6 md:grid-cols-[14rem_minmax(0,1fr)_minmax(0,1fr)] md:gap-8">
                <h3 className="font-primary text-[1.15rem] font-semibold">{a.who}</h3>
                <p className="text-ink-2">{a.situation}</p>
                <p><span className="font-semibold">You leave with: </span>{a.gain}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    ),

    mentors: (
      <section key="mentors" aria-labelledby="mentors-title" className="section-y overflow-hidden">
        <div className="container-x">
          <SectionHeader id="mentors-title" eyebrow={`${rmdm.mentors.length} industry mentors`} title="Learn from people who run marketing for a living." lead="Founders, brand leads and creators who join for masterclasses and guest lectures, on top of Tarun’s live sessions." />
        </div>
        <div className="course-mentors mt-12 grid gap-5">
          {mentorRows.map((row, r) => (
            <div key={r} className="overflow-hidden">
              <ul className={`course-mentor-track gap-5 px-[var(--gutter)] ${r === 1 ? 'course-mentor-track-reverse' : ''}`}>
                {[0, 1].map((copy) => {
                  const items = row.map((m) => (
                    <li key={`${copy}-${m.name}`} className="course-lift flex w-[20rem] shrink-0 items-center gap-4 rounded-[0.4rem] border border-line bg-canvas-2 p-3 pr-5">
                      <span className="relative size-20 shrink-0 overflow-hidden rounded-full bg-canvas ring-2 ring-brand-bright/60 ring-offset-2 ring-offset-canvas-2">
                        <Image src={rmdmImages.mentor(m.name)} alt="" fill sizes="80px" className="object-cover object-top" />
                      </span>
                      <span className="min-w-0"><span className="block font-semibold">{m.name}</span><span className="mt-0.5 block text-[0.85rem] leading-snug text-fg-2">{m.role}</span></span>
                    </li>
                  ))
                  return copy === 0 ? items : <span key="dup" aria-hidden="true" className="course-mentor-dup">{items}</span>
                })}
              </ul>
            </div>
          ))}
        </div>
        <p className="container-x t-meta mt-6">Plus 7 guest lecture sessions across the 90 days.</p>
      </section>
    ),

    journey: (
      <section key="journey" id="journey" aria-labelledby="journey-title" className="on-paper section-y scroll-mt-20">
        <div className="container-x grid gap-12 lg:grid-cols-12">
          <div className="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
            <SectionHeader id="journey-title" eyebrow="Your 90-day journey" title="Five stages. You finish as a digital marketing pro." />
            <div className="mt-8 flex flex-wrap gap-3"><Button href={rmdm.syllabusUrl} variant="quiet" className="!text-ink" track="course-syllabus">Download the full syllabus</Button></div>
          </div>
          <ol className="relative lg:col-span-7 lg:col-start-6">
            <span aria-hidden="true" className="absolute inset-y-2 left-[0.6rem] w-px bg-paper-line" />
            <span aria-hidden="true" className="course-path-fill absolute inset-y-2 left-[0.6rem] w-px bg-brand-bright" />
            {rmdm.stages.map((s, i) => (
              <li key={s.name} data-reveal="stage" className="relative pb-10 pl-12 last:pb-0">
                <span aria-hidden="true" className="course-node absolute left-0 top-1 size-[1.25rem] rounded-full border-2 border-brand-bright bg-brand-bright" />
                <p className="t-meta">Stage {i + 1}</p>
                <h3 className="mt-1 font-primary text-[1.35rem] font-semibold">{s.name}</h3>
                <p className="mt-2 text-ink-2">{s.lead}</p>
                <ul className="mt-4 grid gap-x-6 gap-y-1.5 text-[0.95rem] sm:grid-cols-2">
                  {s.learn.map((l) => <li key={l} className="flex gap-2"><span aria-hidden="true" className="mt-[0.55rem] size-1.5 shrink-0 rounded-full bg-brand-bright" />{l}</li>)}
                </ul>
              </li>
            ))}
            <li data-reveal="stage" className="relative pl-12 pt-10">
              <span aria-hidden="true" className="course-node absolute left-0 top-11 size-[1.25rem] rounded-full border-2 border-brand-bright bg-brand-bright" />
              <p className="font-primary text-[1.35rem] font-semibold">Day 90: a digital marketing pro, with a portfolio to prove it.</p>
            </li>
          </ol>
        </div>
      </section>
    ),

    format: (
      <section key="format" aria-labelledby="format-title" className="section-y">
        <div className="container-x grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeader id="format-title" eyebrow="100% live and practical" title={`${rmdm.hours.total} hours that fit around your week.`} lead="Live sessions run only on Saturday and Sunday, so students, working professionals and founders can all take part." />
            <div className="mt-10 grid gap-5">
              <div><p className="flex justify-between text-[0.95rem]"><span>Live weekend sessions</span><span className="nums font-semibold">{rmdm.hours.live} hours</span></p><div className="mt-2"><FillBar value={rmdm.hours.live} max={rmdm.hours.total} label={`${rmdm.hours.live} of ${rmdm.hours.total} hours live`} /></div></div>
              <div><p className="flex justify-between text-[0.95rem]"><span>Recorded, AI-powered content</span><span className="nums font-semibold">{rmdm.hours.recorded} hours</span></p><div className="mt-2"><FillBar value={rmdm.hours.recorded} max={rmdm.hours.total} label={`${rmdm.hours.recorded} of ${rmdm.hours.total} hours recorded`} /></div></div>
            </div>
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            <h3 className="font-primary text-[1.2rem] font-semibold">What you walk away with</h3>
            <ol className="mt-4 border-t border-line">
              {rmdm.outcomes.map((o, i) => (
                <li key={o.title} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 border-b border-line py-5">
                  <span className="nums font-primary text-[1.3rem] italic text-brand-text">{String(i + 1).padStart(2, '0')}</span>
                  <div><h4 className="font-semibold">{o.title}</h4><p className="mt-1 text-[0.95rem] text-fg-2">{o.body}</p></div>
                </li>
              ))}
              <li className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 border-b border-line py-5">
                <span className="nums font-primary text-[1.3rem] italic text-brand-text">04</span>
                <div><h4 className="font-semibold">A certificate, and lifetime access</h4><p className="mt-1 text-[0.95rem] text-fg-2">The TarunSpeaks certificate and every course material, for good.</p></div>
              </li>
            </ol>
          </div>
        </div>
      </section>
    ),

    tools: (
      <section key="tools" aria-labelledby="tools-title" className="border-y border-line-soft bg-canvas-2 section-y-sm">
        <div className="container-x">
          <SectionHeader id="tools-title" eyebrow={`${logoTools.length} tools`} title="The tools you will use, hands on." lead="Not slides about tools. You open them, run real work in them and keep what you make." />
          <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {logoTools.map((t, i) => (
              <li key={t} data-reveal="tile" style={{ '--i': i } as CSSProperties} className="course-tile course-lift flex items-center gap-3 rounded-[0.4rem] border border-line bg-canvas p-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-[0.35rem] bg-white p-1.5"><Image src={`/images/rmdm/tools/${rmdmImages.toolLogos[t]}`} alt="" width={32} height={32} className="size-full object-contain" /></span>
                <span className="text-[0.95rem] font-medium">{t}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    ),

    alumni: (
      <section key="alumni" aria-labelledby="alumni-title" className="section-y">
        <div className="container-x">
          <SectionHeader id="alumni-title" eyebrow="Alumni" title="In their words." />
          <ul className="mt-10 grid gap-8 md:grid-cols-3">
            {rmdm.testimonials.map((t) => (
              <li key={t.name} className="flex flex-col border-t-2 border-brand-bright pt-6">
                <blockquote className="flex-1 font-primary text-[1.1rem] leading-relaxed">“{t.quote}”</blockquote>
                <p className="mt-6 flex items-center gap-3">
                  <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-canvas-2"><Image src={rmdmImages.alumnus(t.name)} alt="" fill sizes="112px" className="object-cover" /></span>
                  <span><span className="block font-semibold">{t.name}</span><span className="t-meta">{t.org}</span></span>
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-16 border-t border-line pt-8">
            <h3 className="font-primary text-[1.2rem] font-semibold">Where our alumni have gone on to work</h3>
            <ul className="mt-6 flex flex-wrap items-center gap-3">
              {rmdm.alumniWork.map((name) => (
                <li key={name} className="flex h-20 w-40 items-center justify-center rounded-[0.3rem] border border-line bg-black px-4"><Image src={rmdmImages.alumniWork(name)} alt={name} width={160} height={64} className="max-h-14 w-auto max-w-full object-contain" /></li>
              ))}
            </ul>
            <p className="t-meta mt-6 max-w-3xl">{p.disclaimer}</p>
          </div>
        </div>
      </section>
    ),

    instructor: (
      <section key="instructor" id="instructor" aria-labelledby="instructor-title" className="border-t border-line-soft bg-canvas-2 section-y scroll-mt-20">
        <div className="container-x grid gap-10 lg:grid-cols-12 lg:items-center">
          <div data-reveal="image" className="relative aspect-square overflow-hidden rounded-[0.3rem] lg:col-span-5">
            <Image src="/images/rmdm/tarun/portrait-white-shirt.webp" alt="Tarun Makhija" fill sizes="(min-width: 1024px) 32rem, 100vw" className="object-cover" />
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            <Eyebrow>Your lead educator</Eyebrow>
            <h2 id="instructor-title" className="t-h2 mt-4">{rmdm.instructor.name}</h2>
            <p className="t-lead mt-5">{rmdm.instructor.line}</p>
            <ul className="mt-8 border-t border-line">{rmdm.instructor.recognition.map((r) => <li key={r} className="border-b border-line py-3">{r}</li>)}</ul>
          </div>
        </div>
      </section>
    ),

    countdown: clock ? (
      <section key="countdown" aria-labelledby="countdown-title" className="relative overflow-hidden border-y border-line-soft section-y">
        <div aria-hidden="true" className="course-glow pointer-events-none absolute inset-0" />
        <div className="container-x relative grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            {c.start ? <EnrollingBadge until={c.start} text={`Now enrolling${c.batch ? ` for ${c.batch}` : ''}`} className="text-[0.9rem]" /> : null}
            <h2 id="countdown-title" className="t-h2 mt-3 max-w-[18ch]">{c.deadline ? 'The window to apply is closing.' : `Day one is ${c.start ? formatIstDate(c.start) : 'close'}. Be in the room.`}</h2>
            <p className="t-lead mt-4 max-w-xl">Each batch is capped at {c.seatsTotal} so every learner gets 1:1 guidance. Once a batch starts, the next chance is the batch after it.</p>
            <div className="mt-8"><Countdown deadline={clock.at} label={clock.label} suffix={clock.suffix} closed={clock.closed} size="lg" /></div>
          </div>
          <div className="grid gap-8 rounded-[0.4rem] border border-line bg-canvas-2/80 p-6 backdrop-blur-sm sm:p-8 lg:col-span-5">
            {c.seatsLeft !== null ? <SeatDots total={c.seatsTotal} left={c.seatsLeft} /> : <p><span className="nums block font-primary text-[2.2rem] font-semibold leading-none">{c.seatsTotal}</span><span className="text-[0.95rem] text-fg-2">seats in the batch, no more</span></p>}
            <div>
              {c.scholarshipsLeft !== null ? (
                <><p className="text-[0.95rem]"><span className="nums font-semibold">{c.scholarshipsLeft}</span> of {c.scholarshipsTotal} merit scholarships left</p><div className="mt-2"><FillBar value={c.scholarshipsLeft} max={c.scholarshipsTotal} label={`${c.scholarshipsLeft} of ${c.scholarshipsTotal} scholarships available`} /></div></>
              ) : <p className="text-[0.95rem]"><span className="nums font-semibold">{c.scholarshipsTotal}</span> merit scholarships this year, up to ₹17,000 off</p>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Button to={apply} size="lg" arrow track="course-countdown-apply">Apply now</Button>
              <Button to={call} variant="secondary" size="lg" track="course-countdown-call">Book a free call</Button>
            </div>
          </div>
        </div>
      </section>
    ) : null,

    pricing: (
      <section key="pricing" id="pricing" aria-labelledby="pricing-title" className="on-paper section-y scroll-mt-20">
        <div className="container-x grid gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-6">
            <SectionHeader id="pricing-title" eyebrow="Your investment" title="One fee. Everything included." />
            <ul className="mt-8 border-t border-paper-line">{p.includes.map((i) => <li key={i} className="flex gap-3 border-b border-paper-line py-3 text-[0.97rem]"><span aria-hidden="true" className="text-brand">✓</span>{i}</li>)}</ul>
            <h3 className="mt-12 font-primary text-[1.2rem] font-semibold">How you join</h3>
            <ol className="mt-4 grid gap-6 sm:grid-cols-2">
              {joinSteps.map((s, i) => (
                <li key={s.title} className="border-t border-paper-line pt-4">
                  <span className="nums font-primary text-[1.2rem] italic text-brand">{String(i + 1).padStart(2, '0')}</span>
                  <h4 className="mt-1 font-semibold">{s.title}</h4>
                  <p className="mt-1 text-[0.95rem] text-ink-2">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
          <aside aria-label="Price and availability" className="self-start rounded-[0.3rem] border border-paper-line bg-paper p-6 shadow-[0_24px_60px_-34px_rgb(0_0_0/0.35)] sm:p-8 lg:sticky lg:top-24 lg:col-span-5 lg:col-start-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {statusTitle ? <p className="font-semibold">{statusTitle}</p> : <span />}
              {saving > 0 ? <p className="rounded-full bg-brand px-3 py-1 text-[0.8rem] font-semibold text-white">You save {inr(saving)}</p> : null}
            </div>
            <p className="mt-3 flex items-baseline gap-3"><span className="nums font-primary text-[3rem] font-semibold leading-none">{p.price}</span><span className="nums text-ink-2 line-through">{p.was}</span></p>
            <p className="mt-2 text-[0.95rem] text-ink-2">{p.note}</p>
            <p className="mt-1 text-[0.95rem]">or <span className="nums font-semibold">{inr(monthly)}</span> a month on a 0% EMI over 12 months</p>
            {clock ? <div className="mt-6"><Countdown deadline={clock.at} label={clock.label} suffix={clock.suffix} closed={clock.closed} tone="paper" /></div> : null}
            {c.seatsLeft !== null ? <div className="mt-6"><SeatDots total={c.seatsTotal} left={c.seatsLeft} tone="paper" /></div> : null}
            <div className="mt-7 grid gap-3">
              <Button to={apply} size="lg" arrow track="course-pricing-apply">{c.batch ? `Apply for ${c.batch}` : 'Apply now'}</Button>
              <Button to={call} variant="secondary" size="lg" className="!border-ink/40 !bg-transparent !text-ink hover:!bg-ink hover:!text-paper" track="course-pricing-call">Book a free 1:1 call</Button>
            </div>
            <p className="mt-5 text-[0.95rem]">{p.emi}</p>
            <p className="mt-3 text-[0.95rem]">Already accepted? <Link href="/courses/enrol" className="font-semibold underline decoration-brand underline-offset-4">Confirm your seat and pay online</Link>.</p>
            <div className="mt-8 border-t border-paper-line pt-6">
              <h3 className="font-semibold">Merit scholarships, up to ₹17,000</h3>
              {c.scholarshipsLeft !== null ? (
                <div className="mt-3">
                  <p className="text-[0.95rem]"><span className="nums font-semibold">{c.scholarshipsLeft}</span> of {c.scholarshipsTotal} scholarships still available</p>
                  <div className="mt-2"><FillBar value={c.scholarshipsLeft} max={c.scholarshipsTotal} label={`${c.scholarshipsLeft} of ${c.scholarshipsTotal} scholarships available`} tone="paper" /></div>
                </div>
              ) : <p className="mt-1 text-[0.95rem] text-ink-2">{c.scholarshipsTotal} scholarships this year, on your eligibility test score.</p>}
              <ul className="mt-4 border-t border-paper-line">{p.scholarships.map((sc) => <li key={sc.tier} className="flex justify-between gap-4 border-b border-paper-line py-2.5 text-[0.95rem]"><span>{sc.score} on the test</span><span className="nums font-semibold">{sc.off} off</span></li>)}</ul>
            </div>
          </aside>
        </div>
      </section>
    ),

    faq: (
      <section key="faq" aria-labelledby="faq-title" className="section-y">
        <div className="container-x grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4"><SectionHeader id="faq-title" title="Questions before you apply" /></div>
          <div className="lg:col-span-7 lg:col-start-6"><FaqList items={rmdm.faq.map((f) => ({ question: f.question, answer: f.answer }))} /></div>
        </div>
      </section>
    ),

    enquiry: (
      <EnquiryCta
        key="enquiry"
        title={c.batch && c.seatsLeft !== null ? `${c.batch}: ${c.seatsLeft} of ${c.seatsTotal} seats left.` : 'Ready to start your 90 days?'}
        body="Apply in a few minutes, or book a free 1:1 call with the team if you want to talk it through first."
        primary={{ label: c.batch ? `Apply for ${c.batch}` : 'Apply now', to: apply }}
      />
    ),
  }

  return (
    <>
      {structuredData.map((data, i) => <JsonLd key={i} data={data} />)}
      <TrackView event="course_viewed" props={{ course: 'rmdm', price: Number(p.price.replace(/[^0-9]/g, '')) }} />
      {pageLayout('course').map((id) => sections[id])}
      <StickyEnrol price={p.price} apply={apply} call={call} batch={c.batch} seatsLeft={c.seatsLeft} clock={clock} />
    </>
  )
}
