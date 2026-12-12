'use client'

import { useSyncExternalStore } from 'react'
import { formatIstDate } from './cohort'

// A shared minute clock. The server (and the first client render) sees null and prints the plain date, so
// there is no hydration mismatch; the live countdown takes over once mounted.
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | undefined
let now = 0
function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!timer) {
    now = Date.now()
    timer = setInterval(() => {
      now = Date.now()
      listeners.forEach((l) => l())
    }, 1000)
  }
  return () => {
    listeners.delete(listener)
    if (!listeners.size && timer) {
      clearInterval(timer)
      timer = undefined
    }
  }
}
const getSnapshot = () => Math.floor((now || Date.now()) / 1000)
const getServerSnapshot = () => null

const pad = (n: number) => String(n).padStart(2, '0')

// "Now enrolling" while the batch has not started yet; hidden on the server render and after day one.
export function EnrollingBadge({ until, text, className = '' }: { until: number; text: string; className?: string }) {
  const seconds = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  if (seconds === null || seconds * 1000 >= until) return null
  return (
    <p className={`flex items-center gap-2 font-semibold text-brand-text ${className}`}>
      <span aria-hidden="true" className="course-live relative inline-flex size-2.5 rounded-full bg-[#3ddc84]" />
      {text}
    </p>
  )
}

export function Countdown({ deadline, tone = 'dark', compact = false, size = 'md', label: labelPrefix = 'Applications close', suffix = 'left to apply', closed = 'Applications for this batch have closed.' }: { deadline: number; tone?: 'dark' | 'paper'; compact?: boolean; size?: 'md' | 'lg'; label?: string; suffix?: string; closed?: string }) {
  const seconds = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  const label = `${labelPrefix} ${formatIstDate(deadline)}`
  if (seconds === null) return <p className="t-meta">{label}</p>
  const left = Math.max(0, Math.floor(deadline / 1000) - seconds)
  if (left === 0) return <p className="t-meta">{closed}</p>
  const units = [
    ['days', Math.floor(left / 86400)],
    ['hrs', Math.floor((left % 86400) / 3600)],
    ['min', Math.floor((left % 3600) / 60)],
    ['sec', left % 60],
  ] as const
  if (compact) {
    return (
      <p className="nums text-[0.95rem] font-semibold" aria-label={label}>
        {units[0][1]}d {pad(units[1][1])}h {pad(units[2][1])}m <span className="font-normal text-fg-2">{suffix}</span>
      </p>
    )
  }
  return (
    <div>
      <p className="t-meta">{label}</p>
      {/* The ticking numbers are decorative for screen readers; the sentence above carries the deadline. */}
      <ol aria-hidden="true" className="mt-3 flex gap-2">
        {units.map(([unit, value]) => (
          <li key={unit} className={`course-tick rounded-[0.3rem] border text-center ${size === 'lg' ? 'min-w-[5.5rem] px-4 py-3 sm:min-w-[7rem]' : 'min-w-[4.2rem] px-3 py-2'} ${tone === 'paper' ? 'border-paper-line bg-paper' : 'border-line bg-canvas'}`}>
            <span key={value} className={`course-tick-num nums block font-primary font-semibold leading-none ${size === 'lg' ? 'text-[2.4rem] sm:text-[3.4rem]' : 'text-[1.7rem]'}`}>{pad(value)}</span>
            <span className="mt-1 block text-[0.72rem] text-fg-2">{unit}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
