import type { Metadata } from 'next'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth'
import { LoginForm } from './LoginForm'

// Shown in turn on the right-hand panel. Replace or add files in public/brand/login/ and list them here.
// Figures from nextjs/data/company.ts (proofStats: owner-confirmed Oct 2026, and profile p.8).
const proof = [
  { value: '30,000+', label: 'people trained' },
  { value: '2,700+', label: 'sessions' },
  { value: '300+', label: 'brands' },
]

const loginPhotos = [
  '/brand/login/motilal-kochi-stage.webp',
  '/brand/login/session-full-hall.webp',
  '/brand/login/godrej-tarun.webp',
  '/brand/login/motilal-stage.webp',
  '/brand/login/sophos-speaker.webp',
]

export const metadata: Metadata = { title: 'Sign in' }

const googleErrors: Record<string, string> = {
  'google-off': 'Google sign-in is not set up yet. Use your email and password.',
  'google-cancelled': 'Google sign-in was cancelled.',
  'google-failed': 'Google sign-in did not go through. Try again.',
  'google-unverified': 'That Google account has no verified email.',
  'google-no-account': 'There is no panel account for that Google email. Ask an admin to add you.',
  'google-limit': 'Too many attempts. Try again in a few minutes.',
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getCurrentUser()) redirect('/')
  const { error } = await searchParams
  return (
    <div className="login">
      <main className="login-side">
        <Image className="login-logo" src="/brand/tarunspeaks-logo.webp" alt="TarunSpeaks" width={235} height={37} preload />
        <div className="login-card">
          <LoginForm googleError={error ? googleErrors[error] : undefined} />
        </div>
        <p className="login-foot">No account yet? Ask an admin to invite you from Settings.</p>
      </main>
      <aside className="login-photo" aria-hidden="true">
        {/* Photos from the company profile (nextjs/public/images/profile). No client names on them: some are reused across client pages. */}
        {loginPhotos.map((src, i) => (
          <Image key={src} className="login-slide" style={{ '--i': i } as React.CSSProperties} src={src} alt="" fill sizes="(max-width: 960px) 0px, 50vw" preload={i === 0} />
        ))}
        <div className="login-progress">
          {loginPhotos.map((src, i) => (
            <span key={src} style={{ '--i': i } as React.CSSProperties} />
          ))}
        </div>
        <p className="login-photo-line">Every enquiry, invitation and website change for the team, in one place.</p>
        <dl className="login-proof">
          {proof.map((p) => (
            <div key={p.label}>
              <dt>{p.label}</dt>
              <dd>{p.value}</dd>
            </div>
          ))}
        </dl>
      </aside>
    </div>
  )
}
