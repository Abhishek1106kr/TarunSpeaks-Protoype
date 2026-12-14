import type { Metadata } from 'next'
import Link from 'next/link'
import { AuthForm } from '../../../components/auth/AuthForm'
import { updatePassword } from '../../auth/actions'

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false, follow: false } }

// Reached from the reset email (via /auth/callback, which signs the visitor in) or from the account page.
export default function Page() {
  return (
    <section aria-labelledby="pw-title" className="pt-[4.5rem]">
      <div className="container-x max-w-xl py-12 lg:py-16">
        <h1 id="pw-title" className="t-h2">Choose a new password.</h1>
        <div className="mt-8"><AuthForm action={updatePassword} submit="Save password" fields={[{ name: 'password', label: 'New password', type: 'password', autoComplete: 'new-password', hint: 'At least 8 characters, with letters and numbers.' }]} footer={<Link href="/account" className="inline-flex min-h-11 items-center text-[0.95rem] underline decoration-brand-bright underline-offset-4">Back to your account</Link>} /></div>
      </div>
    </section>
  )
}
