import { cmsLayout } from './cms'

// The sections of each page, in code order. The admin panel reorders or hides them through the
// `layout.<page>` documents; ids are stable, labels are what the admin shows.
export const layoutSections = {
  home: [
    { id: 'hero', label: 'Hero' },
    { id: 'proof', label: 'Numbers' },
    { id: 'company', label: 'TarunSpeaks feature' },
    { id: 'room', label: 'Full-width photo' },
    { id: 'clients', label: 'Clients' },
    { id: 'topics', label: 'Topics and formats' },
    { id: 'stage', label: 'On stage (videos and gallery)' },
    { id: 'story', label: 'Story' },
    { id: 'honours', label: 'Recognition' },
    { id: 'words', label: 'Testimonials' },
    { id: 'consulting', label: 'Consulting' },
    { id: 'invite', label: 'Invite form' },
  ],
  'hall-of-fame': [
    { id: 'hero', label: 'Hero mosaic' },
    { id: 'proof', label: 'Numbers' },
    { id: 'honours', label: 'Recognition' },
    { id: 'moments', label: 'Big photographs' },
    { id: 'films', label: 'Videos' },
    { id: 'wall', label: 'Photo wall' },
    { id: 'next', label: 'Closing invitation' },
  ],
} as const

export type LayoutPage = keyof typeof layoutSections
export type SectionId<P extends LayoutPage> = (typeof layoutSections)[P][number]['id']

// Visible section ids for a page, in the published order.
export const pageLayout = <P extends LayoutPage>(page: P): SectionId<P>[] =>
  cmsLayout(page, layoutSections[page].map((section) => section.id) as SectionId<P>[])
