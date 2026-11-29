import type { MetadataRoute } from 'next'
import { pages } from '../data/nav'
import { absolute, siteUrl } from '../data/seo'

// A sitemap needs full addresses, so it stays empty until the site address is known.
export default function sitemap(): MetadataRoute.Sitemap {
  return siteUrl ? pages.map((page) => ({ url: absolute(page.path) })) : []
}
