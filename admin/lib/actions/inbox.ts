'use server'

// Server Actions for the Inbox screen. Each checks the session and validates input.
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireUser } from '../auth'
import { linkInboxItem, markAllInboxRead, markInboxRead } from '../inbox'

export type InboxActionState = { ok?: boolean; error?: string; message?: string }

// Direct call: await setInboxReadAction(id, true)
export async function setInboxReadAction(id: string, read: boolean): Promise<InboxActionState> {
  const user = await requireUser()
  if (!z.uuid().safeParse(id).success || typeof read !== 'boolean') return { error: 'That item could not be updated.' }
  await markInboxRead(id, user.id, read)
  revalidatePath('/', 'layout')
  return { ok: true }
}

// Form action: <form action={markAllReadAction}>
export async function markAllReadAction(): Promise<void> {
  const user = await requireUser()
  await markAllInboxRead(user.id)
  revalidatePath('/', 'layout')
}

// useActionState form with fields itemId and leadId.
export async function linkInboxItemAction(_state: InboxActionState, formData: FormData): Promise<InboxActionState> {
  await requireUser()
  const parsed = z.object({ itemId: z.uuid(), leadId: z.uuid() }).safeParse({ itemId: formData.get('itemId'), leadId: formData.get('leadId') })
  if (!parsed.success) return { error: 'Choose a lead to link.' }
  if (!(await linkInboxItem(parsed.data.itemId, parsed.data.leadId))) return { error: 'That lead no longer exists.' }
  revalidatePath('/', 'layout')
  return { ok: true, message: 'Linked to the lead' }
}
