'use client'

import { useEffect, useState } from 'react'

// The section being read is the last one whose top has passed the upper part of the screen.
// Reaching `end`, when given, means none of them is being read any more.
export function useCurrentSection(ids: string[], end?: string) {
  const [current, setCurrent] = useState('')
  const key = ids.join()

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const line = window.innerHeight * 0.4
      const passed = (id: string) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line
      let found = ''
      for (const id of key.split(',')) if (passed(id)) found = id
      setCurrent(end && passed(end) ? '' : found)
    }
    const request = () => { if (!frame) frame = window.requestAnimationFrame(update) }
    window.addEventListener('scroll', request, { passive: true })
    window.addEventListener('resize', request)
    request()
    return () => {
      window.removeEventListener('scroll', request)
      window.removeEventListener('resize', request)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [key, end])

  return current
}
