'use client'

import { useEffect, useRef, useState } from 'react'

type ClipProps = { src: string; poster: string; label: string; caption: string; className: string }

// A silent, looping clip. It plays only while on screen. There is no visible button: clicking, tapping
// or pressing Enter on the video pauses or plays it. With reduced motion it waits for the visitor. Without JavaScript the browser's own controls are shown.
export function Clip({ src, poster, label, caption, className }: ClipProps) {
  const video = useRef<HTMLVideoElement>(null)
  // Remembers an explicit pause, so scrolling back does not restart the clip.
  const choice = useRef<'play' | 'pause' | null>(null)
  const [playing, setPlaying] = useState(false)
  const [enhanced, setEnhanced] = useState(false)

  useEffect(() => {
    const node = video.current
    if (!node) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const frame = window.requestAnimationFrame(() => setEnhanced(true))

    const observer = new IntersectionObserver(([entry]) => {
      const wanted = choice.current === 'play' || (choice.current === null && !reduced)
      // A browser may refuse autoplay. A click on the video then starts it.
      if (entry.isIntersecting && wanted) node.play().catch(() => {})
      else if (!entry.isIntersecting) node.pause()
    }, { threshold: 0.4 })
    observer.observe(node)

    return () => {
      window.cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [])

  const toggle = () => {
    const node = video.current
    if (!node) return
    if (node.paused) {
      choice.current = 'play'
      node.play().catch(() => {})
    } else {
      choice.current = 'pause'
      node.pause()
    }
  }

  return (
    <figure className={`clip ${className}`}>
      <div className="clip-frame">
        <video ref={video} src={src} poster={poster} aria-label={label} muted loop playsInline preload="none" controls={!enhanced} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
        {enhanced && (
          <button type="button" className="clip-toggle" onClick={toggle} aria-label={`${playing ? 'Pause' : 'Play'} video: ${caption}`} />
        )}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}
