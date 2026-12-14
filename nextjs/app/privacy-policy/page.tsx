import { LegalPage } from '../../components/blocks/LegalPage'
import { privacyPolicy } from '../../data/legal'
import { pageMetadata } from '../../lib/seo'

export const metadata = pageMetadata({ title: privacyPolicy.title, description: privacyPolicy.summary, path: '/privacy-policy' })

export default function Page() {
  return <LegalPage doc={privacyPolicy} path="/privacy-policy" />
}
