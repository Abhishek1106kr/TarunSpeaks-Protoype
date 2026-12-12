'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell, CircleAlert, CircleCheck } from 'lucide-react'

type Toast = { id: number; message: string; tone: 'ok' | 'error' | 'info'; href?: string; linkLabel?: string }

// Any component can confirm an action with toast('Saved'); the Toaster in the shell shows it for a few seconds.
// Optional link: toast('New enquiry', 'info', { href: '/inbox', linkLabel: 'Open' }).
export function toast(message: string, tone: Toast['tone'] = 'ok', link?: { href: string; linkLabel?: string }) {
  window.dispatchEvent(new CustomEvent('admin-toast', { detail: { message, tone, ...link } }))
}

export function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([])
  useEffect(() => {
    let id = 0
    function onToast(event: Event) {
      const { message, tone, href, linkLabel } = (event as CustomEvent<Omit<Toast, 'id'>>).detail
      const next = { id: ++id, message, tone, href, linkLabel }
      setToasts((list) => [...list.slice(-2), next])
      // Toasts with a link stay longer, so there is time to reach it.
      setTimeout(() => setToasts((list) => list.filter((t) => t.id !== next.id)), href ? 9000 : 3600)
    }
    window.addEventListener('admin-toast', onToast)
    return () => window.removeEventListener('admin-toast', onToast)
  }, [])
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div className="toast" key={t.id} data-tone={t.tone}>
          {t.tone === 'error' ? <CircleAlert className="icon" aria-hidden="true" /> : t.tone === 'info' ? <Bell className="icon" aria-hidden="true" /> : <CircleCheck className="icon" aria-hidden="true" />}
          <span className="toast-text">{t.message}</span>
          {t.href ? (
            <Link className="toast-link" href={t.href} onClick={() => setToasts((list) => list.filter((x) => x.id !== t.id))}>
              {t.linkLabel ?? 'Open'}
            </Link>
          ) : null}
        </div>
      ))}
    </div>
  )
}
