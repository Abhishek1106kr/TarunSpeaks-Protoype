'use client'

import Image from 'next/image'
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { groups, type Group, type Photo, wall } from '../data/hall'

type Filter = Group | 'all'

// Uses the browser's view transitions where they exist and motion is welcome; otherwise just updates.
function transition(update: () => void | Promise<void>) {
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    void update()
    return null
  }
  return document.startViewTransition(update)
}

export function PhotoWall() {
  const [filter, setFilter] = useState<Filter>('all')
  // Tiles are named only while the wall rearranges, so they never float above the open photo.
  const [arranging, setArranging] = useState(false)
  const [open, setOpen] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const grid = useRef<HTMLUListElement>(null)
  const swipe = useRef<number | null>(null)
  const photos: Photo[] = filter === 'all' ? wall : wall.filter((photo) => photo.group === filter)
  const current = open === null ? null : photos[open]

  const choose = (next: Filter) => {
    if (next === filter) return
    flushSync(() => setArranging(true))
    const running = transition(() => flushSync(() => setFilter(next)))
    if (running) void running.finished.finally(() => setArranging(false))
    else setArranging(false)
  }

  const thumbnail = (index: number) => grid.current?.querySelectorAll('img')[index]

  // The thumbnail grows into the large photograph, so it is clear which one was opened.
  const show = (index: number, event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return
    event.preventDefault()
    const from = thumbnail(index)
    if (from) from.style.viewTransitionName = 'hall-photo'
    const running = transition(async () => {
      if (from) from.style.viewTransitionName = ''
      flushSync(() => setOpen(index))
      dialog.current?.showModal()
      dialog.current?.querySelector<HTMLButtonElement>('[data-close]')?.focus()
      const large = dialog.current?.querySelector('img')
      if (large) await Promise.race([large.decode().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 600))])
    })
    void running?.finished.catch(() => {})
  }

  const close = () => {
    const index = open
    if (index === null) return
    const to = thumbnail(index)
    const running = transition(() => {
      dialog.current?.close()
      flushSync(() => setOpen(null))
      if (to) {
        to.style.viewTransitionName = 'hall-photo'
        to.closest('a')?.focus({ preventScroll: true })
        to.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      }
    })
    const clear = () => { if (to) to.style.viewTransitionName = '' }
    if (running) void running.finished.finally(clear)
    else clear()
  }

  const step = (by: number) => setOpen((index) => (index === null ? index : (index + by + photos.length) % photos.length))

  // Fetch the neighbours early so that arrows feel immediate.
  useEffect(() => {
    if (open === null) return
    for (const by of [-1, 1]) new window.Image().src = photos[(open + by + photos.length) % photos.length].src
  }, [open, photos])

  const swipeEnd = (event: PointerEvent) => {
    if (swipe.current === null) return
    const moved = event.clientX - swipe.current
    swipe.current = null
    if (Math.abs(moved) > 60) step(moved < 0 ? 1 : -1)
  }

  return (
    <>
      <div className="wrap">
        <div className="filters wall-filters" role="group" aria-label="Filter photographs">
          {[{ id: 'all' as const, label: 'Everything' }, ...groups].map((option) => (
            <button key={option.id} type="button" aria-pressed={filter === option.id} onClick={() => choose(option.id)}>
              {option.label}
              <span>{option.id === 'all' ? wall.length : wall.filter((photo) => photo.group === option.id).length}</span>
            </button>
          ))}
        </div>
      </div>

      <ul className="wall" ref={grid}>
        {photos.map((photo, index) => (
          <li key={photo.source} data-reveal="wipe" style={arranging ? { viewTransitionName: `wall-${photo.source}` } : undefined}>
            {/* A plain link to the file, so the photograph still opens without JavaScript. */}
            <a href={photo.src} onClick={(event) => show(index, event)}>
              <span className="wall-frame">
                <Image src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} sizes="(max-width: 640px) 50vw, (max-width: 1100px) 33vw, 25vw" />
              </span>
              <span className="wall-caption">{photo.caption}</span>
            </a>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        className="viewer"
        aria-label="Photograph viewer"
        onCancel={(event) => { event.preventDefault(); close() }}
        onClose={() => setOpen(null)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') step(1)
          if (event.key === 'ArrowLeft') step(-1)
        }}
        onClick={(event) => { if (event.target === event.currentTarget) close() }}
      >
        {current && (
          <>
            <figure onPointerDown={(event) => { swipe.current = event.clientX }} onPointerUp={swipeEnd}>
              {/* eslint-disable-next-line @next/next/no-img-element -- the original file, sized by the viewer */}
              <img key={current.source} src={current.src} alt={current.alt} width={current.width} height={current.height} draggable={false} />
              <figcaption aria-live="polite">{current.caption}<span>{(open ?? 0) + 1} of {photos.length}</span></figcaption>
            </figure>
            <div className="viewer-controls">
              <button type="button" onClick={() => step(-1)} aria-label="Previous photograph">←</button>
              <button type="button" onClick={close} data-close>Close</button>
              <button type="button" onClick={() => step(1)} aria-label="Next photograph">→</button>
            </div>
          </>
        )}
      </dialog>
    </>
  )
}
