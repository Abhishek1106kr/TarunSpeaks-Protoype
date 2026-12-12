'use client'

import Link from 'next/link'
import { CircleAlert, RotateCw } from 'lucide-react'

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="page">
      <div className="state-screen" role="alert">
        <CircleAlert className="icon state-icon" aria-hidden="true" />
        <h1>This page could not load</h1>
        <p>Usually the database is unreachable. Check that it is running and that DATABASE_URL is right, then try again.</p>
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
