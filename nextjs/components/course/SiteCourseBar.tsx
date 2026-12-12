'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { X } from 'lucide-react'
import { Button } from '../ui/Button'
import { Countdown } from './Countdown'

type Props = { name: string; price: string; monthly: string; startLabel: string; clock: { at: number; label: string; suffix: string; closed: string } | null }

const KEY = 'ts-course-bar-closed'
// The course page has its own enrol bar, and the contact page is where the bar would send people anyway.
const HIDDEN_ON = ['/courses', '/contact']

// A site-wide bar for the current course batch. It appears after the visitor scrolls a little, can be closed for
// the rest of the visit, and only says what the admin-edited batch data supports.
export function SiteCourseBar({ name, price, monthly, startLabel, clock }: Props) {
  const pathname = usePathname()
  const [shown, setShown] = useState(false)
  const [closed, setClosed] = useState(false)
  const hiddenHere = HIDDEN_ON.some((p) => pathname === p || pathname.startsWith(`${p}/`))

  useEffect(() => {
    if (hiddenHere) return
    const onScroll = () => {
      // Closed for this visit, or the batch has already begun: nothing to promote.
      if (sessionStorage.getItem(KEY) || (clock?.label === 'Classes begin' && clock.at <= Date.now())) return setClosed(true)
      setShown(window.scrollY > 480)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [hiddenHere, pathname, clock])

  if (hiddenHere || closed) return null
  const visible = shown
  return (
    <div
      role="region"
      aria-label="Course enrolment"
      className="course-sticky fixed inset-x-0 bottom-0 z-40 border-t border-brand-bright/50 bg-canvas/95 backdrop-blur-md"
      data-shown={visible ? '' : undefined}
      inert={!visible}
    >
      <div className="container-x flex items-center justify-between gap-3 py-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 truncate text-[0.95rem] font-semibold">
            <span aria-hidden="true" className="course-live relative inline-flex size-2 shrink-0 rounded-full bg-[#3ddc84]" />
            <span className="truncate sm:hidden">{startLabel ? `New batch ${startLabel}` : '90-day marketing course'}</span>
            <span className="hidden truncate sm:inline">{name}{startLabel ? <span className="font-normal text-fg-2"> · {startLabel}</span> : null}</span>
          </p>
          <div className="hidden items-center gap-4 sm:flex">
            <p className="text-[0.85rem] text-fg-2"><span className="nums font-semibold text-fg">{price}</span> or {monthly} a month on 0% EMI</p>
            {clock ? <div className="hidden lg:block"><Countdown deadline={clock.at} label={clock.label} suffix={clock.suffix} closed={clock.closed} compact /></div> : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button to="/courses" arrow track="site-course-bar">See the course</Button>
          <button
            type="button"
            aria-label="Close the course bar"
            onClick={() => {
              sessionStorage.setItem(KEY, '1')
              setClosed(true)
            }}
            className="inline-flex size-11 items-center justify-center rounded-[0.3rem] text-fg-2 hover:bg-canvas-2 hover:text-fg"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
      </div>
    </div>
  )
}
