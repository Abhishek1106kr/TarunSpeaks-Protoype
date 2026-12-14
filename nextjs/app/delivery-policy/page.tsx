import { LegalPage } from '../../components/blocks/LegalPage'
import { deliveryPolicy } from '../../data/legal'
import { pageMetadata } from '../../lib/seo'

export const metadata = pageMetadata({ title: deliveryPolicy.title, description: deliveryPolicy.summary, path: '/delivery-policy' })

export default function Page() {
  return <LegalPage doc={deliveryPolicy} path="/delivery-policy" />
}
