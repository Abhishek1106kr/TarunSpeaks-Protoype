import { LegalPage } from '../../components/blocks/LegalPage'
import { refundPolicy } from '../../data/legal'
import { pageMetadata } from '../../lib/seo'

export const metadata = pageMetadata({ title: refundPolicy.title, description: refundPolicy.summary, path: '/refund-policy' })

export default function Page() {
  return <LegalPage doc={refundPolicy} path="/refund-policy" />
}
