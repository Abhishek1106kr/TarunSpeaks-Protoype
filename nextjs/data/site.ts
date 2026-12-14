import { cmsDoc } from './cms'
// Turn the preview notice off at launch by setting show to false.
export const previewNotice = cmsDoc('previewNotice', {
  show: false,
  message: 'Preview: we are still testing this site. Full launch soon.',
})

// The status bar above the navigation: what is happening right now. Edited in the admin (Website > Site settings).
// show turns it on; startsAt / endsAt (ISO times with offset, or empty) limit when it appears, checked in the
// visitor's browser so it switches on and off without a redeploy. linkUrl is a page path or a full URL; leave
// linkLabel empty for no link. tone: "blue", "black" or "amber". live adds a small pulsing dot for something on now.
// key: change it to show a new message to visitors who closed the old one (it defaults to the message itself).
export const statusBar = cmsDoc('statusBar', {
  show: true,
  message: 'Three live courses start 11 January 2027. Enrolment is open.',
  // Phones show this shorter line instead, as a link (keep it under about 40 characters).
  mobileMessage: '3 courses start 11 Jan. Enrol now',
  linkLabel: 'See the courses',
  linkUrl: '/courses',
  tone: 'blue',
  live: true,
  dismissible: true,
  startsAt: '',
  endsAt: '2027-01-11T23:59:00+05:30',
  key: '',
})

// Diwali theme. Active only between these instants; pages load in the normal theme after endsAt, with no redeploy.
// 32 hours from 8 Nov 2026, 1:25 pm IST.
export const festiveTheme = cmsDoc('festiveTheme', {
  name: 'diwali',
  startsAt: '2026-11-08T13:25:00+05:30',
  endsAt: '2026-11-09T21:25:00+05:30',
  greeting: 'Happy Diwali from #TarunSpeaks',
})
