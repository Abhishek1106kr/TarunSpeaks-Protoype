'use server'

// Server Actions for meetings (Calendar screen and lead pages) and the Google Calendar connection.
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { requireAdmin, requireUser } from '../auth'
import { disconnectCalendar } from '../google-calendar'
import { parseMeetingForm } from '../meeting-form'
import { cancelMeeting, createMeeting, updateMeeting } from '../meetings'

export type MeetingActionState = { ok?: boolean; error?: string; message?: string }

const outcome = (verb: string, r: { synced: boolean; error?: string }, invited: number): MeetingActionState =>
  r.error
    ? { ok: true, message: `Meeting ${verb} in the panel, but Google Calendar was not updated: ${r.error}` }
    : { ok: true, message: r.synced ? `Meeting ${verb} and added to Google Calendar${invited ? `, invitations sent to ${invited} ${invited === 1 ? 'guest' : 'guests'}` : ''}.` : `Meeting ${verb}. Connect Google Calendar in Settings to send invitations.` }

function refresh(leadId?: string | null) {
  revalidatePath('/calendar')
  if (leadId) revalidatePath(`/leads/${leadId}`)
}

// useActionState form: title, start (YYYY-MM-DDTHH:mm, panel time zone), duration (minutes), attendees, location?, description?, withMeet?, leadId?
export async function scheduleMeetingAction(_state: MeetingActionState, formData: FormData): Promise<MeetingActionState> {
  const user = await requireUser()
  const parsed = parseMeetingForm(formData)
  if (!parsed.ok) return { error: parsed.error }
  let result
  try {
    result = await createMeeting(parsed.value, { userId: user.id })
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'The meeting could not be saved.' }
  }
  refresh(parsed.value.leadId)
  return outcome('scheduled', result, parsed.value.attendees.length)
}

// useActionState form: the same fields plus meetingId.
export async function updateMeetingAction(_state: MeetingActionState, formData: FormData): Promise<MeetingActionState> {
  await requireUser()
  const id = String(formData.get('meetingId') ?? '')
  if (!z.uuid().safeParse(id).success) return { error: 'Unknown meeting.' }
  const parsed = parseMeetingForm(formData)
  if (!parsed.ok) return { error: parsed.error }
  const result = await updateMeeting(id, parsed.value)
  if (!result) return { error: 'That meeting no longer exists.' }
  refresh(parsed.value.leadId)
  return outcome('updated', result, parsed.value.attendees.length)
}

// Form action with field meetingId (and leadId to refresh that page).
export async function cancelMeetingAction(formData: FormData): Promise<void> {
  const user = await requireUser()
  const id = String(formData.get('meetingId') ?? '')
  if (!z.uuid().safeParse(id).success) return
  await cancelMeeting(id, { userId: user.id })
  const leadId = String(formData.get('leadId') ?? '')
  refresh(z.uuid().safeParse(leadId).success ? leadId : null)
}

export async function disconnectCalendarAction(): Promise<void> {
  await requireAdmin()
  await disconnectCalendar()
  revalidatePath('/settings')
  revalidatePath('/calendar')
  redirect('/settings?section=calendar')
}
