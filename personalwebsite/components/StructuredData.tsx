import { structuredData } from '../data/seo'
import type { PagePath } from '../data/nav'

export function StructuredData({ path }: { path: PagePath }) {
  // "<" is escaped so that no value can close the script element.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(path)).replace(/</g, '\\u003c') }} />
}
