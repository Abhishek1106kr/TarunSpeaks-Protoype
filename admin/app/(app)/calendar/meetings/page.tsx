import { redirect } from 'next/navigation'

// Meetings live in the calendar; this path only exists so the breadcrumb link has somewhere to go.
export default function MeetingsIndex() {
  redirect('/calendar?view=week')
}
