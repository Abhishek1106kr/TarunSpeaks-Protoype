import type { MetadataRoute } from 'next'
import { isPreview, siteUrl } from '../data/seo'

export default function robots(): MetadataRoute.Robots {
  if (isPreview) return { rules: { userAgent: '*', disallow: '/' } }
  return { rules: { userAgent: '*', allow: '/' }, sitemap: siteUrl ? `${siteUrl}/sitemap.xml` : undefined }
}
