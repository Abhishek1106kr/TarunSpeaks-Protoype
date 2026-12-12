import type { Metadata } from 'next'
import { contact, recognitions, socials, topics } from './content'
import { pages, type PagePath } from './nav'
import { cmsDoc } from './cms'

// The portfolio has no domain yet. Set NEXT_PUBLIC_SITE_URL to it. Until then a Vercel production
// build uses the project's own address. With neither, no canonical address is claimed.
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || (vercelHost ? `https://${vercelHost}` : '')).replace(/\/+$/, '')
// Preview deployments must not compete with the real site in search results.
export const isPreview = process.env.VERCEL_ENV === 'preview'

export const absolute = (path: string) => `${siteUrl}${path === '/' ? '' : path}`

export const seo: Record<PagePath, { title: string; description: string }> = cmsDoc('seo', {
  '/': {
    title: 'Tarun Makhija: trainer, speaker and consultant',
    description: 'Tarun Makhija, founder of TarunSpeaks, is a trainer, speaker and consultant on branding, digital marketing and AI adoption. Invite Tarun to speak.',
  },
  '/hall-of-fame': {
    title: 'Hall of fame: Tarun Makhija, speaker and trainer',
    description: 'Recognition, stages and session rooms from the work of speaker and trainer Tarun Makhija, in photographs and video.',
  },
})

// A page that sets openGraph replaces the whole inherited object, so the share image is named here.
const image = { url: '/opengraph-image.jpg', width: 1200, height: 630, alt: 'Tarun Makhija, trainer, speaker and consultant, smiling in a blue jacket' }

export function pageMetadata(path: PagePath): Metadata {
  const { title, description } = seo[path]
  return {
    title,
    description,
    alternates: siteUrl ? { canonical: absolute(path) } : undefined,
    openGraph: { type: 'website', locale: 'en_IN', siteName: 'Tarun Makhija', title, description, url: siteUrl ? absolute(path) : undefined, images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  }
}

// Structured data for search engines. Only facts that the pages themselves show.
export function structuredData(path: PagePath) {
  const page = pages.find((item) => item.path === path)!
  const id = (name: string) => `${siteUrl}/#${name}`
  const person = {
    '@type': 'Person',
    '@id': id('person'),
    name: 'Tarun Makhija',
    jobTitle: 'Chief Educator and Founder',
    description: seo['/'].description,
    ...(siteUrl && { url: absolute('/'), image: `${siteUrl}/images/photo-founder-blue.webp` }),
    worksFor: { '@type': 'Organization', name: 'TarunSpeaks', url: contact.companySite },
    sameAs: socials.map((social) => social.href),
    knowsAbout: topics.map((topic) => topic.title),
    award: recognitions.map((item) => [item.title, item.year].filter(Boolean).join(', ')),
  }
  const graph: object[] = [person]
  if (siteUrl) {
    graph.push(
      { '@type': 'WebSite', '@id': id('website'), url: absolute('/'), name: 'Tarun Makhija', inLanguage: 'en-IN', publisher: { '@id': id('person') } },
      {
        '@type': path === '/' ? 'ProfilePage' : 'CollectionPage',
        url: absolute(path),
        name: seo[path].title,
        description: seo[path].description,
        isPartOf: { '@id': id('website') },
        [path === '/' ? 'mainEntity' : 'about']: { '@id': id('person') },
      },
    )
    if (path !== '/') {
      graph.push({ '@type': 'BreadcrumbList', itemListElement: [pages[0], page].map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.label, item: absolute(item.path) })) })
    }
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}
