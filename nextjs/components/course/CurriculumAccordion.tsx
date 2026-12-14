'use client'

import { useId, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { useMotionAllowed } from '../../lib/useMotionAllowed'

type Week = { week: number; dates: string; module: string; sessions: readonly string[] }
type Props = { weeks: readonly Week[]; intro: string; minutes: number; days?: readonly [string, string] }

// "12 and 14 Jan" -> ["12 Jan", "14 Jan"]: the first date borrows the month from the second.
function splitDates(dates: string) {
  const [a, b] = dates.split(' and ')
  if (!b) return [dates, dates]
  const month = b.trim().split(' ').slice(1).join(' ')
  return [a.trim().includes(' ') ? a.trim() : `${a.trim()} ${month}`, b.trim()]
}

// Week-by-week preview. The first week starts open so the format is visible without a click; every week can be
// opened, and "Open all" shows the whole programme at once. Height animates only when motion is allowed.
export function CurriculumAccordion({ weeks, intro, minutes, days = ['Tue', 'Thu'] }: Props) {
  const [open, setOpen] = useState<number[]>([weeks[0]?.week ?? 1])
  const motionAllowed = useMotionAllowed()
  const base = useId()
  const allOpen = open.length === weeks.length
  const toggle = (w: number) => setOpen((o) => (o.includes(w) ? o.filter((x) => x !== w) : [...o, w]))

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <p className="text-[0.95rem] text-fg-2"><span className="font-semibold text-fg">Before week 1:</span> introductory session, {intro}</p>
        <button type="button" onClick={() => setOpen(allOpen ? [] : weeks.map((w) => w.week))} className="inline-flex min-h-11 items-center text-[0.92rem] font-semibold underline decoration-brand-bright underline-offset-4 hover:text-brand-text">
          {allOpen ? 'Close all weeks' : 'Open all weeks'}
        </button>
      </div>
      <ol>
        {weeks.map((w) => {
          const isOpen = open.includes(w.week)
          const panel = `${base}-w${w.week}`
          const [d1, d2] = splitDates(w.dates)
          return (
            <li key={w.week} className="border-b border-line">
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panel}
                  onClick={() => toggle(w.week)}
                  className="group grid w-full grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 py-5 text-left"
                >
                  <span className={`nums flex size-10 items-center justify-center rounded-full border-2 font-primary text-[1rem] font-semibold transition-colors ${isOpen ? 'border-brand-bright bg-brand-bright text-white' : 'border-line text-fg-2 group-hover:border-brand-bright'}`}>{w.week}</span>
                  <span className="min-w-0">
                    <span className="t-meta block">Week {w.week} · {w.dates}</span>
                    <span className="mt-0.5 block font-primary text-[1.2rem] font-semibold leading-snug sm:text-[1.3rem]">{w.module}</span>
                  </span>
                  <ChevronDown aria-hidden="true" className={`size-5 shrink-0 text-fg-2 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {isOpen ? (
                  <motion.div
                    id={panel}
                    key="panel"
                    initial={motionAllowed ? { height: 0, opacity: 0 } : false}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={motionAllowed ? { height: 0, opacity: 0 } : undefined}
                    transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <ul className="grid gap-2 pb-6 pl-[3.75rem] sm:grid-cols-2">
                      {w.sessions.map((s, i) => (
                        <li key={s} className="rounded-[0.3rem] border border-line bg-canvas-2 px-4 py-3">
                          <span className="t-meta block">{days[i] ?? ''} {i === 0 ? d1 : d2} · {minutes} min, live</span>
                          <span className="mt-0.5 block font-medium">{s}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
