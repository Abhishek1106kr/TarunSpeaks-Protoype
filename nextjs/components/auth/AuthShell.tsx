import Image from 'next/image'
import Link from 'next/link'
import { signInWithGoogle } from '../../app/auth/actions'
import { authConfigured } from '../../lib/supabase/config'

// Two-column frame for the account pages: the form on the left, a photo of a live session on the right.
export function AuthShell({ title, lead, children, google, next = '', alert }: { title: string; lead: string; children: React.ReactNode; google?: string; next?: string; alert?: string }) {
  const on = authConfigured()
  return (
    <section aria-labelledby="auth-title" className="pt-[4.5rem]">
      <div className="container-x grid gap-10 py-12 lg:grid-cols-12 lg:py-16">
        <div className="lg:col-span-5">
          <h1 id="auth-title" className="t-h2">{title}</h1>
          <p className="t-lead mt-3">{lead}</p>
          {!on ? <p role="status" className="mt-6 rounded-[0.3rem] border border-line bg-canvas-2 px-4 py-3 text-[0.95rem]">Accounts are being switched on. You can still <Link href="/courses" className="underline decoration-brand-bright underline-offset-4">book a course</Link> without one.</p> : null}
          {alert ? <p role="alert" className="mt-6 rounded-[0.3rem] border border-red-400/50 bg-red-500/10 px-4 py-3 text-[0.95rem]">{alert}</p> : null}
          {google && on ? (
            <form action={signInWithGoogle} className="mt-8">
              <input type="hidden" name="next" value={next} />
              <button type="submit" className="inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-[0.3rem] border border-line bg-white px-6 font-semibold text-[#1f1f1f] hover:bg-white/90">
                <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
                {google}
              </button>
              <p className="my-6 flex items-center gap-4 text-[0.85rem] text-fg-2"><span className="h-px flex-1 bg-line" />or with email<span className="h-px flex-1 bg-line" /></p>
            </form>
          ) : <div className="mt-8" />}
          {children}
        </div>
        <div className="relative hidden overflow-hidden rounded-[0.4rem] lg:col-span-6 lg:col-start-7 lg:block lg:min-h-[36rem]">
          <Image src="/images/rmdm/tarun/classroom-teaching.webp" alt="" fill sizes="40rem" className="object-cover object-[50%_35%]" />
          <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-canvas/90 to-transparent px-6 pb-5 pt-20 text-fg-2">One account for your courses, receipts and booking details.</p>
        </div>
      </div>
    </section>
  )
}
