'use client'

import Link from 'next/link'
import { CircleAlert, RotateCw } from 'lucide-react'

export default function WebsiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="page">
      <div className="state-screen" role="alert">
        <CircleAlert className="icon state-icon" aria-hidden="true" />
        <h1>The website content could not load</h1>
        <p>
          Usually the database is unreachable or the content tables are missing. Run <code>npm run db:migrate</code> and <code>npm run cms:seed</code> in the admin folder, then try again.
        </p>
        {error.digest ? <p className="meta">Reference {error.digest}</p> : null}
        <div className="state-actions">
          <button type="button" className="btn btn-primary" onClick={reset}>
            <RotateCw className="icon" aria-hidden="true" />
            Try again
          </button>
          <Link className="btn btn-quiet" href="/">
            Go home
          </Link>
        </div>
      </div>
    </div>
  )
}
