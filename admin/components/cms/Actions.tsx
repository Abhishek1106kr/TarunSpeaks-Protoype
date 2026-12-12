'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { RotateCcw, CloudUpload } from 'lucide-react'
import { approveChangeAction, publishSiteAction, rejectChangeAction, rollbackAction } from '@/lib/actions/cms'
import { toast } from '@/components/Toaster'

// Approve or Reject a pending change from the panel (admins). Reject asks for an optional reason first.
export function DecideButtons({ changeId }: { changeId: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState<{ text: string; tone: 'ok' | 'error' } | null>(null)

  function approve() {
    start(async () => {
      const r = await approveChangeAction(changeId)
      const text = r.error ?? r.message ?? 'Approved and published'
      setMessage({ text, tone: r.ok ? 'ok' : 'error' })
      toast(text, r.ok ? 'ok' : 'error')
      router.refresh()
    })
  }
  function reject() {
    start(async () => {
      const r = await rejectChangeAction(changeId, reason.trim() || undefined)
      const text = r.error ?? 'Rejected. Nothing was published.'
      setMessage({ text, tone: r.ok ? 'ok' : 'error' })
      toast(text, r.ok ? 'ok' : 'error')
      if (r.ok) setRejecting(false)
      router.refresh()
    })
  }

  return (
    <div className="cms-decide">
      {rejecting ? (
        <div className="cms-reject">
          <label className="field">
            <span>Reason (optional, the author sees it)</span>
            <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} autoFocus />
          </label>
          <div className="form-actions">
            <button type="button" className="btn btn-danger btn-tiny" onClick={reject} disabled={pending} data-pending={pending}>
              {pending ? 'Rejecting' : 'Reject change'}
            </button>
            <button type="button" className="btn btn-ghost btn-tiny" onClick={() => setRejecting(false)} disabled={pending}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="form-actions">
          <button type="button" className="btn btn-quiet btn-tiny" onClick={() => setRejecting(true)} disabled={pending}>
            Reject
          </button>
          <button type="button" className="btn btn-primary btn-tiny" onClick={approve} disabled={pending} data-pending={pending}>
            {pending ? 'Publishing' : 'Approve and publish'}
          </button>
        </div>
      )}
      {message ? (
        <p className={message.tone === 'ok' ? 'form-ok' : 'form-error'} role="status">
          {message.text}
        </p>
      ) : null}
    </div>
  )
}

// Re-run publishing for a site without a new change, e.g. after a deploy hook failed (admins).
export function PublishAgainButton({ site, label = 'Publish again' }: { site: string; label?: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [result, setResult] = useState<{ text: string; ok: boolean } | null>(null)
  return (
    <span className="cms-inline-action">
      <button
        type="button"
        className="btn btn-quiet btn-tiny"
        disabled={pending}
        data-pending={pending}
        onClick={() =>
          start(async () => {
            const r = await publishSiteAction(site as 'brand' | 'portfolio')
            const text = r.error ?? r.message ?? 'Published'
            setResult({ text, ok: Boolean(r.ok) })
            toast(text, r.ok ? 'ok' : 'error')
            router.refresh()
          })
        }
      >
        <CloudUpload className="icon-xs" aria-hidden="true" />
        {pending ? 'Publishing' : label}
      </button>
      {result ? (
        <span className={result.ok ? 'form-ok' : 'form-error'} role="status">
          {result.text}
        </span>
      ) : null}
    </span>
  )
}

// "Restore this version": proposes a change back to an older value. It still needs approval.
export function RestoreButton({ site, docKey, version }: { site: string; docKey: string; version: number }) {
  const [pending, start] = useTransition()
  const [done, setDone] = useState<{ changeId?: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (done) {
    return (
      <p className="form-ok" role="status">
        Restore proposed. It goes live after approval.{' '}
        <Link href={`/website/changes?status=pending${done.changeId ? `#change-${done.changeId}` : ''}`}>View the change</Link>
      </p>
    )
  }
  return (
    <span className="cms-inline-action">
      <button
        type="button"
        className="btn btn-quiet btn-tiny"
        disabled={pending}
        data-pending={pending}
        onClick={() =>
          start(async () => {
            const r = await rollbackAction(site as 'brand' | 'portfolio', docKey, version)
            if (r.ok) {
              setDone({ changeId: r.changeId })
              toast('Restore sent for approval')
            } else setError(r.error ?? 'Could not propose the restore.')
          })
        }
      >
        <RotateCcw className="icon-xs" aria-hidden="true" />
        {pending ? 'Proposing' : 'Restore this version'}
      </button>
      {error ? (
        <span className="form-error" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  )
}
