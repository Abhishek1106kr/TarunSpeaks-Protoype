import 'server-only'
import { z } from 'zod'
import { zonedToDate, type MeetingInput } from './meetings'

// Parses the meeting form used on the Calendar screen and lead pages.
const MAX_ATTENDEES = 50
export const durations = ['15', '30', '45', '60', '90', '120', '180', '240', '480'] as const

const schemaFor = z.object({
  title: z.string().trim().min(1, 'Give the meeting a title.').max(200),
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Choose a date and start time.'),
  duration: z.enum(durations, 'Choose how long it runs.'),
  attendees: z.string().max(5000).optional().default(''),
  location: z.string().trim().max(300).optional().transform((v) => v || null),
  description: z.string().trim().max(4000).optional().transform((v) => v || null),
  withMeet: z.string().optional().transform((v) => v === 'on' || v === 'true'),
  leadId: z.union([z.uuid(), z.literal('')]).optional().transform((v) => v || null),
})

const fields = (formData: FormData) => Object.fromEntries([...formData.entries()].filter(([key]) => !key.startsWith('$ACTION')))

export function parseMeetingForm(formData: FormData): { ok: true; value: MeetingInput } | { ok: false; error: string } {
  const parsed = schemaFor.safeParse(fields(formData))
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check the form.' }
  const startsAt = zonedToDate(parsed.data.start)
  if (!startsAt) return { ok: false, error: 'Choose a date and start time.' }
  const attendees = [...new Set(parsed.data.attendees.split(/[\s,;]+/).map((a) => a.trim().toLowerCase()).filter(Boolean))]
  const bad = attendees.find((a) => !z.email().safeParse(a).success)
  if (bad) return { ok: false, error: `${bad} is not a valid email address.` }
  if (attendees.length > MAX_ATTENDEES) return { ok: false, error: `Invite at most ${MAX_ATTENDEES} people.` }
  const { title, location, description, withMeet, leadId } = parsed.data
  return { ok: true, value: { title, location, description, withMeet, leadId, attendees, startsAt, endsAt: new Date(startsAt.getTime() + Number(parsed.data.duration) * 60_000) } }
}

