'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { UserRound } from 'lucide-react'
import { browserClient } from '../../lib/supabase/client'

// Header link: "Sign in" or the visitor's account. Reads the session in the browser so every page stays static.
export function AccountLink({ className = '', onNavigate }: { className?: string; onNavigate?: () => void }) {
  const [state, setState] = useState<'unknown' | 'in' | 'out'>('unknown')
  useEffect(() => {
    const sb = browserClient()
    if (!sb) return
    sb.auth.getSession().then(({ data }) => setState(data.session ? 'in' : 'out'))
    const { data } = sb.auth.onAuthStateChange((_e, session) => setState(session ? 'in' : 'out'))
    return () => data.subscription.unsubscribe()
  }, [])
  if (state === 'unknown') return null
  return (
    <Link href={state === 'in' ? '/account' : '/login'} onClick={onNavigate} className={`inline-flex min-h-11 items-center gap-2 font-semibold hover:text-brand-text ${className}`}>
      <UserRound aria-hidden="true" className="size-5" />
      {state === 'in' ? 'Account' : 'Sign in'}
    </Link>
  )
}
