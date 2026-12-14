import type { Metadata } from 'next'
import Link from 'next/link'
import { AuthForm } from '../../components/auth/AuthForm'
import { AuthShell } from '../../components/auth/AuthShell'
import { pageMetadata } from '../../lib/seo'
import { sendReset } from '../auth/actions'

export const metadata: Metadata = { ...pageMetadata({ title: 'Reset your password', description: 'Reset your TarunSpeaks account password.', path: '/forgot-password' }), robots: { index: false, follow: true } }

export default function Page() {
  return (
    <AuthShell title="Reset your password." lead="Enter your email and we will send you a link to choose a new one.">
      <AuthForm action={sendReset} submit="Send reset link" fields={[{ name: 'email', label: 'Email', type: 'email', autoComplete: 'email' }]} footer={<Link href="/login" className="inline-flex min-h-11 items-center text-[0.95rem] underline decoration-brand-bright underline-offset-4">Back to sign in</Link>} />
    </AuthShell>
  )
}
