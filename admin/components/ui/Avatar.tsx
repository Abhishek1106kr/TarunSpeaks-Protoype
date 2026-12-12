import { initials as toInitials } from '@/lib/format'

// Stable colour per person from their name, so the same contact keeps the same ground everywhere.
export function personTone(seed: string) {
  let hash = 0
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0
  return (Math.abs(hash) % 5) + 1
}

// Initials in a circle for people; `bot` gives agents a rounded-square blue tile with their letter.
export function Avatar({ name, bot = false, size = 'md', label, className = '' }: { name: string; bot?: boolean; size?: 'sm' | 'md' | 'lg'; label?: string; className?: string }) {
  const text = bot ? (name.trim()[0] ?? '?').toUpperCase() : toInitials(name)
  const cls = ['av', `av-${size}`, bot ? 'av-bot' : `av-p${personTone(name)}`, className].filter(Boolean).join(' ')
  return label ? (
    <span className={cls} role="img" aria-label={label}>
      {text}
    </span>
  ) : (
    <span className={cls} aria-hidden="true">
      {text}
    </span>
  )
}
