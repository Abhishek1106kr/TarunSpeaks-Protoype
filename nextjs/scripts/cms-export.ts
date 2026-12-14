// Writes cms/defaults.json: today's content, straight from data/*.ts, with a label, group and description for
// every document. The admin panel seeds its content from this file. Run with `npm run cms:export`.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Read the defaults written in code, never values published from the admin (see data/cms.ts).
;(globalThis as { __cmsDefaultsOnly?: boolean }).__cmsDefaultsOnly = true

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SITE = 'brand'

type Doc = { label: string; group: string; description: string; value: unknown }

const pageNames: Record<string, string> = {
  home: 'home page',
  about: 'about',
  speaking: 'speaking',
  consulting: 'consulting',
  'corporate-training': 'corporate training',
  course: 'course page',
}

async function main() {
  const company = await import('../data/company')
  const site = await import('../data/site')
  const community = await import('../data/community')
  const faq = await import('../data/faq')
  const testimonials = await import('../data/testimonials')
  const speaking = await import('../data/speaking')
  const consulting = await import('../data/consulting')
  const journey = await import('../data/journey')
  const programs = await import('../data/programs')
  const caseStudies = await import('../data/caseStudies')
  const insights = await import('../data/insights')
  const articles = await import('../data/articles')
  const courses = await import('../data/courses')
  const clients = await import('../data/clients')
  const { layoutSections } = await import('../data/layouts')
  const legal = await import('../data/legal')

  const documents: Record<string, Doc> = {
    company: { label: 'Company facts', group: 'Company', description: 'Name, signature, about, approach, mission, vision, closing line, phone, email, WhatsApp and Instagram. Every fact needs a source in the company profile.', value: company.company },
    founderCredentials: { label: 'Founder credentials', group: 'Company', description: 'The short credential list under the founder introduction.', value: company.founderCredentials },
    proofStats: { label: 'Proof figures', group: 'Home page', description: 'Headline numbers with their source. The first three also form the one-line proof summary, so keep at least three, in that order.', value: company.proofStats },
    keynoteStat: { label: 'Keynote figure', group: 'Speaking', description: 'The keynote count used on the speaking page.', value: company.keynoteStat },
    socials: { label: 'Social profiles', group: 'Contact & social', description: 'Social links in the footer and structured data.', value: company.socials },
    navLinks: { label: 'Navigation', group: 'Navigation', description: 'Header and menu links. to must be an existing page or anchor.', value: company.navLinks },
    previewNotice: { label: 'Preview notice', group: 'Site settings', description: 'The banner shown while the site is in preview. Set show to false to hide it.', value: site.previewNotice },
    legalTerms: { label: 'Terms and conditions', group: 'Policies', description: 'The /terms page. Each body line is a paragraph; start a line with "- " to make a bullet. Change updated (YYYY-MM-DD) when the meaning changes. Have changes checked before publishing: these are the legal terms of the site.', value: legal.termsOfUse },
    legalRefund: { label: 'Refund and cancellation policy', group: 'Policies', description: 'The /refund-policy page, linked from every checkout. Each body line is a paragraph; start a line with "- " to make a bullet. Change updated (YYYY-MM-DD) when the meaning changes. Have changes checked before publishing: these are the legal terms of the site.', value: legal.refundPolicy },
    legalPrivacy: { label: 'Privacy policy', group: 'Policies', description: 'The /privacy-policy page. Keep the list of service providers and cookies true to what the site uses. Each body line is a paragraph; start a line with "- " to make a bullet. Change updated (YYYY-MM-DD) when the meaning changes. Have changes checked before publishing: these are the legal terms of the site.', value: legal.privacyPolicy },
    legalDelivery: { label: 'Delivery policy', group: 'Policies', description: 'The /delivery-policy page (payment providers ask for one). Each body line is a paragraph; start a line with "- " to make a bullet. Change updated (YYYY-MM-DD) when the meaning changes. Have changes checked before publishing: these are the legal terms of the site.', value: legal.deliveryPolicy },
    statusBar: { label: 'Status bar (top of every page)', group: 'Site settings', description: 'The thin bar above the navigation for what is happening right now. show turns it on or off. message is the text (keep it short and true); mobileMessage is the shorter line phones show, as a link to linkUrl (about 40 characters). linkLabel and linkUrl add a link (a page like /courses, or a full URL); leave linkLabel empty for none. tone is blue, black or amber. live adds a pulsing green dot. startsAt and endsAt (e.g. 2027-01-11T23:59:00+05:30, or empty) limit when it shows. dismissible lets visitors close it; change key to show a new message to people who closed the old one.', value: site.statusBar },
    festiveTheme: { label: 'Festive theme', group: 'Site settings', description: 'A seasonal theme, active only between startsAt and endsAt (ISO times with offset).', value: site.festiveTheme },
    communityChannels: { label: 'Community channels', group: 'About', description: 'The "Beyond the boardroom" list on the about page.', value: community.communityChannels },
    faqs: { label: 'Questions and answers', group: 'FAQ', description: 'Buyer questions. The home page and corporate training page pick some by their exact question text.', value: faq.faqs },
    testimonials: { label: 'Testimonials', group: 'Home page', description: 'Quotes reproduced verbatim. avatar is an image name from the image manifest; leave it out to show initials.', value: testimonials.testimonials },
    keynotes: { label: 'Keynote topics', group: 'Speaking', description: 'Topics on the speaking page. deliveredAt names only documented engagements.', value: speaking.keynotes },
    engagements: { label: 'Speaking engagements', group: 'Speaking', description: 'The "Where Tarun has spoken and taught" list.', value: speaking.engagements },
    speakingFormats: { label: 'Speaking formats', group: 'Speaking', description: 'Keynote, masterclass and workshop descriptions.', value: speaking.speakingFormats },
    consultingAreas: { label: 'Consulting areas', group: 'Consulting', description: 'Areas on the consulting page. group is "Growth & brand" or "AI"; evidence links only to a documented case study.', value: consulting.consultingAreas },
    consultationProcess: { label: 'Consulting process', group: 'Consulting', description: 'The four-step process on the consulting page.', value: consulting.consultationProcess },
    engagementModes: { label: 'Engagement types', group: 'Consulting', description: 'Training, advisory and AI adoption support, each with a documented example.', value: consulting.engagementModes },
    journey: { label: 'Journey timeline', group: 'About', description: 'The founder and company timeline. image is a photo name from the image manifest.', value: journey.journey },
    recognitions: { label: 'Recognition', group: 'About', description: 'Awards and features. Leave year out when no year is published.', value: journey.recognitions },
    programs: { label: 'Programs', group: 'Programs', description: 'Flagship programs, verbatim from the company profile. category must be one of the program categories; caseStudies lists case study slugs.', value: programs.programs },
    programCategories: { label: 'Program categories', group: 'Programs', description: 'The filter categories on the programs page.', value: programs.programCategories },
    trainingTopics: { label: 'Training topics', group: 'Programs', description: 'The "We can train on" list.', value: programs.trainingTopics },
    customModuleAreas: { label: 'Custom module areas', group: 'Programs', description: 'Areas available as custom modules.', value: programs.customModuleAreas },
    deliveryTerms: { label: 'Delivery terms', group: 'Programs', description: 'Duration range, basis, formats and the note that applies to every program.', value: programs.deliveryTerms },
    trainingAreas: { label: 'Training areas', group: 'Programs', description: 'The "What we train on" list.', value: programs.trainingAreas },
    caseStudies: { label: 'Case studies', group: 'Case studies', description: 'Case studies from the company profile. figures and reported are the profile’s own statements, shown as reported.', value: caseStudies.caseStudies },
    insightTopics: { label: 'Insight topics', group: 'Insights', description: 'The topic filters on the insights page.', value: insights.insightTopics },
    insights: { label: 'Insight cards', group: 'Insights', description: 'Article cards. slug must match an article.', value: insights.insights },
    articles: { label: 'Articles', group: 'Insights', description: 'Full text of the articles from tarunmakhija.in. Change wording only with the owner’s approval.', value: articles.articles },
    rmdm: { label: 'Roadmap to Digital Marketing course', group: 'Courses', description: 'Everything on the course page: summary, audiences, stages, pricing, FAQ, mentors and testimonials. Mentor and alumni photos are found by name in public/images/rmdm.', value: courses.rmdm },
    rmdmCohort: { label: 'Current batch (seats, deadline)', group: 'Courses', description: 'The live batch status on the course page. Update seatsTaken and scholarshipsLeft as people enrol. Dates as YYYY-MM-DD in IST; applyBy may add a time (YYYY-MM-DDTHH:mm). Leave a value empty (or null) to hide it: never enter a number that is not true.', value: courses.rmdmCohort },
    pbc: { label: 'Personal Branding & Content Creation 101', group: 'Courses', description: 'The course both Personal Branding pages share: hero line, audience, outcomes, what you will work on, start date (startDate as YYYY-MM-DD, IST), schedule, the week-by-week curriculum, seats and what is included. Shared by both Personal Branding courses; prices are in the Personal Branding courses and prices item. Match the live Topmate listing.', value: courses.pbc },
    pbcPage: { label: 'Personal Branding page copy (fit, FAQ, reviews)', group: 'Courses', description: 'Extra copy on both Personal Branding pages: who it is and is not for, questions and answers, and quotes. Only lines from the Topmate listings, Tarun, or the course facts; no guarantees, bonuses or refund terms beyond the published policy.', value: courses.pbcPage },
    pbcPlans: { label: 'Personal Branding courses and prices', group: 'Courses', description: 'The two Personal Branding courses: the live cohort (/courses/personal-branding) and live cohort + mentorship (/courses/personal-branding-mentorship). price and was (the struck-through price) as shown, e.g. "₹14,999"; was must be a real earlier or list price, or empty. checkoutUrl is the Topmate page used until online payment is switched on. Keep id and slug unchanged.', value: courses.pbcPlans },
    pbcCoupons: { label: 'Personal Branding coupon codes', group: 'Courses', description: 'Public codes, one row each (e.g. for a masterclass audience). code is what buyers type (any case works); price is what they pay with it (e.g. "₹12,000"); label describes the discount (e.g. "20% off"); plan is "standard" (Personal Branding) or "premium" (with mentorship); set active to false to switch a code off. Codes are checked on the server and never shown on the site. Personal one-person codes live under Coupons in the sidebar.', value: courses.pbcCouponList },
    sectors: { label: 'Client sectors', group: 'Clients', description: 'Industry groups used to filter client logos. Each client names one sector id.', value: clients.sectors },
    clients: { label: 'Clients', group: 'Clients', description: 'The approved client list and logos. Names and sectors exactly as supplied by the owner.', value: clients.clients },
  }

  for (const [page, sections] of Object.entries(layoutSections)) {
    const labels = sections.map((section) => `${section.id}: ${section.label}`).join('; ')
    documents[`layout.${page}`] = {
      label: `Sections: ${pageNames[page] ?? page}`,
      group: 'Page layout',
      description: `Order and visibility of the page sections. Sections: ${labels}.`,
      value: sections.map((section) => ({ id: section.id, visible: true })),
    }
  }

  // Every cmsDoc key used in data/*.ts must be exported here.
  const used = new Set<string>()
  for (const file of readdirSync(join(root, 'data')).filter((name) => name.endsWith('.ts'))) {
    for (const match of readFileSync(join(root, 'data', file), 'utf8').matchAll(/cmsDoc\('([^']+)'/g)) used.add(match[1])
  }
  const missing = [...used].filter((key) => !documents[key])
  if (missing.length) throw new Error(`cms-export: no entry for ${missing.join(', ')}`)

  mkdirSync(join(root, 'cms'), { recursive: true })
  writeFileSync(join(root, 'cms', 'defaults.json'), `${JSON.stringify({ site: SITE, documents }, null, 2)}\n`)
  console.log(`cms-export: wrote cms/defaults.json with ${Object.keys(documents).length} documents`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
