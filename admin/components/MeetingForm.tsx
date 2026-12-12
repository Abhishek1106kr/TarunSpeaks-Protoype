import { ActionForm } from '@/components/ActionForm'
import { scheduleMeetingAction, updateMeetingAction } from '@/lib/actions/meetings'

const durationOptions = [
  ['15', '15 minutes'],
  ['30', '30 minutes'],
  ['45', '45 minutes'],
  ['60', '1 hour'],
  ['90', '1 hour 30 minutes'],
  ['120', '2 hours'],
  ['180', '3 hours'],
  ['240', '4 hours'],
  ['480', 'Full day (8 hours)'],
] as const

export type MeetingDefaults = {
  meetingId?: string
  title?: string
  start?: string
  duration?: string
  attendees?: string[]
  location?: string | null
  description?: string | null
  withMeet?: boolean
  leadId?: string | null
}

// Schedule (or edit) a meeting. Times are in the panel's time zone (APP_TIMEZONE).
export function MeetingForm({ defaults = {}, leads, connected, timeZone }: { defaults?: MeetingDefaults; leads?: { id: string; title: string }[]; connected: boolean; timeZone: string }) {
  const editing = Boolean(defaults.meetingId)
  return (
    <ActionForm action={editing ? updateMeetingAction : scheduleMeetingAction} submitLabel={editing ? 'Save meeting' : 'Schedule meeting'} pendingLabel={editing ? 'Saving' : 'Scheduling'} reset={!editing}>
      {editing ? <input type="hidden" name="meetingId" value={defaults.meetingId} /> : null}
      <label className="field">
        <span>Title</span>
        <input className="input" name="title" required maxLength={200} defaultValue={defaults.title} />
      </label>
      <div className="cal-add-row">
        <label className="field">
          <span>Starts ({timeZone.split('/').pop()?.replace('_', ' ')} time)</span>
          <input className="input" type="datetime-local" name="start" required defaultValue={defaults.start} />
        </label>
        <label className="field">
          <span>Length</span>
          <select className="select" name="duration" defaultValue={defaults.duration ?? '30'}>
            {durationOptions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span>Guests (emails, separated by commas)</span>
        <textarea className="input" name="attendees" rows={2} maxLength={5000} defaultValue={(defaults.attendees ?? []).join(', ')} />
      </label>
      <label className="field">
        <span>Location (optional)</span>
        <input className="input" name="location" maxLength={300} defaultValue={defaults.location ?? ''} />
      </label>
      <label className="check">
        <input type="checkbox" name="withMeet" defaultChecked={connected && (defaults.withMeet ?? true)} disabled={!connected} />
        <span>{connected ? 'Add a Google Meet link' : 'Add a Google Meet link (connect Google Calendar in Settings first)'}</span>
      </label>
      {/* A disabled box is not submitted: keep an edited meeting's saved choice until Google is connected. */}
      {!connected && defaults.withMeet ? <input type="hidden" name="withMeet" value="true" /> : null}
      <label className="field">
        <span>Agenda (optional)</span>
        <textarea className="input" name="description" rows={3} maxLength={4000} defaultValue={defaults.description ?? ''} />
      </label>
      {leads ? (
        <label className="field">
          <span>Lead (optional)</span>
          <select className="select" name="leadId" defaultValue={defaults.leadId ?? ''}>
            <option value="">No lead</option>
            {leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>
        </label>
      ) : defaults.leadId ? (
        <input type="hidden" name="leadId" value={defaults.leadId} />
      ) : null}
      <p className="small muted">{connected ? 'Guests get a Google Calendar invitation by email.' : 'Saved in the panel only until Google Calendar is connected.'}</p>
    </ActionForm>
  )
}
