'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { authConfigured } from '../../lib/supabase/config'
import { createClient } from '../../lib/supabase/server'

export type AuthState = { error?: string; notice?: string; values?: { name?: string; email?: string } }

const OFF: AuthState = { error: 'Accounts are not switched on yet. Please try again soon.' }
const s = (v: FormDataEntryValue | null, max = 200) => String(v ?? '').trim().slice(0, max)
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)

// Only same-site paths, so ?next= cannot send someone to another website after sign-in.
export async function safeNext(raw: string | null | undefined) {
  return raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/\\') ? raw : '/account'
}

async function origin() {
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'tarunspeaks.in'
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}

// Supabase's own messages are technical; these are the ones a visitor can act on.
function friendly(message: string) {
  const m = message.toLowerCase()
  if (m.includes('invalid login')) return 'That email and password do not match. Check them, or reset your password.'
  if (m.includes('email not confirmed')) return 'Please confirm your email first: open the link we sent you, then sign in.'
  if (m.includes('already registered') || m.includes('already been registered')) return 'An account with this email already exists. Sign in instead.'
  if (m.includes('password should') || m.includes('weak')) return 'Please choose a stronger password: at least 8 characters, with letters and numbers.'
  if (m.includes('rate limit') || m.includes('too many')) return 'Too many attempts. Please wait a few minutes and try again.'
  return 'Something went wrong. Please try again in a minute.'
}

// A new account is also a lead: tell the admin panel (same channel as the footer email form). Never blocks sign-up.
async function notifyAdmin(name: string, email: string) {
  const webhook = process.env.CONTACT_WEBHOOK_URL
  if (!webhook) return
  await fetch(webhook, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ subject: `New website account: ${name}`, text: `${name} (${email}) created an account on tarunspeaks.in.`, email, submittedAt: new Date().toISOString() }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => {})
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const name = s(form.get('name'), 120)
  const email = s(form.get('email')).toLowerCase()
  const password = String(form.get('password') ?? '')
  const values = { name, email }
  if (!authConfigured()) return { ...OFF, values }
  if (name.length < 2) return { error: 'Please enter your full name.', values }
  if (!emailOk(email)) return { error: 'Please enter a valid email address.', values }
  if (password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) return { error: 'Use at least 8 characters, with letters and numbers.', values }
  const supabase = await createClient()
  const next = await safeNext(s(form.get('next'), 300))
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}` } })
  if (error) return { error: friendly(error.message), values }
  // Supabase returns a user with no identities when the email is already registered (it does not reveal it as an error).
  if (data.user && data.user.identities?.length === 0) return { error: 'An account with this email already exists. Sign in instead.', values }
  await notifyAdmin(name, email)
  if (data.session) redirect(next)
  return { notice: `Almost done. We sent a confirmation link to ${email}. Open it to finish creating your account.`, values }
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const email = s(form.get('email')).toLowerCase()
  const password = String(form.get('password') ?? '')
  const values = { email }
  if (!authConfigured()) return { ...OFF, values }
  if (!emailOk(email) || !password) return { error: 'Please enter your email and password.', values }
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) return { error: friendly(error.message), values }
  redirect(await safeNext(s(form.get('next'), 300)))
}

export async function signInWithGoogle(form: FormData) {
  if (!authConfigured()) redirect('/login?error=off')
  const next = await safeNext(s(form.get('next'), 300))
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}` } })
  if (error || !data.url) redirect('/login?error=google')
  redirect(data.url)
}

export async function sendReset(_: AuthState, form: FormData): Promise<AuthState> {
  const email = s(form.get('email')).toLowerCase()
  if (!authConfigured()) return { ...OFF, values: { email } }
  if (!emailOk(email)) return { error: 'Please enter a valid email address.', values: { email } }
  const supabase = await createClient()
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${await origin()}/auth/callback?next=/account/password` })
  // Same answer whether or not the email has an account, so the form cannot be used to check who is registered.
  return { notice: `If ${email} has an account, a reset link is on its way. It works once, for one hour.`, values: { email } }
}

export async function updatePassword(_: AuthState, form: FormData): Promise<AuthState> {
  const password = String(form.get('password') ?? '')
  if (password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) return { error: 'Use at least 8 characters, with letters and numbers.' }
  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ password })
  if (error) return { error: friendly(error.message) }
  return { notice: 'Password updated. Use it the next time you sign in.' }
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/')
}
