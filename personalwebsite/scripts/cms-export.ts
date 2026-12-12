// Writes cms/defaults.json: today's content, straight from data/*.ts, with a label, group and description for
// every document. The admin panel seeds its content from this file. Run with `npm run cms:export`.
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Read the defaults written in code, never values published from the admin (see data/cms.ts).
;(globalThis as { __cmsDefaultsOnly?: boolean }).__cmsDefaultsOnly = true

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SITE = 'portfolio'

type Doc = { label: string; group: string; description: string; value: unknown }

async function main() {
  const content = await import('../data/content')
  const hall = await import('../data/hall')
  const nav = await import('../data/nav')
  const seo = await import('../data/seo')
  const clients = await import('../data/clients')
  const { layoutSections } = await import('../data/layouts')

  const documents: Record<string, Doc> = {
    contact: { label: 'Contact details', group: 'Contact & social', description: 'Email, phone, the company site link and the Topmate booking link. The "Book a call" option appears only when booking is set.', value: content.contact },
    socials: { label: 'Social profiles', group: 'Contact & social', description: 'Social links shown in the footer and listed for search engines.', value: content.socials },
    stats: { label: 'Numbers', group: 'Home page', description: 'The experience figures under the hero, also on the hall of fame page.', value: content.stats },
    topics: { label: 'Speaking topics', group: 'Speaking', description: 'The "What I talk about" list. deliveredAt names only documented engagements.', value: content.topics },
    formats: { label: 'Session formats', group: 'Speaking', description: 'Keynote, masterclass and workshop, shown under the topics.', value: content.formats },
    story: { label: 'Story timeline', group: 'Home page', description: 'The chapters of "From writing code to holding a room". A chapter with href links to that address.', value: content.story },
    recognitions: { label: 'Recognition', group: 'Recognition', description: 'Awards and features, on the home page and the hall of fame. Leave year empty when no year is published.', value: content.recognitions },
    testimonials: { label: 'Testimonials', group: 'Home page', description: 'The "In their words" quotes, reproduced verbatim. avatar is an image path under /images; leave it out to show initials.', value: content.testimonials },
    advisory: { label: 'Consulting areas', group: 'Home page', description: 'The list in "Work with me, one table at a time".', value: content.advisory },
    sectors: { label: 'Client sectors', group: 'Clients', description: 'The industry groups used to filter the client logos. Each client names one sector id.', value: clients.sectors },
    clients: { label: 'Clients', group: 'Clients', description: 'Organisations and their logos, copied from the company site. curated marks the default mixed view.', value: clients.clients },
    hallGroups: { label: 'Photo wall groups', group: 'Hall of fame', description: 'The filters of the photo wall. Each photograph names one group id.', value: hall.groups },
    hallPhotos: { label: 'Photo wall', group: 'Hall of fame', description: 'Photographs on the hall of fame page, in order. Name a client in a caption only when the photo belongs to that client alone.', value: hall.wall },
    pages: { label: 'Navigation', group: 'Navigation', description: 'Pages and the section links in the header, phone menu and footer. path must stay one of the existing pages.', value: nav.pages },
    invite: { label: 'Main action', group: 'Navigation', description: 'The "Invite me" link shown on every page. id is the section it scrolls to.', value: nav.invite },
    seo: { label: 'Page titles and descriptions', group: 'SEO', description: 'Search and share title and description for each page.', value: seo.seo },
  }

  for (const [page, sections] of Object.entries(layoutSections)) {
    const labels = sections.map((section) => `${section.id}: ${section.label}`).join('; ')
    documents[`layout.${page}`] = {
      label: `Sections: ${page === 'home' ? 'home page' : page.replace(/-/g, ' ')}`,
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
