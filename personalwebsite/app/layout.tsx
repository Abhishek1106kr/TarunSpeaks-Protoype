import type { Metadata, Viewport } from 'next'
import { DM_Sans, Poppins } from 'next/font/google'
import './globals.css'

// The TarunSpeaks brand faces, matching the company site.
const primary = Poppins({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-poppins', display: 'swap' })
const secondary = DM_Sans({ subsets: ['latin'], variable: '--font-dm-sans', display: 'swap' })

export const metadata: Metadata = {
  title: 'Tarun Makhija: trainer, speaker and consultant',
  description: 'Tarun Makhija is an IT engineer turned educator. Invite Tarun to speak, or book a consultation on branding, digital marketing and AI adoption.',
}

export const viewport: Viewport = { themeColor: '#080b10' }

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${primary.variable} ${secondary.variable}`}>
      <body>{children}</body>
    </html>
  )
}
