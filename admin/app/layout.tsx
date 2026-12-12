import type { Metadata, Viewport } from 'next'
import { DM_Sans, Poppins } from 'next/font/google'
import './globals.css'
import './agents.css'

const poppins = Poppins({ subsets: ['latin'], weight: ['600'], variable: '--font-poppins', display: 'swap' })
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-dm-sans', display: 'swap' })

export const metadata: Metadata = {
  title: { default: 'TarunSpeaks admin', template: '%s | TarunSpeaks admin' },
  description: 'Enquiries, pipeline, knowledge base and agent access for the TarunSpeaks team.',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = { themeColor: '#080B10', colorScheme: 'dark' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-GB" className={`${poppins.variable} ${dmSans.variable}`}>
      <body>{children}</body>
    </html>
  )
}
