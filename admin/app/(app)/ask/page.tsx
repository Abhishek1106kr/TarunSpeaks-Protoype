import type { Metadata } from 'next'
import Link from 'next/link'
import { Info } from 'lucide-react'
import { askEnabled } from '@/lib/ask'
import { requireUser } from '@/lib/auth'
import { AskForm } from './AskForm'

export const metadata: Metadata = { title: 'Ask' }

export default async function AskPage() {
  await requireUser()
  const enabled = askEnabled()
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Ask</h1>
          <p>Questions answered from the knowledge base only, with the sources cited. If the sources do not say, the answer says so.</p>
        </div>
      </div>
      {enabled ? (
        <AskForm />
      ) : (
        <p className="d3-quiet-note">
          <Info className="icon-sm" aria-hidden="true" />
          <span>
            <strong>Ask is not set up.</strong> It answers with the Claude API, so it needs <code>ANTHROPIC_API_KEY</code> in this panel&apos;s environment and a restart. Until then, <Link href="/knowledge">search the knowledge base</Link> directly.
          </span>
        </p>
      )}
    </div>
  )
}
