import { cmsLayout } from './cms'

// The sections of each page, in code order. The admin panel reorders or hides them through the
// `layout.<page>` documents; ids are stable, labels are what the admin shows.
export const layoutSections = {
  home: [
    { id: 'hero', label: 'Hero' },
    { id: 'trust', label: 'Client logo strip' },
    { id: 'objectives', label: 'Objectives' },
    { id: 'whatWeDo', label: 'What we do' },
    { id: 'programs', label: 'Flagship programs' },
    { id: 'featuredCase', label: 'Featured case study' },
    { id: 'delivery', label: 'How the work runs' },
    { id: 'clients', label: 'Clients by industry' },
    { id: 'founder', label: 'Founder' },
    { id: 'testimonials', label: 'Testimonials and keynote link' },
    { id: 'faq', label: 'Questions' },
    { id: 'enquiry', label: 'Closing enquiry' },
  ],
  about: [
    { id: 'intro', label: 'Introduction' },
    { id: 'mission', label: 'Mission and vision' },
    { id: 'journey', label: 'Journey' },
    { id: 'principles', label: 'How we teach' },
    { id: 'recognition', label: 'Recognition' },
    { id: 'community', label: 'Beyond the boardroom' },
    { id: 'enquiry', label: 'Closing enquiry' },
  ],
  speaking: [
    { id: 'intro', label: 'Introduction' },
    { id: 'keynotes', label: 'Keynote topics' },
    { id: 'formats', label: 'Formats' },
    { id: 'engagements', label: 'Where Tarun has spoken' },
    { id: 'enquiry', label: 'Closing enquiry' },
  ],
  consulting: [
    { id: 'intro', label: 'Introduction' },
    { id: 'modes', label: 'Three different jobs' },
    { id: 'areas', label: 'What we consult on' },
    { id: 'process', label: 'How an engagement runs' },
    { id: 'aiCases', label: 'AI case studies' },
    { id: 'enquiry', label: 'Closing enquiry' },
  ],
  'corporate-training': [
    { id: 'intro', label: 'Introduction' },
    { id: 'areas', label: 'What we train on' },
    { id: 'formats', label: 'Formats' },
    { id: 'delivery', label: 'How the work runs' },
    { id: 'scale', label: 'Programs at scale' },
    { id: 'programs', label: 'Programs' },
    { id: 'faq', label: 'Questions' },
    { id: 'enquiry', label: 'Closing enquiry' },
  ],
  course: [
    { id: 'hero', label: 'Hero with batch status' },
    { id: 'proof', label: 'Proof figures and awards' },
    { id: 'audiences', label: 'Who it is for' },
    { id: 'mentors', label: 'Mentor wall' },
    { id: 'journey', label: 'The 90-day journey' },
    { id: 'format', label: 'Format and what you get' },
    { id: 'tools', label: 'Tools covered' },
    { id: 'alumni', label: 'Alumni voices and where they work' },
    { id: 'instructor', label: 'Meet Tarun' },
    { id: 'countdown', label: 'Countdown and seats band' },
    { id: 'pricing', label: 'Investment, seats and scholarships' },
    { id: 'faq', label: 'Questions' },
    { id: 'enquiry', label: 'Closing enquiry' },
  ],
} as const

export type LayoutPage = keyof typeof layoutSections
export type SectionId<P extends LayoutPage> = (typeof layoutSections)[P][number]['id']

// Visible section ids for a page, in the published order.
export const pageLayout = <P extends LayoutPage>(page: P): SectionId<P>[] =>
  cmsLayout(page, layoutSections[page].map((section) => section.id) as SectionId<P>[])
