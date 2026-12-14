'use client'

import { useEffect, useRef } from 'react'
import { track, type EventProps } from '../../lib/analytics'

type Stage = 'idle' | 'form' | 'payment_window' | 'paid'

// Funnel events for a checkout panel. `engaged()` on the first interaction, `opened()` when the Razorpay window
// opens, `paid()` after the server verified the payment. If the visitor leaves after engaging and before paying,
// checkout_abandoned is sent once, with the stage they reached. No personal data goes into any event.
export function useCheckoutTracking(base: EventProps) {
  const stage = useRef<Stage>('idle')
  const props = useRef(base)
  useEffect(() => {
    props.current = base
  })

  useEffect(() => {
    const leave = () => {
      if (stage.current === 'form' || stage.current === 'payment_window') {
        track('checkout_abandoned', { ...props.current, stage: stage.current, transport_type: 'beacon' })
        stage.current = 'idle'
      }
    }
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      leave() // client-side navigation away also counts
    }
  }, [])

  return {
    engaged: () => {
      if (stage.current === 'idle') stage.current = 'form'
    },
    opened: () => {
      stage.current = 'payment_window'
    },
    dismissed: () => {
      track('checkout_abandoned', { ...props.current, stage: 'payment_window' })
      stage.current = 'form'
    },
    failed: (reason: string) => track('payment_failed', { ...props.current, reason: reason.slice(0, 80) }),
    paid: (value: number) => {
      stage.current = 'paid'
      track('payment_succeeded', { ...props.current, value, currency: 'INR' })
    },
  }
}
