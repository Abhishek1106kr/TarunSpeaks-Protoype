'use client'

import { useEffect } from 'react'

// Photographs show a skeleton until they arrive. This marks each image (and each video's poster
// frame) as ready once it has loaded, which switches its skeleton off. It runs after hydration, so
// the server HTML and the first client render stay identical.
export function ImageReady() {
  useEffect(() => {
    const mark = (node: EventTarget | null) => {
      if (node instanceof HTMLImageElement) node.dataset.ready = ''
      if (node instanceof HTMLVideoElement) node.closest('.clip-frame')?.setAttribute('data-ready', '')
    }
    document.querySelectorAll('img').forEach((image) => { if (image.complete) mark(image) })
    const onLoad = (event: Event) => mark(event.target)
    // A failed image ends its skeleton too, so nothing shimmers forever.
    document.addEventListener('load', onLoad, true)
    document.addEventListener('error', onLoad, true)
    document.addEventListener('loadeddata', onLoad, true)
    // Each video's poster is fetched as an image so its frame knows when the poster is in.
    document.querySelectorAll<HTMLVideoElement>('.clip-frame video[poster]').forEach((video) => {
      const poster = new Image()
      poster.onload = poster.onerror = () => mark(video)
      poster.src = video.poster
    })
    return () => {
      document.removeEventListener('load', onLoad, true)
      document.removeEventListener('error', onLoad, true)
      document.removeEventListener('loadeddata', onLoad, true)
    }
  }, [])
  return null
}
