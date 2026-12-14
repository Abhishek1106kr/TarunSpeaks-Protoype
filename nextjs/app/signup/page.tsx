import type { Metadata } from 'next'
import Link from 'next/link'
import { AuthForm } from '../../components/auth/AuthForm'
import { AuthShell } from '../../components/auth/AuthShell'
import { pageMetadata } from '../../lib/seo'
import { safeNext, signUp } from '../auth/actions'

export const metadata: Metadata = { ...pageMetadata({ title: 'Create an account', description: 'Create your TarunSpeaks account.', path: '/signup' }), robots: { index: false, follow: true } }

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams
  const next = await safeNext(sp.next)
  const q = next !== '/account' ? `?next=${encodeURIComponent(next)}` : ''
  return (
    <AuthShell title="Create your account." lead="Book courses in fewer steps and keep your booking details in one place." google="Sign up with Google" next={next}>
      <AuthForm
        action={signUp}
        next={next}
        submit="Create account"
        fields={[
          { name: 'name', label: 'Full name', autoComplete: 'name' },
          { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
          { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters, with letters and numbers.' },
        ]}
        footer={<p className="text-[0.95rem]">Already have an account? <Link href={`/login${q}`} className="font-semibold underline decoration-brand-bright underline-offset-4">Sign in</Link></p>}
      />
    </AuthShell>
  )
}
