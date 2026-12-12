// What the panel knows about the two public sites. Client and server safe.

export type SiteSlug = 'brand' | 'portfolio'
export const siteSlugs: SiteSlug[] = ['brand', 'portfolio']
export const isSiteSlug = (v: string): v is SiteSlug => v === 'brand' || v === 'portfolio'

export const siteInfo: Record<SiteSlug, { name: string; domain: string; url: string; role: string }> = {
  brand: { name: 'TarunSpeaks', domain: 'tarunspeaks.in', url: 'https://tarunspeaks.in', role: 'Company site' },
  portfolio: { name: 'Tarun Makhija', domain: 'tarunmakhija.in', url: 'https://tarunmakhija.in', role: 'Personal portfolio' },
}

// Image previews load from the live site. If a picture is not there yet the preview hides and the path text stays.
export const imageBaseFor = (site: SiteSlug): string | null => siteInfo[site].url

export const docHref = (site: string, key: string) => `/website/${site}/${encodeURIComponent(key)}`

// Route params usually arrive decoded already; decode again only when it is safe.
export function safeDecode(v: string) {
  try {
    return decodeURIComponent(v)
  } catch {
    return v
  }
}
