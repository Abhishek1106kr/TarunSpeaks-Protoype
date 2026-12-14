import { LegalPage } from '../../components/blocks/LegalPage'
import { termsOfUse } from '../../data/legal'
import { pageMetadata } from '../../lib/seo'

export const metadata = pageMetadata({ title: termsOfUse.title, description: termsOfUse.summary, path: '/terms' })

export default function Page() {
  return <LegalPage doc={termsOfUse} path="/terms" />
}
