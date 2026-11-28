'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'

// Port of the company site's grid spotlight (nextjs/components/home/GridSpotlight.tsx).
// It only decorates: it ignores pointer events and is off for touch and reduced motion.
const gridSize = 56
const query = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'

function subscribe(onStoreChange: () => void) {
  const media = window.matchMedia(query)
  media.addEventListener('change', onStoreChange)
  return () => media.removeEventListener('change', onStoreChange)
}

export function GridSpotlight() {
  const enabled = useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!enabled || !root) return

    let frame = 0
    let pointerX = 0
    let pointerY = 0
    let hasPointer = false

    const update = () => {
      frame = 0
      const scrollY = window.scrollY
      root.style.setProperty('--grid-y', `${-(scrollY % gridSize)}px`)
      if (!hasPointer) return

      const cellX = Math.floor(pointerX / gridSize) * gridSize
      const cellY = Math.floor((pointerY + scrollY) / gridSize) * gridSize - scrollY
      root.style.setProperty('--x', `${pointerX}px`)
      root.style.setProperty('--y', `${pointerY}px`)
      root.style.setProperty('--cell-x', `${cellX}px`)
      root.style.setProperty('--cell-y', `${cellY}px`)
    }

    const requestUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }

    const move = (event: PointerEvent) => {
      pointerX = event.clientX
      pointerY = event.clientY
      hasPointer = true
      // A photograph with its own fine grid takes over while the pointer is on it.
      const hasOwnGrid = event.target instanceof Element && event.target.closest('[data-tiny-grid]')
      root.style.opacity = hasOwnGrid ? '0' : '1'
      requestUpdate()
    }

    const leave = () => {
      hasPointer = false
      root.style.opacity = '0'
    }

    window.addEventListener('pointermove', move)
    document.documentElement.addEventListener('pointerleave', leave)
    window.addEventListener('scroll', requestUpdate, { passive: true })
    requestUpdate()

    return () => {
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
      window.removeEventListener('scroll', requestUpdate)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [enabled])

  if (!enabled) return null

  return (
    <div ref={rootRef} className="grid-spotlight" aria-hidden="true">
      <div className="grid-spotlight-lines" />
      <div className="grid-spotlight-cell" />
    </div>
  )
}
