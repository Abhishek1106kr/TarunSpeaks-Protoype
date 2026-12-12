import type { Metadata } from 'next'
import { Fragment, type ReactNode } from 'react'
import { pageLayout, type SectionId } from '../data/layouts'
import Link from 'next/link'
import { ClientSectors } from '../components/blocks/ClientSectors'
import { EnquiryCta } from '../components/blocks/EnquiryCta'
import { FaqList } from '../components/blocks/FaqList'
import { ProgramTable } from '../components/blocks/ProgramTable'
import { Delivery } from '../components/home/Delivery'
import { FeaturedCase } from '../components/home/FeaturedCase'
import { Founder } from '../components/home/Founder'
import { Hero } from '../components/home/Hero'
import { Objectives } from '../components/home/Objectives'
import { TrustStrip } from '../components/home/TrustStrip'
import { Testimonials } from '../components/home/Testimonials'
import { WhatWeDo } from '../components/home/WhatWeDo'
import { SectionHeader } from '../components/ui/SectionHeader'
import { faqs } from '../data/faq'
import { deliveryTerms } from '../data/programs'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
}

// Buyer journey (docs/UX.md): proposition + evidence → choose an objective → what you can commission →
// the eight programs → proof → how the work runs → client ecosystem → the practitioner → FAQ → invitation.
const homeFaqs = ['Who are the programs designed for?', 'Can a program be designed for our roles and industry?', 'How long are your programs?', 'What happens after we submit an enquiry?', 'How do we start?']
  .flatMap((question) => faqs.find((faq) => faq.question === question) ?? [])

export default function Page() {
  const sections: Record<SectionId<'home'>, ReactNode> = {
    hero: (
      <Hero />
    ),
    trust: (
      <TrustStrip />
    ),
    objectives: (
      <Objectives />
    ),
    whatWeDo: (
      <WhatWeDo />
    ),
    programs: (
      <section aria-labelledby="programs-title" className="on-paper section-y">
        <div className="container-x">
          <SectionHeader
            id="programs-title"
            eyebrow="Flagship programs"
            title="Eight programs, each built around a specific problem"
            lead={`${deliveryTerms.note} ${deliveryTerms.duration}, as a workshop, masterclass or full learning journey.`}
          />
          <div className="mt-16"><ProgramTable /></div>
          <Link href="/programs" className="link-arrow mt-10">Compare programs in detail</Link>
        </div>
      </section>
    ),
    featuredCase: (
      <FeaturedCase />
    ),
    delivery: (
      <Delivery />
    ),
    clients: (
      <div className="border-t border-line-soft"><ClientSectors /></div>
    ),
    founder: (
      <Founder />
    ),
    testimonials: (
      <section aria-labelledby="voice-title" className="section-y">
        <div className="container-x">
          <Testimonials />
          <div className="mt-16 border-t border-line pt-8 lg:mt-20 lg:grid lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-4 lg:col-start-9">
            <p className="font-primary text-[1.15rem] font-medium leading-snug">Planning a conference or offsite?</p>
            <p className="t-body mt-2">100+ keynote sessions on personal branding, digital growth, entrepreneurship and the future of work.</p>
            <Link href="/speaking" className="link-arrow mt-4">Explore Keynotes</Link>
            </div>
          </div>
        </div>
      </section>
    ),
    faq: (
      <section aria-labelledby="faq-title" className="section-y border-t border-line-soft">
        <div className="container-x grid gap-14 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-4"><SectionHeader id="faq-title" eyebrow="Questions buyers ask" title="Before you get in touch" /></div>
          <div className="lg:col-span-8"><FaqList items={homeFaqs} /></div>
        </div>
      </section>
    ),
    enquiry: (
      <EnquiryCta
        title="Let’s discuss the capability your organisation needs to build."
        primary={{ label: 'Discuss Your Requirements', to: '/contact' }}
      />
    ),
  }

  return (
    <>
      {pageLayout('home').map((id) => <Fragment key={id}>{sections[id]}</Fragment>)}
    </>
  )
}
