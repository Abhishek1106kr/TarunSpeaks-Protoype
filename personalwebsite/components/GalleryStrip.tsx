'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

// Native horizontal scrolling, with arrows and a progress line. Page scroll is never taken over.
export function GalleryStrip({ children }: { children: ReactNode }) {
  const strip = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  const [edge, setEdge] = useState({ start: true, end: false })

  const update = useCallback(() => {
    const node = strip.current
    if (!node) return
    const max = node.scrollWidth - node.clientWidth
    const seen = node.scrollWidth ? (node.clientWidth + node.scrollLeft) / node.scrollWidth : 1
    if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, seen)})`
    const start = node.scrollLeft <= 4
    const end = node.scrollLeft >= max - 4
    setEdge((previous) => (previous.start === start && previous.end === end ? previous : { start, end }))
  }, [])

  useEffect(() => {
    const node = strip.current
    if (!node) return
    const observer = new ResizeObserver(update)
    observer.observe(node)
    node.querySelectorAll('figure').forEach((figure) => observer.observe(figure))
    return () => observer.disconnect()
  }, [update])

  const move = (direction: 1 | -1) => {
    const node = strip.current
    if (!node) return
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    node.scrollBy({ left: direction * node.clientWidth * 0.7, behavior: smooth ? 'smooth' : 'auto' })
  }

  return (
    <>
      <div className="strip" ref={strip} onScroll={update} role="region" aria-label="Session photographs" tabIndex={0}>
        {children}
      </div>
      <div className="strip-controls wrap">
        <span className="strip-track" aria-hidden="true"><span ref={bar} /></span>
        <button type="button" onClick={() => move(-1)} disabled={edge.start} aria-label="Previous photographs">&#8592;</button>
        <button type="button" onClick={() => move(1)} disabled={edge.end} aria-label="Next photographs">&#8594;</button>
      </div>
    </>
  )
}
