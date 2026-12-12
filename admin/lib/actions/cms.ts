'use server'

// Server Actions for website content: anyone signed in proposes changes; admins approve, reject and re-publish.
// /review/[id] decides with the emailed single-use token or a signed-in admin session.
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { getCurrentUser, requireAdmin, requireUser } from '../auth'
import { approveChange, checkReviewToken, getChange, proposeChange, rejectChange, republishSite, rollback, type ProposeMail } from '../cms'
import { isSite, type ChangeStatus, type Site } from '../cms/types'
import { clientIp, rateLimit } from '../ratelimit'

export type CmsActionState = { ok?: boolean; error?: string; message?: string; changeId?: string; status?: ChangeStatus; emailed?: number; mail?: ProposeMail }

const revalidateCms = () => revalidatePath('/', 'layout')

const proposeInput = z.object({
  site: z.enum(['brand', 'portfolio']),
  edits: z.record(z.string().min(1).max(200), z.unknown()),
  title: z.string().trim().min(1, 'Give the change a title.').max(200),
  note: z.string().max(4000).optional(),
})

// Called directly from the editor: one change request covering every edited document of one site.
export async function proposeChangeAction(input: { site: Site; edits: Record<string, unknown>; title: string; note?: string }): Promise<CmsActionState> {
  const user = await requireUser()
  const parsed = proposeInput.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the change.' }
  const result = await proposeChange({ ...parsed.data, author: { userId: user.id } })
  if (!result.ok) return { error: result.error }
  revalidateCms()
  return { ok: true, changeId: result.changeId, emailed: result.emailed, mail: result.mail, message: `Sent for approval.${mailNote(result.mail)}` }
}

function mailNote(mail: ProposeMail) {
  if (mail === 'sent') return ' The approver has been emailed.'
  if (mail === 'logged') return ' Email is not set up, so the approval email is in the Outbox.'
  if (mail === 'failed') return ' The approval email could not be sent; approvers can still decide in the panel.'
  return ' There is no approver to email; an admin can decide in the panel.'
}

const uuid = (id: string) => z.uuid().safeParse(id).success

export async function approveChangeAction(changeId: string): Promise<CmsActionState> {
  const admin = await requireAdmin()
  if (!uuid(changeId)) return { error: 'Unknown change.' }
  const result = await approveChange(changeId, admin.id, 'panel')
  revalidateCms()
  if (!result.ok) return { error: result.error, status: result.status }
  return { ok: true, status: 'approved', message: `Approved and published. ${result.publish.message}` }
}

export async function rejectChangeAction(changeId: string, reason?: string): Promise<CmsActionState> {
  const admin = await requireAdmin()
  if (!uuid(changeId)) return { error: 'Unknown change.' }
  const result = await rejectChange(changeId, admin.id, 'panel', typeof reason === 'string' ? reason : undefined)
  revalidateCms()
  return result.ok ? { ok: true, status: 'rejected', message: 'Rejected. Nothing changed on the site.' } : { error: result.error }
}

export async function rollbackAction(site: Site, key: string, version: number): Promise<CmsActionState> {
  const user = await requireUser()
  if (!isSite(site) || typeof key !== 'string' || !Number.isInteger(version) || version < 1) return { error: 'Unknown version.' }
  const result = await rollback(site, key, version, { userId: user.id })
  if (!result.ok) return { error: result.error }
  revalidateCms()
  return { ok: true, changeId: result.changeId, emailed: result.emailed, mail: result.mail, message: `Rollback sent for approval.${mailNote(result.mail)}` }
}

export async function publishSiteAction(site: Site): Promise<CmsActionState> {
  await requireAdmin()
  if (!isSite(site)) return { error: 'Unknown site.' }
  const result = await republishSite(site)
  revalidateCms()
  return result.ok ? { ok: true, message: result.message } : { error: result.message }
}

// useActionState form on /review/[id]: changeId, token (from the email link, optional for a signed-in admin),
// decision ('approve' | 'reject'), reason (optional).
export async function reviewDecisionAction(_state: CmsActionState, formData: FormData): Promise<CmsActionState> {
  const limit = rateLimit(`review:${clientIp(await headers())}`, 20, 15 * 60_000)
  if (!limit.ok) return { error: 'Too many attempts. Try again in a few minutes.' }
  const changeId = String(formData.get('changeId') ?? '')
  const token = String(formData.get('token') ?? '')
  const decision = String(formData.get('decision') ?? '')
  const reason = String(formData.get('reason') ?? '').slice(0, 1000)
  if (!uuid(changeId) || (decision !== 'approve' && decision !== 'reject')) return { error: 'Something is missing from the form. Open the link from the email again.' }

  const user = await getCurrentUser()
  const admin = user?.role === 'admin' ? user : null
  const tokenOk = !admin && (await checkReviewToken(changeId, token))
  if (!admin && !tokenOk) {
    const change = await getChange(changeId)
    if (change && change.status !== 'pending') return { error: `This change was already ${change.status}.`, status: change.status }
    return { error: 'This link has expired or was already used. Sign in to the admin panel to decide.' }
  }
  const by = admin?.id ?? null
  const via = admin ? 'panel' : 'email'
  revalidateCms()
  if (decision === 'reject') {
    const result = await rejectChange(changeId, by, via, reason)
    return result.ok ? { ok: true, status: 'rejected', message: 'Rejected. Nothing changed on the site.' } : { error: result.error }
  }
  const result = await approveChange(changeId, by, via)
  if (!result.ok) return { error: result.error, status: result.status }
  return { ok: true, status: 'approved', message: `Approved. ${result.publish.message}` }
}
