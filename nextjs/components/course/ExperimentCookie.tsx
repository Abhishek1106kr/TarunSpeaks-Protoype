'use client'

import { useEffect } from 'react'

// Stores the variant the server just rendered, so the visitor sees the same one on every visit for 30 days.
export function ExperimentCookie({ name, value }: { name: string; value: string }) {
  useEffect(() => {
    document.cookie = `ts_exp_${name}=${encodeURIComponent(value)}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`
  }, [name, value])
  return null
}
