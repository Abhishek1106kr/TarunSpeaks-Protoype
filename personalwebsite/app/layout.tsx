import { GoogleAnalytics, GoogleTagManager } from '@next/third-parties/google'
import type { Metadata, Viewport } from 'next'
import { DM_Sans, Poppins } from 'next/font/google'
import { pageMetadata, siteUrl } from '../data/seo'
import './globals.css'

// The TarunSpeaks brand faces, matching the company site.
const primary = Poppins({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-poppins', display: 'swap' })
const secondary = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans', display: 'swap' })

export const metadata: Metadata = {
  ...pageMetadata('/'),
  // The canonical address belongs to each page, never to every route.
  alternates: undefined,
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  authors: [{ name: 'Tarun Makhija' }],
}

// Analytics loads only when an ID is set, so local and preview builds send nothing.
// NEXT_PUBLIC_GTM_ID (GTM-XXXXXXX): Google Tag Manager; the GA4 tag and conversions are configured inside GTM.
// NEXT_PUBLIC_GA_ID (G-XXXXXXX): GA4 directly, used only when there is no GTM container (never both, to avoid double counting).
// On the live site (Vercel production) it defaults to the TarunSpeaks container, which sends to the same GA4 property
// as tarunspeaks.in; split the two sites in reports by Hostname. Local and preview builds send nothing.
const gtmId = process.env.NEXT_PUBLIC_GTM_ID?.trim() || (process.env.VERCEL_ENV === 'production' ? 'GTM-WF6G4DWS' : undefined)
const gaId = gtmId ? undefined : process.env.NEXT_PUBLIC_GA_ID?.trim()

export const viewport: Viewport = { themeColor: '#f5f7fb' }

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${primary.variable} ${secondary.variable}`}>
      <body>{children}</body>
      {gtmId ? <GoogleTagManager gtmId={gtmId} /> : null}
      {gaId ? <GoogleAnalytics gaId={gaId} /> : null}
    </html>
  )
}
