'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useTransition } from 'react'
import { MailOpen, Mail } from 'lucide-react'
import { setInboxReadAction } from '@/lib/actions/inbox'
import { toast } from '@/components/Toaster'

// Opening an unread item marks it read once; the button flips it back to unread (or read again).
export function ReadToggle({ id, read, autoMark }: { id: string; read: boolean; autoMark: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const marked = useRef<string | null>(null)

  useEffect(() => {
    if (!autoMark || read || marked.current === id) return
    marked.current = id
    start(async () => {
      const result = await setInboxReadAction(id, true)
      if (result.ok) router.refresh()
    })
  }, [id, read, autoMark, router])

  function flip() {
    start(async () => {
      const result = await setInboxReadAction(id, !read)
      if (result.error) toast(result.error, 'error')
      else {
        // Keep it unread: stop the auto-mark from flipping it straight back.
        marked.current = id
        toast(read ? 'Marked unread' : 'Marked read')
        router.refresh()
      }
    })
  }

  return (
    <button type="button" className="btn btn-quiet btn-tiny" onClick={flip} disabled={pending} aria-disabled={pending}>
      {read ? <Mail className="icon-sm" aria-hidden="true" /> : <MailOpen className="icon-sm" aria-hidden="true" />}
      {read ? 'Mark unread' : 'Mark read'}
    </button>
  )
}
