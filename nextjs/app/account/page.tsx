import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Button } from '../../components/ui/Button'
import { pbcPlans, rmdm } from '../../data/courses'
import { authConfigured } from '../../lib/supabase/config'
import { createClient } from '../../lib/supabase/server'
import { signOut } from '../auth/actions'

export const metadata: Metadata = { title: 'Your account', robots: { index: false, follow: false } }

export default async function Page() {
  await connection() // per request: it shows the signed-in visitor
  if (!authConfigured()) redirect('/login')
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) redirect('/login?next=/account')
  const u = data.user
  const name = (u.user_metadata?.full_name as string | undefined) ?? (u.user_metadata?.name as string | undefined) ?? ''
  return (
    <section aria-labelledby="account-title" className="pt-[4.5rem]">
      <div className="container-x py-12 lg:py-16">
        <p className="t-meta">Your account</p>
        <h1 id="account-title" className="t-h2 mt-2">{name ? `Hi, ${name.split(' ')[0]}.` : 'Hi there.'}</h1>
        <dl className="mt-8 max-w-xl border-t border-line">
          {[['Name', name || 'Not set'], ['Email', u.email ?? ''], ['Signed in with', u.app_metadata?.provider === 'google' ? 'Google' : 'Email and password']].map(([k, v]) => (
            <div key={k} className="grid grid-cols-[9rem_minmax(0,1fr)] gap-4 border-b border-line py-3"><dt className="t-meta">{k}</dt><dd className="break-words">{v}</dd></div>
          ))}
        </dl>
        <h2 className="mt-12 font-primary text-[1.3rem] font-semibold">Book a course</h2>
        <p className="mt-1 text-fg-2">Your name and email are filled in for you at checkout.</p>
        <ul className="mt-5 grid max-w-5xl gap-3 md:grid-cols-3">
          {[...pbcPlans.map((p) => ({ n: p.title, p: p.price, to: `/courses/${p.slug}#enrol` })), { n: rmdm.name, p: rmdm.pricing.price, to: '/courses/digital-marketing' }].map((c) => (
            <li key={c.n} className="rounded-[0.4rem] border border-line bg-canvas-2 p-5"><p className="font-semibold">{c.n}</p><p className="nums mt-1 text-fg-2">{c.p}</p><div className="mt-4"><Button to={c.to} arrow>See the course</Button></div></li>
          ))}
        </ul>
        <div className="mt-12 flex flex-wrap gap-4">
          {u.app_metadata?.provider !== 'google' ? <Link href="/account/password" className="inline-flex min-h-11 items-center underline decoration-brand-bright underline-offset-4">Change your password</Link> : null}
          <form action={signOut}><button type="submit" className="inline-flex min-h-11 items-center rounded-[0.3rem] border border-line px-5 font-semibold hover:bg-canvas-2">Sign out</button></form>
        </div>
      </div>
    </section>
  )
}
