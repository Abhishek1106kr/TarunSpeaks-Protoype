'use server'

// Server Actions for staff invites: create and revoke (admins, Settings page) and accept (the public setup page).
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createSession, requireAdmin } from '../auth'
import { acceptInvite, createInvite, revokeInvite } from '../invites'
import { clientIp, rateLimit } from '../ratelimit'

export type InviteState = { ok?: boolean; error?: string; message?: string; url?: string; expiresAt?: string }

// useActionState form: name, email, role ('staff' | 'admin'). On success returns the one-time link to show once.
export async function createInviteAction(_state: InviteState, formData: FormData): Promise<InviteState> {
  const admin = await requireAdmin()
  const parsed = z
    .object({ name: z.string().trim().min(1, 'Enter a name.').max(100), email: z.string().trim().toLowerCase().max(200).pipe(z.email('Enter a valid email address.')), role: z.enum(['staff', 'admin']) })
    .safeParse({ name: formData.get('name'), email: formData.get('email'), role: formData.get('role') ?? 'staff' })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the form.' }
  const result = await createInvite(parsed.data, admin.id)
  if (!result.ok) return { error: result.error }
  revalidatePath('/settings')
  return { ok: true, url: result.url, expiresAt: result.expiresAt.toISOString(), message: `Setup link for ${parsed.data.email}. Copy it now: it is shown once and works for 72 hours.` }
}

// Form action with field inviteId.
export async function revokeInviteAction(formData: FormData): Promise<void> {
  await requireAdmin()
  const id = String(formData.get('inviteId') ?? '')
  if (!z.uuid().safeParse(id).success) return
  await revokeInvite(id)
  revalidatePath('/settings')
}

// useActionState form on /invite/[token]: token, password, confirm. Signs the new user in and goes to the overview.
export async function acceptInviteAction(_state: InviteState, formData: FormData): Promise<InviteState> {
  const limit = rateLimit(`invite:${clientIp(await headers())}`, 10, 15 * 60_000)
  if (!limit.ok) return { error: 'Too many attempts. Try again in a few minutes.' }
  const token = String(formData.get('token') ?? '')
  const password = String(formData.get('password') ?? '')
  if (password !== String(formData.get('confirm') ?? '')) return { error: 'The two passwords do not match.' }
  const result = await acceptInvite(token, password)
  if (!result.ok) return { error: result.error }
  await createSession(result.userId)
  redirect('/')
}
