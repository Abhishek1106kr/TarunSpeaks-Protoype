'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'

// A fine grid that follows the mouse over a photograph and leaves a short trail of lit squares.
// Decoration only: it ignores pointer events and is off for touch and reduced motion.
const cell = 18
const radius = 150
const trailMs = 650
const lineColour = '142, 155, 255' // --brand-text
const fillColour = '42, 63, 214' // --brand-bright
const query = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'

function subscribe(onStoreChange: () => void) {
  const media = window.matchMedia(query)
  media.addEventListener('change', onStoreChange)
  return () => media.removeEventListener('change', onStoreChange)
}

export function TinyGrid() {
  const enabled = useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const host = canvas?.parentElement
    const context = canvas?.getContext('2d')
    if (!canvas || !host || !context) return

    const trail = new Map<string, { column: number; row: number; litAt: number }>()
    let pointer: { x: number; y: number } | null = null
    let last: { x: number; y: number } | null = null
    let client: { x: number; y: number } | null = null
    let frame = 0

    const light = (x: number, y: number, now: number) => {
      const column = Math.floor(x / cell)
      const row = Math.floor(y / cell)
      trail.set(`${column}:${row}`, { column, row, litAt: now })
    }

    const draw = (now: number) => {
      frame = 0
      const { clientWidth: width, clientHeight: height } = canvas
      const ratio = window.devicePixelRatio || 1
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio)
        canvas.height = Math.round(height * ratio)
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      context.clearRect(0, 0, width, height)

      if (pointer) {
        const fade = context.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, radius)
        fade.addColorStop(0, `rgba(${lineColour}, 0.75)`)
        fade.addColorStop(1, `rgba(${lineColour}, 0)`)
        context.strokeStyle = fade
        context.lineWidth = 1
        context.beginPath()
        for (let x = Math.floor((pointer.x - radius) / cell) * cell; x <= pointer.x + radius; x += cell) {
          context.moveTo(x + 0.5, pointer.y - radius)
          context.lineTo(x + 0.5, pointer.y + radius)
        }
        for (let y = Math.floor((pointer.y - radius) / cell) * cell; y <= pointer.y + radius; y += cell) {
          context.moveTo(pointer.x - radius, y + 0.5)
          context.lineTo(pointer.x + radius, y + 0.5)
        }
        context.stroke()
      }

      // The square under a resting pointer stays lit; the rest fade out.
      if (pointer) light(pointer.x, pointer.y, now)
      for (const [key, square] of trail) {
        const strength = 1 - Math.max(0, now - square.litAt) / trailMs
        if (strength <= 0) {
          trail.delete(key)
          continue
        }
        context.fillStyle = `rgba(${fillColour}, ${0.7 * strength})`
        context.fillRect(square.column * cell + 1, square.row * cell + 1, cell - 1, cell - 1)
      }

      // Keep drawing only while something is still fading.
      if (trail.size > (pointer ? 1 : 0)) request()
    }

    const request = () => {
      if (!frame) frame = window.requestAnimationFrame(draw)
    }

    const place = () => {
      if (!client) return
      const box = canvas.getBoundingClientRect()
      pointer = { x: client.x - box.left, y: client.y - box.top }
    }

    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      client = { x: event.clientX, y: event.clientY }
      place()
      if (!pointer) return
      const now = performance.now()
      // Fill the gaps when the mouse moves quickly.
      if (last) {
        const steps = Math.min(40, Math.ceil(Math.hypot(pointer.x - last.x, pointer.y - last.y) / cell))
        for (let step = 1; step < steps; step += 1) {
          light(last.x + ((pointer.x - last.x) * step) / steps, last.y + ((pointer.y - last.y) * step) / steps, now)
        }
      }
      last = pointer
      request()
    }

    const leave = () => {
      client = null
      pointer = null
      last = null
      request()
    }

    const scroll = () => {
      if (!client) return
      const box = host.getBoundingClientRect()
      if (client.y < box.top || client.y > box.bottom) leave()
      else {
        place()
        last = pointer
        request()
      }
    }

    host.addEventListener('pointermove', move)
    host.addEventListener('pointerleave', leave)
    window.addEventListener('scroll', scroll, { passive: true })

    return () => {
      host.removeEventListener('pointermove', move)
      host.removeEventListener('pointerleave', leave)
      window.removeEventListener('scroll', scroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [enabled])

  if (!enabled) return null

  return <canvas ref={canvasRef} className="tiny-grid" aria-hidden="true" />
}
