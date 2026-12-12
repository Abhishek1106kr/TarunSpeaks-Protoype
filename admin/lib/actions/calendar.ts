'use server'

// Server Actions for the Calendar screen. Each checks the session and validates input.
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireUser } from '../auth'
import { createSession, deleteSession, sessionKinds, sessionStatuses, updateSession } from '../calendar'

export type CalendarActionState = { ok?: boolean; error?: string; message?: string }

const optional = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null)
const sessionSchema = z.object({
  title: z.string().trim().min(1, 'Give the session a title.').max(200),
  kind: z.enum(sessionKinds),
  status: z.enum(sessionStatuses).optional(),
  startsOn: z.iso.date('Choose a start date.'),
  endsOn: z.union([z.iso.date(), z.literal('')]).optional().transform((v) => v || null),
  city: optional(100),
  venue: optional(200),
  notes: optional(2000),
  leadId: z.union([z.uuid(), z.literal('')]).optional().transform((v) => v || null),
})

const fields = (formData: FormData) => Object.fromEntries([...formData.entries()].filter(([key]) => !key.startsWith('$ACTION')))

// useActionState form: title, kind, status?, startsOn, endsOn?, city?, venue?, notes?, leadId?
export async function createSessionAction(_state: CalendarActionState, formData: FormData): Promise<CalendarActionState> {
  const user = await requireUser()
  const parsed = sessionSchema.safeParse(fields(formData))
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the form.' }
  if (parsed.data.endsOn && parsed.data.endsOn < parsed.data.startsOn) return { error: 'The end date is before the start date.' }
  const row = await createSession(parsed.data, { userId: user.id })
  if (!row) return { error: 'That lead no longer exists.' }
  revalidatePath('/calendar')
  return { ok: true, message: 'Session added' }
}

// useActionState form: the same fields plus sessionId.
export async function updateSessionAction(_state: CalendarActionState, formData: FormData): Promise<CalendarActionState> {
  await requireUser()
  const id = String(formData.get('sessionId') ?? '')
  const parsed = sessionSchema.partial().safeParse(fields(formData))
  if (!z.uuid().safeParse(id).success || !parsed.success) return { error: parsed.success ? 'Unknown session.' : (parsed.error.issues[0]?.message ?? 'Check the form.') }
  if (!(await updateSession(id, parsed.data))) return { error: 'That session no longer exists.' }
  revalidatePath('/calendar')
  return { ok: true, message: 'Session saved' }
}

// Form action with field sessionId.
export async function deleteSessionAction(formData: FormData): Promise<void> {
  await requireUser()
  const id = String(formData.get('sessionId') ?? '')
  if (!z.uuid().safeParse(id).success) return
  await deleteSession(id)
  revalidatePath('/calendar')
}
