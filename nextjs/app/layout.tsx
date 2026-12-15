import { GoogleAnalytics, GoogleTagManager } from '@next/third-parties/google'
import type { Metadata, Viewport } from 'next'
import { Cormorant_Garamond, DM_Sans, Poppins } from 'next/font/google'
import { ConsultationPopup } from '../components/layout/ConsultationPopup'
import { ContactDock } from '../components/layout/ContactDock'
import { SiteCourseBar } from '../components/course/SiteCourseBar'
import { cohortClock, cohortFacts, formatIstDate, parseIst } from '../components/course/cohort'
import { pbc, pbcPlans, rmdm, rmdmCohort } from '../data/courses'
import { Footer } from '../components/layout/Footer'
import { Navbar } from '../components/layout/Navbar'
import { PreviewNotice } from '../components/layout/PreviewNotice'
import { StatusBar, statusBarCloseScript, statusBarScript } from '../components/layout/StatusBar'
import { GridSpotlight } from '../components/home/GridSpotlight'
import { AnalyticsListener } from '../components/motion/AnalyticsListener'
import { RevealObserver } from '../components/motion/RevealObserver'
import { JsonLd } from '../components/seo/JsonLd'
import { proofStats } from '../data/company'
import { festiveTheme } from '../data/site'
import { organizationJsonLd, personJsonLd, siteUrl, websiteJsonLd } from '../lib/seo'
import './globals.css'

// Poppins is the brand font from the company profile.
const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-poppins',
  display: 'swap',
})

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: 'variable',
  axes: ['opsz'],
  variable: '--font-dm-sans',
  display: 'swap',
})

const festiveFont = Cormorant_Garamond({
  weight: ['500'],
  style: ['italic'],
  subsets: ['latin'],
  variable: '--font-cormorant',
  display: 'swap',
  preload: false,
})

const title = 'TarunSpeaks: Corporate Training, Consulting & AI Capability Building'
const description = `TarunSpeaks is a corporate training and consulting company. Practical programs in AI, sales, marketing, personal branding and leadership, with ${proofStats[0].value.toLocaleString('en-IN')}${proofStats[0].suffix} individuals trained across ${proofStats[2].value.toLocaleString('en-IN')}${proofStats[2].suffix} brands.`

// Analytics loads only when an ID is set, so local and preview builds send nothing.
// NEXT_PUBLIC_GTM_ID (GTM-XXXXXXX): Google Tag Manager; the GA4 tag and conversions are configured inside GTM.
// NEXT_PUBLIC_GA_ID (G-XXXXXXX): GA4 directly, used only when there is no GTM container (never both, to avoid double counting).
// The TarunSpeaks container is the default on the live site only (Vercel production), so local and preview builds
// never send data. NEXT_PUBLIC_GTM_ID overrides it. Container IDs are public (they appear in the page source).
const gtmId = process.env.NEXT_PUBLIC_GTM_ID?.trim() || (process.env.VERCEL_ENV === 'production' ? 'GTM-WF6G4DWS' : undefined)
const gaId = gtmId ? undefined : process.env.NEXT_PUBLIC_GA_ID?.trim()

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: '%s | TarunSpeaks' },
  description,
  applicationName: 'TarunSpeaks',
  alternates: { canonical: '/' },
  openGraph: { title, description, type: 'website', url: '/', siteName: 'TarunSpeaks', locale: 'en_IN' },
  twitter: { card: 'summary_large_image', title, description },
  icons: { icon: '/favicon.svg' },
}

export const viewport: Viewport = { themeColor: '#080B10', colorScheme: 'dark' }

// Marks the document before first paint so scroll reveals only hide content when JS is running.
const jsFlag = "document.documentElement.classList.add('js')"
const festiveThemeScript = `var s=Date.parse(${JSON.stringify(festiveTheme.startsAt)}),e=Date.parse(${JSON.stringify(festiveTheme.endsAt)}),n=Date.now();if(n>=s&&n<e){document.documentElement.dataset.festive=${JSON.stringify(festiveTheme.name)};setTimeout(function(){delete document.documentElement.dataset.festive},Math.min(e-n,2147483647))}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${poppins.variable} ${dmSans.variable} ${festiveFont.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: jsFlag }} />
        <script dangerouslySetInnerHTML={{ __html: festiveThemeScript }} />
        {statusBarScript ? <script dangerouslySetInnerHTML={{ __html: `${statusBarScript};${statusBarCloseScript}` }} /> : null}
      </head>
      <body>
        <JsonLd data={organizationJsonLd} />
        <JsonLd data={personJsonLd} />
        <JsonLd data={websiteJsonLd} />
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:bg-brand focus:px-5 focus:py-3 focus:font-semibold">
          Skip to content
        </a>
        <StatusBar />
        <Navbar />
        <main id="main" tabIndex={-1} className="outline-none">{children}</main>
        <Footer />
        <ContactDock />
        <CourseBar />
        <PreviewNotice />
        <ConsultationPopup />
        <GridSpotlight />
        <RevealObserver />
        <AnalyticsListener />
      </body>
      {gtmId ? <GoogleTagManager gtmId={gtmId} /> : null}
      {gaId ? <GoogleAnalytics gaId={gaId} /> : null}
    </html>
  )
}

// The current course batch, promoted on every page except the course and contact pages.
function CourseBar() {
  const facts = cohortFacts(rmdmCohort)
  const pbcStart = parseIst(pbc.startDate, false)
  const sameStart = pbcStart !== null && facts.start === pbcStart
  return (
    <SiteCourseBar
      name="Three live courses with Tarun Makhija"
      short={sameStart && pbcStart ? `3 courses start ${formatIstDate(pbcStart)}` : '3 live courses'}
      detail={`Personal branding ${pbcPlans[0]?.price ?? ''} · with 1:1 mentorship ${pbcPlans[1]?.price ?? ''} · Digital marketing ${rmdm.pricing.price}`}
      startLabel={sameStart && pbcStart ? `all start ${formatIstDate(pbcStart)}` : ''}
      clock={cohortClock({ ...facts, deadline: facts.deadline, start: [pbcStart, facts.start].filter((v): v is number => v !== null).sort((x, y) => x - y)[0] ?? null })}
    />
  )
}
