import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EnquiryCta } from '../../../components/blocks/EnquiryCta'
import { JsonLd } from '../../../components/seo/JsonLd'
import { Button } from '../../../components/ui/Button'
import { Eyebrow } from '../../../components/ui/Eyebrow'
import { Photo } from '../../../components/ui/Photo'
import { SectionHeader } from '../../../components/ui/SectionHeader'
import { caseStudyBySlug } from '../../../data/caseStudies'
import { founderCredentials, proofStats } from '../../../data/company'
import { deliveryTerms, programBySlug, programs } from '../../../data/programs'
import { photos } from '../../../lib/images'
import { absoluteUrl, breadcrumbJsonLd, pageMetadata } from '../../../lib/seo'

export const dynamicParams = false

export function generateStaticParams() {
  return programs.map((program) => ({ slug: program.slug }))
}

export async function generateMetadata({ params }: PageProps<'/programs/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  const program = programBySlug(slug)
  if (!program) return {}
  return pageMetadata({
    title: program.title,
    description: `${program.summary} ${program.duration}, delivered as a workshop, masterclass or learning journey.`,
    path: `/programs/${program.slug}`,
    image: photos[program.image].src,
  })
}

// Everything on this page comes from data/programs.ts (company profile pp.54-65) and data/company.ts.
export default async function Page({ params }: PageProps<'/programs/[slug]'>) {
  const { slug } = await params
  const program = programBySlug(slug)
  if (!program) notFound()

  const path = `/programs/${program.slug}`
  const studies = program.caseStudies.map((s) => caseStudyBySlug(s)).filter((s) => !!s)
  const others = programs.filter((p) => p.slug !== program.slug && p.category === program.category).concat(programs.filter((p) => p.slug !== program.slug && p.category !== program.category)).slice(0, 4)
  const enquire = `/contact?program=${program.slug}`
  const stats = [proofStats[0], proofStats[2], proofStats[4]]

  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: 'Home', path: '/' }, { name: 'Programs', path: '/programs' }, { name: program.title, path }])} />
      <JsonLd data={{
        '@context': 'https://schema.org',
        '@type': 'Course',
        name: program.title,
        description: program.summary,
        url: absoluteUrl(path),
        provider: { '@type': 'Organization', name: 'TarunSpeaks', sameAs: absoluteUrl('/') },
      }} />

      {/* 1. Hero */}
      <section aria-labelledby="program-title" className="border-b border-line-soft pt-[4.5rem]">
        <div className="container-x grid gap-10 pt-12 lg:grid-cols-12 lg:items-end lg:gap-10 lg:pt-16">
          <div className="pb-12 lg:col-span-6 lg:pb-16">
            <nav aria-label="Breadcrumb" className="enter t-meta mb-7">
              <ol className="flex flex-wrap items-center gap-2">
                <li><Link href="/programs" className="inline-flex min-h-11 items-center hover:text-fg">Programs</Link></li>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="text-fg-2">{program.category}</li>
              </ol>
            </nav>
            <Eyebrow className="enter mb-5">Flagship program</Eyebrow>
            <h1 id="program-title" className="t-h1 enter" style={{ '--enter-delay': '0.06s' } as React.CSSProperties}>{program.title}</h1>
            <p className="t-lead enter mt-6 max-w-xl" style={{ '--enter-delay': '0.14s' } as React.CSSProperties}>{program.summary}</p>
            <div className="enter mt-8 flex flex-wrap items-center gap-x-6 gap-y-3" style={{ '--enter-delay': '0.2s' } as React.CSSProperties}>
              <Button to={enquire} size="lg" arrow track={`program-hero:${program.slug}`}>Discuss this program</Button>
              <Button to="#covers" variant="quiet">What it covers</Button>
            </div>
            <dl className="enter mt-12 grid max-w-xl gap-6 border-t border-line pt-6 sm:grid-cols-3" style={{ '--enter-delay': '0.26s' } as React.CSSProperties}>
              <div><dt className="t-meta">Duration</dt><dd className="nums mt-1 font-primary text-[1.05rem] font-semibold">{program.duration}</dd></div>
              <div><dt className="t-meta">Format</dt><dd className="mt-1 font-primary text-[1.05rem] font-semibold">Workshop, masterclass or journey</dd></div>
              <div><dt className="t-meta">Fit</dt><dd className="mt-1 font-primary text-[1.05rem] font-semibold">Customised to your team</dd></div>
            </dl>
          </div>
          <div className="enter relative -mx-[var(--gutter)] aspect-[4/3] overflow-hidden sm:mx-0 lg:col-span-6 lg:aspect-[5/4]" style={{ '--enter-delay': '0.2s' } as React.CSSProperties}>
            <Photo name={program.image} alt={program.imageAlt} priority sizes="(min-width: 1024px) 40rem, 100vw" className="size-full object-cover" />
          </div>
        </div>
      </section>

      {/* 2. What it covers (paper) */}
      <section id="covers" aria-labelledby="covers-title" className="on-paper section-y scroll-mt-20">
        <div className="container-x grid gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4"><SectionHeader id="covers-title" eyebrow="What the program covers" title={`${program.modules.length} modules, built around the problem.`} lead={`Modules can be taught together as a journey or picked individually. ${deliveryTerms.note}`} /></div>
          <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:col-span-8">
            {program.modules.map((module, i) => (
              <li key={module} className="border-t-2 border-brand pt-4">
                <span className="nums font-primary text-[2.2rem] font-semibold leading-none">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="mt-4 font-primary text-[1.15rem] font-semibold leading-snug">{module}</h3>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 3. Problem and audience (dark) */}
      <section aria-labelledby="problem-title" className="section-y">
        <div className="container-x grid gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-5"><SectionHeader id="problem-title" eyebrow="Why this program" title="The problem it is designed to solve." /></div>
          <dl className="border-t border-line lg:col-span-7">
            <div className="grid gap-1 border-b border-line py-6 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-8"><dt className="t-meta">The problem</dt><dd className="t-body text-fg">{program.problem}</dd></div>
            <div className="grid gap-1 border-b border-line py-6 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-8"><dt className="t-meta">Who it’s for</dt><dd className="t-body text-fg">{program.audience}</dd></div>
            <div className="grid gap-1 border-b border-line py-6 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-8"><dt className="t-meta">Designed to</dt><dd className="t-body text-fg">{program.summary}</dd></div>
          </dl>
        </div>
      </section>

      {/* 4. Instructor (dark) beside delivery (paper) */}
      <div className="grid lg:grid-cols-2" style={{ '--gutter': 'clamp(1.25rem, 4vw, 3rem)' } as React.CSSProperties}>
        <section aria-labelledby="instructor-title" className="bg-canvas-2 section-y">
          <div className="grid gap-8 px-[var(--gutter)] sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)] sm:items-end lg:pl-[max(var(--gutter),calc((100vw-82rem)/2))] lg:pr-12">
            <div className="relative aspect-[3/4] overflow-hidden rounded-[0.3rem]"><Photo name="founder-portrait" alt="Tarun Makhija" sizes="12rem" className="size-full object-cover" /></div>
            <div>
              <Eyebrow className="mb-4">Led by</Eyebrow>
              <h2 id="instructor-title" className="t-h2">Tarun Makhija</h2>
              <ul className="t-body mt-3">{founderCredentials.map((c) => <li key={c}>{c}</li>)}</ul>
              <dl className="mt-6 grid grid-cols-3 gap-4 border-t border-line pt-5">
                {stats.map((s) => <div key={s.label}><dt className="nums font-primary text-[1.35rem] font-semibold">{s.value.toLocaleString('en-IN')}{s.suffix}</dt><dd className="t-meta">{s.label}</dd></div>)}
              </dl>
            </div>
          </div>
        </section>
        <section aria-labelledby="delivery-title" className="on-paper section-y">
          <div className="px-[var(--gutter)] lg:pl-12 lg:pr-[max(var(--gutter),calc((100vw-82rem)/2))]">
            <Eyebrow className="mb-4">How it is delivered</Eyebrow>
            <h2 id="delivery-title" className="t-h2">Shaped to your team, not a fixed syllabus.</h2>
            <ul className="mt-8 border-t border-paper-line">
              {deliveryTerms.formats.map((f) => <li key={f} className="border-b border-paper-line py-3.5 font-medium">{f}</li>)}
            </ul>
            <p className="mt-6 text-ink-2">{deliveryTerms.note} Duration for this program: <span className="nums font-semibold text-ink">{program.duration}</span>, {deliveryTerms.basis}.</p>
          </div>
        </section>
      </div>

      {/* 5. Delivered for */}
      {studies.length > 0 && (
        <section aria-labelledby="proof-title" className="section-y">
          <div className="container-x">
            <SectionHeader id="proof-title" eyebrow="Delivered for" title="Where this program has run." />
            <ul className="mt-10 border-t border-line">
              {studies.map((study) => (
                <li key={study.slug} className="border-b border-line">
                  <Link href={`/case-studies/${study.slug}`} className="grid min-h-11 gap-1 py-5 sm:grid-cols-[14rem_minmax(0,1fr)_auto] sm:items-center sm:gap-8 hover:text-brand-text">
                    <span className="font-primary text-[1.15rem] font-semibold">{study.client}</span>
                    <span className="t-body">{study.objective}</span>
                    <span className="link-arrow">Read the case study</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* 6. Other programs */}
      <section aria-labelledby="more-title" className={`${studies.length ? 'on-paper' : ''} section-y`}>
        <div className="container-x">
          <SectionHeader id="more-title" title="Other flagship programs." />
          <ul className={`mt-8 border-t ${studies.length ? 'border-paper-line' : 'border-line'}`}>
            {others.map((p) => (
              <li key={p.slug} className={`border-b ${studies.length ? 'border-paper-line' : 'border-line'}`}>
                <Link href={`/programs/${p.slug}`} className="flex min-h-11 flex-wrap items-baseline justify-between gap-x-6 py-4 hover:text-brand-text">
                  <span className="font-primary text-[1.1rem] font-semibold">{p.title}</span>
                  <span className="nums t-meta">{p.duration}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6"><Link href="/programs" className="link-arrow">All programs</Link></p>
        </div>
      </section>

      <EnquiryCta
        title={`Bring ${program.title} to your team.`}
        body="Tell us the team, the roles and the outcome you need. We’ll recommend the modules and a format that fits your calendar."
        primary={{ label: 'Discuss this program', to: enquire }}
      />
    </>
  )
}
