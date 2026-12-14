'use client'

import { useEffect, useState } from 'react'
import { Button } from '../ui/Button'
import { Countdown } from './Countdown'

type Props = {
  price: string
  apply: string
  call: string
  batch: string
  seatsLeft: number | null
  clock: { at: number; label: string; suffix: string; closed: string } | null
  // Optional, for other course pages; the defaults keep the digital marketing page as it was.
  was?: string
  applyLabel?: string
  callLabel?: string
  note?: string
  blockers?: string[]
  trackPrefix?: string
}

// A slim bar that slides up once the hero is out of view, and steps aside while the pricing section or the
// footer is on screen (they carry the same actions). Every figure in it comes from the admin-edited batch data.
export function StickyEnrol({ price, apply, call, batch, seatsLeft, clock, was = '', applyLabel = 'Apply now', callLabel = 'Book a free call', note = 'Weekend batches of 30, with 1:1 guidance', blockers: blockerIds = ['pricing', 'site-footer'], trackPrefix = 'course' }: Props) {
  const [heroGone, setHeroGone] = useState(false)
  const [covered, setCovered] = useState(false)

  useEffect(() => {
    const hero = document.getElementById('course-hero')
    const blockers = blockerIds.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el))
    const visible = new Set<Element>()
    const heroObserver = new IntersectionObserver(([entry]) => setHeroGone(!entry.isIntersecting && entry.boundingClientRect.top < 0))
    const blockObserver = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target)
        else visible.delete(e.target)
      }
      setCovered(visible.size > 0)
    })
    if (hero) heroObserver.observe(hero)
    blockers.forEach((el) => blockObserver.observe(el))
    return () => {
      heroObserver.disconnect()
      blockObserver.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blockerIds.join(',')])

  const shown = heroGone && !covered
  return (
    <div
      className="course-sticky fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas/95 backdrop-blur-md"
      data-shown={shown ? '' : undefined}
      aria-hidden={!shown}
      inert={!shown}
    >
      <div className="container-x flex items-center justify-between gap-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-[0.95rem] font-semibold">
            {batch ? `${batch} · ` : ''}{was ? <span className="nums mr-1.5 font-normal text-fg-2 line-through decoration-[#ff5a5a]">{was}</span> : null}<span className="nums">{price}</span>
            {seatsLeft !== null ? <span className="font-normal text-fg-2"> · {seatsLeft} seats left</span> : null}
          </p>
          {clock ? <div className="hidden sm:block"><Countdown deadline={clock.at} label={clock.label} suffix={clock.suffix} closed={clock.closed} compact /></div> : <p className="hidden text-[0.85rem] text-fg-2 sm:block">{note}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden md:block"><Button to={call} variant="quiet" track={`${trackPrefix}-sticky-call`}>{callLabel}</Button></span>
          <Button to={apply} arrow track={`${trackPrefix}-sticky-apply`}>{applyLabel}</Button>
        </div>
      </div>
    </div>
  )
}
