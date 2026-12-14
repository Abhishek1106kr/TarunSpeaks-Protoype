import type { Metadata } from 'next'
import Link from 'next/link'
import { AuthForm } from '../../components/auth/AuthForm'
import { AuthShell } from '../../components/auth/AuthShell'
import { pageMetadata } from '../../lib/seo'
import { safeNext, signIn } from '../auth/actions'

export const metadata: Metadata = { ...pageMetadata({ title: 'Sign in', description: 'Sign in to your TarunSpeaks account.', path: '/login' }), robots: { index: false, follow: true } }

const errors: Record<string, string> = {
  link: 'That link has expired or was already used. Sign in, or ask for a new one.',
  google: 'Google sign-in did not complete. Please try again.',
  off: 'Accounts are not switched on yet.',
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams
  const next = await safeNext(sp.next)
  const q = next !== '/account' ? `?next=${encodeURIComponent(next)}` : ''
  return (
    <AuthShell title="Welcome back." lead="Sign in to see your courses and book faster." google="Continue with Google" next={next} alert={sp.error ? errors[sp.error] : undefined}>
      <AuthForm
        action={signIn}
        next={next}
        submit="Sign in"
        fields={[
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
          { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
        ]}
        footer={
          <div className="flex flex-wrap justify-between gap-3 text-[0.95rem]">
            <Link href="/forgot-password" className="inline-flex min-h-11 items-center underline decoration-brand-bright underline-offset-4">Forgot your password?</Link>
            <p className="inline-flex min-h-11 items-center">New here?&nbsp;<Link href={`/signup${q}`} className="font-semibold underline decoration-brand-bright underline-offset-4">Create an account</Link></p>
          </div>
        }
      />
    </AuthShell>
  )
}
