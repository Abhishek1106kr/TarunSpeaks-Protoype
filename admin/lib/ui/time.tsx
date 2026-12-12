import { formatDateTime, timeAgo } from '@/lib/format'

// "2 hr ago" with the full date and time on hover. Server-rendered only.
export function Ago({ value, className = 'num' }: { value: Date | string; className?: string }) {
  return (
    <time className={className} dateTime={new Date(value).toISOString()} title={formatDateTime(value)}>
      {timeAgo(value)}
    </time>
  )
}
