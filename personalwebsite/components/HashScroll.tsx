'use client'

import { useEffect } from 'react'

// Arriving from the other page at a section link (/#clients): the router scrolls before the page has
// laid out, so the target drifts. Once the page is in place, bring the section to the top again.
export function HashScroll() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1))
    if (!id) return
    const align = () => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' })
    const frame = requestAnimationFrame(() => requestAnimationFrame(align))
    // Fonts and photographs above the section can still change its position shortly after arrival.
    const settle = window.setTimeout(align, 450)
    return () => { cancelAnimationFrame(frame); window.clearTimeout(settle) }
  }, [])
  return null
}
