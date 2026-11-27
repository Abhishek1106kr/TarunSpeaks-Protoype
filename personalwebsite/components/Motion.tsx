'use client'

import { useEffect } from 'react'

// Reveals play once. Elements are hidden only after this runs, and only when they start below the
// fold, so the page is complete without JavaScript and nothing on screen flickers.
export function Motion() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const reveal = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.setAttribute('data-state', 'shown')
        reveal.unobserve(entry.target)
      }
    }, { rootMargin: '0px 0px -10% 0px' })

    const targets = [...document.querySelectorAll('[data-reveal]')]
    for (const target of targets) {
      if (target.getBoundingClientRect().top < window.innerHeight) continue
      target.setAttribute('data-state', 'waiting')
      reveal.observe(target)
    }

    // Lights up whichever story chapter is crossing the middle of the screen.
    const chapters = new IntersectionObserver((entries) => {
      for (const entry of entries) entry.target.toggleAttribute('data-current', entry.isIntersecting)
    }, { rootMargin: '-45% 0px -45% 0px' })
    document.querySelectorAll('[data-chapter]').forEach((chapter) => chapters.observe(chapter))

    return () => {
      reveal.disconnect()
      chapters.disconnect()
      targets.forEach((target) => target.removeAttribute('data-state'))
    }
  }, [])

  return null
}
