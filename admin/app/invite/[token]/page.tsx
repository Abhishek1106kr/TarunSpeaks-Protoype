import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { CircleAlert } from 'lucide-react'
import { getValidInvite } from '@/lib/invites'
import { InviteForm } from './InviteForm'

export const metadata: Metadata = { title: 'Set up your account', robots: { index: false, follow: false } }

const expires = (d: Date) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata' }).format(d)

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const invite = await getValidInvite(token)
  return (
    <div className="auth-split">
      <div className="auth-photo">
        {/* Company profile p.2: Tarun on stage. Neutral caption only, the photo is reused across client pages. */}
        <Image src="/brand/about-stage.webp" alt="Tarun Makhija speaking to a room of professionals" fill sizes="55vw" preload />
        <div className="auth-photo-logo">
          <Image className="logo" src="/brand/tarunspeaks-logo.webp" alt="TarunSpeaks" width={235} height={37} />
        </div>
        <p className="auth-photo-line">Every enquiry, invitation and follow-up for the team, in one place.</p>
      </div>
      <main className="auth-form">
        <div className="auth-card">
          <Image className="logo" src="/brand/tarunspeaks-logo.webp" alt="TarunSpeaks" width={235} height={37} />
          {invite ? (
            <>
              <div>
                <h1>Set up your account</h1>
                <p className="muted">
                  Welcome, {invite.name}. Choose a password for <strong className="auth-email">{invite.email}</strong>. You join as {invite.role === 'admin' ? 'an admin' : 'staff'}.
                </p>
              </div>
              <InviteForm token={token} />
              <p className="meta">This link works once and expires on {expires(invite.expiresAt)}.</p>
            </>
          ) : (
            <>
              <div>
                <h1>This link no longer works</h1>
              </div>
              <p className="alert" role="alert">
                <CircleAlert className="icon" aria-hidden="true" />
                This link has expired, was already used or was withdrawn. Ask an admin for a new one.
              </p>
              <Link className="btn btn-quiet" href="/login">
                Go to sign in
              </Link>
            </>
          )}
        </div>
      </main>
    </div>
  )
}
