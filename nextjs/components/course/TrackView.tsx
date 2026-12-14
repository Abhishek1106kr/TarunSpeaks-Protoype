'use client'

import { useEffect, useRef } from 'react'
import { track, type AnalyticsEvent, type EventProps } from '../../lib/analytics'

// Fires an event once: on mount, or (with `watch`) the first time the element with that id scrolls into view.
export function TrackView({ event, props, watch }: { event: AnalyticsEvent; props?: EventProps; watch?: string }) {
  const sent = useRef(false)
  const key = JSON.stringify(props ?? {})
  useEffect(() => {
    const data = JSON.parse(key) as EventProps
    const send = () => {
      if (sent.current) return
      sent.current = true
      track(event, data)
    }
    if (!watch) return send()
    const el = document.getElementById(watch)
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        send()
        io.disconnect()
      }
    }, { threshold: 0.35 })
    io.observe(el)
    return () => io.disconnect()
  }, [event, key, watch])
  return null
}
