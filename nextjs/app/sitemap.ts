import type { MetadataRoute } from 'next'
import { articles } from '../data/articles'
import { caseStudies } from '../data/caseStudies'
import { programs } from '../data/programs'
import { absoluteUrl } from '../lib/seo'

const routes: { path: string; priority: number; changeFrequency: 'weekly' | 'monthly' }[] = [
  { path: '/', priority: 1, changeFrequency: 'monthly' },
  { path: '/programs', priority: 0.9, changeFrequency: 'monthly' },
  { path: '/courses', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/courses/digital-marketing', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/courses/personal-branding', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/courses/personal-branding-mentorship', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/terms', priority: 0.2, changeFrequency: 'monthly' },
  { path: '/privacy-policy', priority: 0.2, changeFrequency: 'monthly' },
  { path: '/refund-policy', priority: 0.2, changeFrequency: 'monthly' },
  { path: '/delivery-policy', priority: 0.2, changeFrequency: 'monthly' },
  { path: '/corporate-training', priority: 0.9, changeFrequency: 'monthly' },
  { path: '/consulting', priority: 0.9, changeFrequency: 'monthly' },
  { path: '/case-studies', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/speaking', priority: 0.8, changeFrequency: 'monthly' },
  { path: '/about', priority: 0.7, changeFrequency: 'monthly' },
  { path: '/services', priority: 0.6, changeFrequency: 'monthly' },
  { path: '/insights', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/contact', priority: 0.7, changeFrequency: 'monthly' },
  ...programs.map((program) => ({ path: `/programs/${program.slug}`, priority: 0.8, changeFrequency: 'monthly' as const })),
  ...caseStudies.map((study) => ({ path: `/case-studies/${study.slug}`, priority: 0.7, changeFrequency: 'monthly' as const })),
]

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()
  return [
    ...routes.map(({ path, priority, changeFrequency }) => ({ url: absoluteUrl(path), lastModified, changeFrequency, priority })),
    ...articles.map((article) => ({
      url: absoluteUrl(`/insights/${article.slug}`),
      lastModified: new Date(article.modifiedAt),
      changeFrequency: 'yearly' as const,
      priority: 0.6,
    })),
  ]
}
