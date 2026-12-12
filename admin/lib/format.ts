const timeZone = process.env.APP_TIMEZONE || 'Asia/Kolkata'

const dateTime = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone })
const dateOnly = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone })

export const formatDateTime = (value: Date | string | null | undefined) => (value ? dateTime.format(new Date(value)) : '')
export const formatDate = (value: Date | string | null | undefined) => (value ? dateOnly.format(new Date(value)) : '')

// Due dates are plain calendar dates (YYYY-MM-DD); format them without shifting time zones.
export const formatDue = (value: string | null | undefined) => (value ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)) : '')

export const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date())

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export const initials = (name: string) =>
  name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('') || '?'

const relative = new Intl.RelativeTimeFormat('en-GB', { numeric: 'auto', style: 'short' })

// "2 hr ago" for recent things, the date for older ones. The full date goes in a title attribute beside it.
export function timeAgo(value: Date | string) {
  const seconds = (new Date(value).getTime() - Date.now()) / 1000
  const abs = Math.abs(seconds)
  if (abs < 60) return 'just now'
  if (abs < 3600) return relative.format(Math.round(seconds / 60), 'minute')
  if (abs < 86400) return relative.format(Math.round(seconds / 3600), 'hour')
  if (abs < 7 * 86400) return relative.format(Math.round(seconds / 86400), 'day')
  return formatDate(value)
}

// The last n calendar days (YYYY-MM-DD) in the panel's time zone, oldest first.
export const lastDays = (n: number) => Array.from({ length: n }, (_, i) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(Date.now() - (n - 1 - i) * 86_400_000)))
