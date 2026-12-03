import type { Metadata } from 'next'
import Link from 'next/link'
import { EnquiryCta } from '../../../components/blocks/EnquiryCta'
import { JsonLd } from '../../../components/seo/JsonLd'
import { Eyebrow } from '../../../components/ui/Eyebrow'
import { Button } from '../../../components/ui/Button'
import { Photo } from '../../../components/ui/Photo'
import { SectionHeader } from '../../../components/ui/SectionHeader'
import { rmdm } from '../../../data/courses'
import { absoluteUrl, breadcrumbJsonLd, pageMetadata } from '../../../lib/seo'

const path = '/courses/rmdm'
const apply = '/contact?interest=career&course=rmdm'

export const metadata: Metadata = {
  ...pageMetadata({
  title: 'RMDM: 90-day marketing course',
  description: 'RMDM is a 90-day, cohort-based, AI-first marketing career accelerator led by Tarun Makhija. Curriculum, tools, pricing, scholarships and how to apply.',
  path,
  }),
}

const structuredData = [
  breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Courses', path: '/courses' }, { name: 'RMDM', path }]),
  {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: 'RMDM: Real Marketing. Real Results. 90 Days.',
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

export default function Page() {
  const p = rmdm.pricing
  const steps = [
    ...rmdm.phases.map((ph) => ({ n: '01', label: ph.label, weeks: ph.weeks, name: ph.name, text: ph.output })),
    { n: '04', label: 'After week 12', weeks: 'Graduation', name: 'Certificate and community', text: 'A TarunSpeaks certificate, job and internship support, and the Jobs Community.' },
  ].map((x, i) => ({ ...x, n: String(i + 1).padStart(2, '0') }))
  const features = [
    { title: 'Live weekend sessions', text: '70+ hours, Saturday and Sunday, typically 2 to 3 hours each.' },
    { title: 'Recorded lessons', text: '30+ hours of AI-powered recorded content to catch up at your own pace.' },
    { title: 'Portfolio projects', text: 'Content strategies, calendars and campaigns you can show in an interview.' },
  ]
  return (
    <>
      {structuredData.map((data, i) => <JsonLd key={i} data={data} />)}

      {/* 1. Hero (dark) */}
      <section aria-labelledby="hero-title" className="border-b border-line-soft pt-[4.5rem]">
        <div className="container-x grid gap-10 pt-12 lg:grid-cols-12 lg:items-end lg:gap-8 lg:pt-16">
          <div className="pb-12 lg:col-span-7 lg:pb-16">
            <nav aria-label="Breadcrumb" className="enter t-meta mb-6"><ol className="flex flex-wrap items-center gap-2"><li><Link href="/courses" className="inline-flex min-h-11 items-center hover:text-fg">Courses</Link></li><li aria-hidden="true">/</li><li aria-current="page" className="text-fg-2">RMDM</li></ol></nav>
            <Eyebrow className="enter mb-6">Featured course</Eyebrow>
            <h1 id="hero-title" className="t-h1 enter max-w-[16ch]" style={{ '--enter-delay': '0.06s' } as React.CSSProperties}>You know the tools. Nobody taught you <span className="text-brand-text">the system.</span></h1>
            <p className="t-lead enter mt-6 max-w-xl" style={{ '--enter-delay': '0.14s' } as React.CSSProperties}>{rmdm.summary} Cohorts are capped at {rmdm.cohortCap} people.</p>
            <div className="enter mt-8 flex flex-wrap items-center gap-x-6 gap-y-3" style={{ '--enter-delay': '0.2s' } as React.CSSProperties}>
              <Button to={apply} size="lg" arrow track="rmdm-hero">Ask about the next cohort</Button>
              <Button href={rmdm.syllabusUrl} variant="quiet">Download the syllabus</Button>
            </div>
            <dl className="enter mt-12 grid max-w-3xl grid-cols-2 gap-6 border-t border-line pt-6 sm:grid-cols-4" style={{ '--enter-delay': '0.26s' } as React.CSSProperties}>
              {[['70+ hours', 'Live weekend sessions'], ['1:1 feedback', 'On your actual work'], [`${rmdm.batchesCompleted} batches`, 'Completed so far'], ['Lifetime access', 'To all course materials']].map(([k, v]) => (
                <div key={k}><dt className="font-primary text-[1.05rem] font-semibold">{k}</dt><dd className="t-meta mt-1">{v}</dd></div>
              ))}
            </dl>
          </div>
          <div className="enter relative -mx-[var(--gutter)] aspect-[4/5] overflow-hidden sm:mx-0 sm:max-h-[34rem] lg:col-span-5 lg:aspect-auto lg:h-[36rem]" style={{ '--enter-delay': '0.2s' } as React.CSSProperties}>
            <Photo name="photo-founder-blue" alt="Tarun Makhija" priority sizes="(min-width: 1024px) 34rem, 100vw" className="size-full object-cover object-[50%_12%]" />
          </div>
        </div>
      </section>

      {/* 1b. Why (slightly lifted dark) */}
      <section aria-labelledby="why-title" className="border-b border-line-soft bg-canvas-2 section-y">
        <div className="container-x grid gap-10 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <SectionHeader id="why-title" eyebrow="Why TarunSpeaks" title="Learning is not about watching. It’s about doing." lead={rmdm.why.lead} />
            <p className="t-body mt-6 max-w-2xl">{rmdm.why.body}</p>
          </div>
          <div className="lg:col-span-4 lg:col-start-9">
            <dl className="grid grid-cols-3 gap-4 border-t border-line pt-5">
              {[[`${rmdm.hours.total}`, 'Hours in total'], [`${rmdm.hours.live}`, 'Live, Sat and Sun'], [`${rmdm.hours.recorded}`, 'Recorded bonus']].map(([k, v]) => <div key={v}><dt className="nums font-primary text-[1.8rem] font-semibold">{k}</dt><dd className="t-meta">{v}</dd></div>)}
            </dl>
            <ul className="mt-6 border-t border-line">{rmdm.why.pillars.map((x) => <li key={x} className="border-b border-line-soft py-3 font-medium">{x}</li>)}</ul>
          </div>
        </div>
      </section>

      {/* 2. The 12 weeks (paper) */}
      <section id="journey" aria-labelledby="journey-title" className="on-paper section-y scroll-mt-20">
        <div className="container-x grid gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4"><SectionHeader id="journey-title" eyebrow="The learning journey" title="A linear path from fragments to a system." lead={`${rmdm.durationDays} days, three phases, a real deliverable at the end of each.`} /></div>
          <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:col-span-8 xl:grid-cols-4">
            {steps.map((st) => (
              <li key={st.n} className="border-t-2 border-brand pt-4">
                <span className="nums font-primary text-[2.4rem] font-semibold leading-none">{st.n}</span>
                <p className="mt-4 text-[0.9rem] text-ink-2">{st.label}, {st.weeks.toLowerCase()}</p>
                <h3 className="mt-1 font-primary text-[1.15rem] font-semibold leading-snug">{st.name}</h3>
                <p className="mt-2 text-[0.95rem] text-ink-2">{st.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 3. Four modules (dark) */}
      <section id="curriculum" aria-labelledby="modules-title" className="section-y scroll-mt-20">
        <div className="container-x">
          <SectionHeader id="modules-title" eyebrow="Curriculum" title="Four core modules. Each ends in something you build." />
          <ol className="mt-12 border-t border-line">
            {rmdm.modules.map((m, i) => (
              <li key={m.name} className="grid gap-4 border-b border-line py-8 lg:grid-cols-[5rem_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
                <span className="nums t-meta">Module {String(i + 1).padStart(2, '0')}</span>
                <div><h3 className="font-primary text-[1.25rem] font-semibold">{m.name}</h3><p className="t-body mt-2">{m.focus}</p></div>
                <ul className="space-y-1.5 text-fg-2">{m.frameworks.map((f) => <li key={f} className="flex gap-3"><span aria-hidden="true" className="mt-[0.7em] h-px w-3 shrink-0 bg-brand-bright" />{f}</li>)}</ul>
                <p className="font-medium"><span className="block text-[0.85rem] font-normal text-fg-3">You build</span>{m.output}</p>
              </li>
            ))}
          </ol>
          <div className="mt-14 grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
            <h3 className="font-primary text-[1.15rem] font-semibold">{rmdm.tools.length} tools, used in real workflows</h3>
            <ul className="grid grid-cols-2 gap-x-8 border-t border-line sm:grid-cols-4 lg:grid-cols-5">{rmdm.tools.map((t) => <li key={t} className="border-b border-line-soft py-2.5 text-[0.95rem] text-fg-2">{t}</li>)}</ul>
          </div>
        </div>
      </section>

      {/* 3b. Full syllabus (paper) */}
      <section id="syllabus" aria-labelledby="syllabus-title" className="on-paper section-y scroll-mt-20">
        <div className="container-x">
          <SectionHeader id="syllabus-title" eyebrow="The full syllabus" title="Five stages, from foundation to running an AI-first agency." lead="From the RMDM syllabus. Each stage ends with something you can do, not just something you know." aside={<a href={rmdm.syllabusUrl} target="_blank" rel="noreferrer" className="link-arrow">Download the syllabus (PDF)<span className="sr-only"> (opens in a new tab)</span></a>} />
          <ol className="mt-12 border-t border-paper-line">
            {rmdm.stages.map((st, i) => (
              <li key={st.name} className="grid gap-4 border-b border-paper-line py-8 lg:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-10">
                <span className="nums text-[0.9rem] text-ink-2">Stage {i + 1}</span>
                <div><h3 className="font-primary text-[1.25rem] font-semibold">{st.name}</h3><p className="mt-2 text-ink-2">{st.lead}</p><p className="mt-4 font-medium"><span className="block text-[0.85rem] font-normal text-ink-2">By the end</span>{st.end}</p></div>
                <ul className="space-y-1.5">{st.learn.map((l) => <li key={l} className="flex gap-3"><span aria-hidden="true" className="mt-[0.7em] h-px w-3 shrink-0 bg-brand" />{l}</li>)}</ul>
              </li>
            ))}
          </ol>
          <h3 className="mt-14 font-primary text-[1.15rem] font-semibold">Program outline</h3>
          <ul className="mt-4 grid gap-x-8 border-t border-paper-line sm:grid-cols-2 lg:grid-cols-3">{rmdm.outline.map((o, i) => <li key={o} className={`flex gap-4 border-b border-paper-line py-3 text-[0.95rem] ${/guest|Bonus/i.test(o) ? 'font-semibold text-brand' : ''}`}><span className="nums w-6 shrink-0 text-ink-2">{String(i + 1).padStart(2, '0')}</span>{o}</li>)}</ul>
        </div>
      </section>

      {/* 4. Instructor (dark) beside outcomes (paper) */}
      <div className="grid lg:grid-cols-2" style={{ '--gutter': 'clamp(1.25rem, 4vw, 3rem)' } as React.CSSProperties}>
        <section id="instructor" aria-labelledby="instructor-title" className="scroll-mt-20 bg-canvas-2 section-y">
          <div className="grid gap-8 px-[var(--gutter)] sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] sm:items-start lg:pl-[max(var(--gutter),calc((100vw-82rem)/2))] lg:pr-12">
            <div className="relative aspect-[3/4] max-w-[11rem] overflow-hidden rounded-[0.3rem] sm:mt-12 sm:max-w-none"><Photo name="founder-portrait" alt="Tarun Makhija" sizes="12rem" className="size-full object-cover" /></div>
            <div>
              <Eyebrow className="mb-4">Meet the instructor</Eyebrow>
              <h2 id="instructor-title" className="t-h2">{rmdm.instructor.name}</h2>
              <p className="t-body mt-3">{rmdm.instructor.line}</p>
              <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-line pt-5">
                {[['10+', 'Years of experience'], ['30,000+', 'People trained'], ['300+', 'Brands']].map(([k, v]) => <div key={v}><dt className="nums font-primary text-[1.4rem] font-semibold">{k}</dt><dd className="t-meta">{v}</dd></div>)}
              </dl>
              <h3 className="mt-8 text-[0.9rem] font-semibold text-fg-3">Recognition</h3>
              <ul className="mt-2 border-t border-line">{rmdm.instructor.recognition.map((r) => <li key={r} className="border-b border-line-soft py-2.5 text-[0.95rem] text-fg-2">{r}</li>)}</ul>
            </div>
          </div>
        </section>

        <section aria-labelledby="outcomes-title" className="on-paper section-y">
          <div className="px-[var(--gutter)] lg:pl-12 lg:pr-[max(var(--gutter),calc((100vw-82rem)/2))]">
            <Eyebrow className="mb-4">The outcomes</Eyebrow>
            <h2 id="outcomes-title" className="t-h2">A clear difference in how you work.</h2>
            <div className="mt-8 border-t border-paper-line text-[0.95rem]">
              <div aria-hidden="true" className="hidden grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)] gap-4 border-b border-paper-line py-2 text-ink-2 sm:grid"><span>Who</span><span>Before RMDM</span><span className="font-semibold text-brand">After RMDM</span></div>
              {rmdm.audiences.map((a) => (
                <div key={a.who} className="grid gap-1 border-b border-paper-line py-4 sm:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)] sm:gap-4">
                  <h3 className="font-semibold">{a.who}</h3>
                  <p className="text-ink-2"><span className="sm:sr-only">Before: </span>{a.situation}</p>
                  <p className="font-medium"><span className="sm:sr-only">After: </span>{a.gain}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* 5. Learner stories + mentors (dark) */}
      <section aria-labelledby="voices-title" className="section-y">
        <div className="container-x">
          <SectionHeader id="voices-title" eyebrow="Learner stories" title="What students say." />
          <ul className="mt-12 grid gap-x-12 gap-y-10 border-t border-line pt-8 lg:grid-cols-3">
            {rmdm.testimonials.map((t) => (
              <li key={t.name}><blockquote className="t-body text-fg">“{t.quote}”</blockquote><p className="mt-4 font-semibold">{t.name}</p><p className="t-meta">{t.org}</p></li>
            ))}
          </ul>
          <h3 className="mt-16 font-primary text-[1.15rem] font-semibold">Mentors from Tarun’s network</h3>
          <ul className="mt-4 grid gap-x-10 border-t border-line sm:grid-cols-2 lg:grid-cols-3">
            {rmdm.mentors.map((m) => <li key={m.name} className="border-b border-line-soft py-3"><p className="font-semibold">{m.name}</p><p className="t-meta">{m.role}</p></li>)}
          </ul>
          <p className="t-meta mt-8">Alumni work at {rmdm.alumniWork.join(', ')}.</p>
        </div>
      </section>

      {/* 6. More than a course, pricing (paper) */}
      <section id="pricing" aria-labelledby="pricing-title" className="on-paper section-y scroll-mt-20">
        <div className="container-x grid gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <SectionHeader id="pricing-title" eyebrow="More than a course" title="Live practice, real feedback, and work you keep." />
            <ul className="mt-10 grid gap-x-8 gap-y-8 border-t border-paper-line pt-8 sm:grid-cols-3">
              {features.map((f) => <li key={f.title}><h3 className="font-primary text-[1.05rem] font-semibold">{f.title}</h3><p className="mt-2 text-[0.95rem] text-ink-2">{f.text}</p></li>)}
            </ul>
            <h3 className="mt-12 font-primary text-[1.05rem] font-semibold">Also included</h3>
            <ul className="mt-3 grid gap-x-8 border-t border-paper-line sm:grid-cols-2">{p.includes.filter((i) => !/live weekend|recorded content|Portfolio projects/.test(i)).map((i) => <li key={i} className="border-b border-paper-line py-3 text-[0.95rem]">{i}</li>)}</ul>
          </div>
          <aside className="self-start border-t-2 border-brand pt-6 lg:col-span-4 lg:col-start-9" aria-label="Pricing">
            <p className="flex items-baseline gap-3"><span className="nums font-primary text-[2.6rem] font-semibold leading-none">{p.price}</span><span className="nums text-ink-2 line-through">{p.was}</span></p>
            <p className="mt-2 text-[0.95rem] text-ink-2">{p.note}</p>
            <div className="mt-6"><Button to={apply} size="lg" arrow track="rmdm-pricing">Ask about the next cohort</Button></div>
            <p className="mt-5 text-[0.95rem]">{p.emi}</p>
            <h3 className="mt-8 font-primary text-[1rem] font-semibold">Merit-based scholarships</h3>
            <ul className="mt-2 border-t border-paper-line">{p.scholarships.map((sc) => <li key={sc.tier} className="flex justify-between gap-4 border-b border-paper-line py-2.5 text-[0.95rem]"><span>{sc.score} on the test</span><span className="nums font-semibold">{sc.off} off</span></li>)}</ul>
            <p className="mt-6 text-[0.85rem] text-ink-2">{p.disclaimer}</p>
          </aside>
        </div>
      </section>

      {/* 7. FAQ (dark) */}
      <section aria-labelledby="faq-title" className="section-y">
        <div className="container-x grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4"><SectionHeader id="faq-title" title="Questions, answered." lead="Still unsure? Ask us directly when you enquire." /></div>
          <div className="lg:col-span-7 lg:col-start-6">
            {rmdm.faq.map((f) => (
              <details key={f.question} className="group border-t border-line py-5 last:border-b">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-primary text-[1.1rem] font-semibold transition-colors hover:text-brand-text [&::-webkit-details-marker]:hidden">{f.question}<span aria-hidden="true" className="text-brand-text group-open:hidden">+</span><span aria-hidden="true" className="hidden text-brand-text group-open:inline">−</span></summary>
                <p className="t-body mt-3 max-w-xl">{f.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <div id="apply" className="scroll-mt-20">
        <EnquiryCta
          title="Ready to stop learning in fragments?"
          body="Tell us your background and goals. We’ll share the next cohort details, the full syllabus and how admission works."
          primary={{ label: 'Ask about RMDM', to: apply }}
        />
      </div>
    </>
  )
}
