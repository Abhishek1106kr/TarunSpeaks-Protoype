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

export const viewport: Viewport = { themeColor: '#f5f7fb' }

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${primary.variable} ${secondary.variable}`}>
      <body>{children}</body>
    </html>
  )
}
