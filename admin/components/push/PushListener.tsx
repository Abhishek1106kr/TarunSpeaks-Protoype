'use client'

import { useEffect, useState } from 'react'
import { toast } from '@/components/Toaster'
import type { PublicFirebaseConfig } from '@/lib/push-config'
import { PUSH_CHANGED, messagingFor, storedToken } from './client'

// Mounted in the signed-in shell. While a panel tab is in front, FCM hands messages to the page instead of the
// service worker; show them as a toast with a link. Does nothing unless this browser turned notifications on.
export function PushListener({ config }: { config: PublicFirebaseConfig | null }) {
  // Bumped when Settings turns notifications on or off in this tab.
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1)
    window.addEventListener(PUSH_CHANGED, bump)
    return () => window.removeEventListener(PUSH_CHANGED, bump)
  }, [])
  useEffect(() => {
    if (!config || typeof window === 'undefined' || !('Notification' in window)) return
    if (Notification.permission !== 'granted' || !storedToken()) return
    let unsubscribe: (() => void) | undefined
    let cancelled = false
    ;(async () => {
      try {
        const { onMessage } = await import('firebase/messaging')
        const messaging = await messagingFor(config)
        if (cancelled) return
        unsubscribe = onMessage(messaging, (payload) => {
          const data = payload.data ?? {}
          const title = data.title ?? payload.notification?.title ?? 'Notification'
          const body = data.body ?? payload.notification?.body ?? ''
          const link = data.link?.startsWith('/') && !data.link.startsWith('//') ? data.link : undefined
          toast(body ? `${title}: ${body}` : title, 'info', link ? { href: link, linkLabel: 'Open' } : undefined)
        })
      } catch {
        // Foreground display is a convenience; background notifications still arrive through the worker.
      }
    })()
    return () => {
      cancelled = true
      unsubscribe?.()
    }
  }, [config, version])
  return null
}
