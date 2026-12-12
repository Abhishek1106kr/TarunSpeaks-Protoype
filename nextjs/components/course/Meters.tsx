import type { CSSProperties } from 'react'

// One dot per seat in the batch. Taken seats fill in, one after another, when the row scrolls into view
// (CSS in globals.css, [data-reveal="seats"]). Without JS or with reduced motion they are simply filled.
export function SeatDots({ total, left, tone = 'dark' }: { total: number; left: number; tone?: 'dark' | 'paper' }) {
  const taken = total - left
  return (
    <div>
      <p className="flex items-baseline gap-2">
        <span className="nums font-primary text-[1.6rem] font-semibold leading-none">{left}</span>
        <span className="text-[0.95rem]">of {total} seats left in this batch</span>
      </p>
      <ol data-reveal="seats" aria-hidden="true" className="course-seats mt-3 grid max-w-[22rem] grid-cols-[repeat(15,minmax(0,1fr))] gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <li
            key={i}
            style={{ '--i': i } as CSSProperties}
            className={`aspect-square rounded-full border ${i < taken ? 'course-seat-taken' : ''} ${tone === 'paper' ? 'border-ink/40' : 'border-fg/35'}`}
          />
        ))}
      </ol>
    </div>
  )
}

// A horizontal bar that fills to `value / max` when it scrolls into view ([data-reveal="bar"]).
export function FillBar({ value, max, label, tone = 'dark' }: { value: number; max: number; label: string; tone?: 'dark' | 'paper' }) {
  const pct = Math.round((Math.max(0, Math.min(value, max)) / max) * 100)
  return (
    <div>
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-label={label}
        data-reveal="bar"
        className={`course-bar h-2.5 overflow-hidden rounded-full ${tone === 'paper' ? 'bg-paper-line' : 'bg-line'}`}
        style={{ '--fill': `${pct}%` } as CSSProperties}
      >
        <span className="block h-full rounded-full bg-brand-bright" />
      </div>
    </div>
  )
}
