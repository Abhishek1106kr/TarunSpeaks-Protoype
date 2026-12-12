'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { CircleAlert, CircleCheck, Send, Undo2, X } from 'lucide-react'
import { proposeChangeAction } from '@/lib/actions/cms'
import { toast } from '@/components/Toaster'
import { setDraft, useSiteDraft } from './draft'
import { DiffList, type DiffRow } from './DiffList'
import { draftDiff, isLayoutValue, itemTitle, same, setAt, type Path } from './json'
import { EditorContext, LayoutEditor, ValueField } from './JsonForm'
import { docHref, siteInfo, type SiteSlug } from './sites'

type Props = { site: SiteSlug; docKey: string; label: string; version: number; value: unknown; imageBase: string | null; isAdmin: boolean }

export function DocumentEditor({ site, docKey, label, version, value, imageBase, isAdmin }: Props) {
  const draft = useSiteDraft(site)
  const mine = draft[docKey]
  const stale = mine && mine.baseVersion !== version
  const current = mine && !stale ? mine.value : value
  const [undo, setUndo] = useState<{ prev: unknown; title: string } | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  // Remount the form after Discard or Undo so local field state (collapsed items, number text) starts fresh.
  const [formKey, setFormKey] = useState(0)

  function commit(next: unknown) {
    if (same(next, value)) setDraft(site, docKey, null)
    else setDraft(site, docKey, { value: next, original: value, baseVersion: version, label })
  }

  const api = useMemo(
    () => ({
      imageBase,
      update: (path: Path, v: unknown) => commit(setAt(current, path, v)),
      removeItem: (listPath: Path, list: unknown[], index: number) => {
        setUndo({ prev: current, title: itemTitle(list[index], index) })
        commit(setAt(current, listPath, list.filter((_, i) => i !== index)))
      },
    }),
    // commit closes over the same inputs
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [current, imageBase, site, docKey, version, label, value],
  )

  const myDiff = useMemo(() => draftDiff(value, current), [value, current])
  const others = Object.entries(draft).filter(([k]) => k !== docKey)
  const anyEdits = Object.keys(draft).length > 0

  // Unsaved-changes guard: edits survive moving between documents (sessionStorage) but not closing the tab.
  useEffect(() => {
    if (!anyEdits) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [anyEdits])

  // Undo stays offered for 12 seconds.
  useEffect(() => {
    if (!undo) return
    const t = setTimeout(() => setUndo(null), 12000)
    return () => clearTimeout(t)
  }, [undo])

  const layout = isLayoutValue(docKey, current)

  return (
    <EditorContext.Provider value={api}>
      {stale ? (
        <div className="notice cms-notice" role="status">
          <CircleAlert className="icon-sm" aria-hidden="true" />
          <p>
            You had unsent edits to this document, but it was published again since. They are set aside so nothing is overwritten.{' '}
            <button type="button" className="btn btn-quiet btn-tiny" onClick={() => setDraft(site, docKey, null)}>
              Discard the old edits
            </button>
          </p>
        </div>
      ) : null}

      <div className="cms-form" key={formKey}>
        {layout ? <LayoutEditor sections={current as { id: string; visible: boolean }[]} /> : <ValueField value={current} path={[]} label={label} />}
      </div>

      <div className="cms-bar" data-visible={myDiff.length > 0 || others.length > 0 || undo !== null}>
        <div className="cms-bar-inner" role="region" aria-label="Unsent changes">
          {undo ? (
            <p className="cms-bar-undo" role="status">
              Removed &ldquo;{undo.title}&rdquo;.
              <button
                type="button"
                className="btn btn-quiet btn-tiny"
                onClick={() => {
                  commit(undo.prev)
                  setUndo(null)
                  setFormKey((k) => k + 1)
                }}
              >
                <Undo2 className="icon-xs" aria-hidden="true" />
                Undo
              </button>
              <button type="button" className="btn btn-ghost btn-icon btn-tiny" aria-label="Dismiss" onClick={() => setUndo(null)}>
                <X className="icon-xs" aria-hidden="true" />
              </button>
            </p>
          ) : null}
          <p className="cms-bar-count" aria-live="polite">
            <b className="num">{myDiff.length}</b> {myDiff.length === 1 ? 'change' : 'changes'} here
            {others.length ? (
              <span className="meta">
                {' '}
                and edits in{' '}
                {others.map(([k, e], i) => (
                  <span key={k}>
                    {i ? ', ' : ''}
                    <Link href={docHref(site, k)}>{e.label}</Link>
                  </span>
                ))}
              </span>
            ) : null}
          </p>
          <span className="grow" />
          <button
            type="button"
            className="btn btn-quiet"
            disabled={!myDiff.length}
            onClick={() => {
              setDraft(site, docKey, null)
              setUndo(null)
              setFormKey((k) => k + 1)
              toast('Edits to this document discarded')
            }}
          >
            Discard
          </button>
          <button type="button" className="btn btn-primary" disabled={!(myDiff.length > 0 && !stale) && others.length === 0} onClick={() => setDialogOpen(true)}>
            <Send className="icon-sm" aria-hidden="true" />
            Propose changes
          </button>
        </div>
      </div>

      {dialogOpen ? <ProposeDialog site={site} isAdmin={isAdmin} skipKey={stale ? docKey : null} onClose={() => setDialogOpen(false)} onSent={() => setFormKey((k) => k + 1)} /> : null}
    </EditorContext.Provider>
  )
}

function ProposeDialog({ site, isAdmin, skipKey, onClose, onSent }: { site: SiteSlug; isAdmin: boolean; skipKey: string | null; onClose: () => void; onSent: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const draft = useSiteDraft(site)
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<{ changeId?: string; mail?: string; emailed?: number; message?: string } | null>(null)
  const [pending, start] = useTransition()
  // Snapshot what is being sent, so the preview does not vanish when the draft clears after sending.
  const [entries] = useState(() => Object.entries(draft).filter(([k]) => k !== skipKey))

  const titleRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    titleRef.current?.focus()
  }, [])

  const rows: DiffRow[] = useMemo(() => entries.flatMap(([key, e]) => draftDiff(e.original, e.value).map((d) => ({ ...d, key, docLabel: e.label }))), [entries])

  function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!title.trim()) {
      setError('Give the change a short title.')
      return
    }
    setError(null)
    start(async () => {
      const edits = Object.fromEntries(entries.map(([k, e]) => [k, e.value]))
      const result = (await proposeChangeAction({ site, edits, title: title.trim(), note: note.trim() || undefined })) as { ok?: boolean; error?: string; changeId?: string; mail?: string; emailed?: number; message?: string }
      if (!result.ok) {
        setError(result.error ?? 'The change could not be sent. Try again.')
        return
      }
      entries.forEach(([k]) => setDraft(site, k, null))
      onSent()
      setSent({ changeId: result.changeId, mail: result.mail, emailed: result.emailed, message: result.message })
    })
  }

  const mailLine = !sent
    ? ''
    : sent.mail === 'sent'
      ? 'The approval email was sent.'
      : sent.mail === 'logged'
        ? 'No email service is set up, so the approval email was saved to the Outbox instead of being sent.'
        : sent.mail === 'queued'
          ? 'The approval email is queued.'
          : sent.mail === 'failed'
            ? 'The approval email could not be sent. An admin can still approve it from Changes.'
            : typeof sent.emailed === 'number'
              ? sent.emailed > 0
                ? `An approval email went to ${sent.emailed === 1 ? 'one approver' : `${sent.emailed} approvers`}.`
                : 'No approver email address is set up, so nobody was emailed. An admin can approve it from Changes.'
              : sent.message
                ? sent.message.replace(/^Sent for approval\.\s*/, '') || 'Admins can approve it from Changes.'
                : 'Admins can approve it from Changes.'

  return (
    <dialog ref={ref} className="cms-dialog" aria-labelledby="propose-title" onClose={onClose} onCancel={(e) => pending && e.preventDefault()}>
      {sent ? (
        <div className="cms-dialog-body">
          <div className="cms-sent">
            <CircleCheck className="icon cms-sent-icon" aria-hidden="true" />
            <h2 id="propose-title">Sent to the owner for approval</h2>
          </div>
          <p>{mailLine}</p>
          <p className="meta">Nothing changes on {siteInfo[site].domain} until the change is approved.</p>
          <div className="form-actions">
            <Link className="btn btn-primary" href={`/website/changes?status=pending${sent.changeId ? `#change-${sent.changeId}` : ''}`}>
              View the change
            </Link>
            {isAdmin && sent.mail !== 'sent' ? (
              <Link className="btn btn-quiet" href="/website/outbox">
                Open the Outbox
              </Link>
            ) : null}
            <button type="button" className="btn btn-ghost" onClick={() => ref.current?.close()}>
              Keep editing
            </button>
          </div>
        </div>
      ) : (
        <form className="cms-dialog-body" onSubmit={submit} noValidate>
          <div className="cms-dialog-head">
            <h2 id="propose-title">Propose changes to {siteInfo[site].name}</h2>
            <button type="button" className="btn btn-ghost btn-icon" aria-label="Close" onClick={() => ref.current?.close()} disabled={pending}>
              <X className="icon" aria-hidden="true" />
            </button>
          </div>
          <p className="meta">The approvers get an email with the changes and Approve and Reject links. The site updates only after approval.</p>
          <label className="field">
            <span>Title</span>
            <input ref={titleRef} className="input" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={140} aria-invalid={Boolean(error && !title.trim())} placeholder="For example: Reorder the home page sections" />
          </label>
          <label className="field">
            <span>Note for the approver (optional)</span>
            <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} rows={3} />
          </label>
          <div className="cms-dialog-diff">
            <h3>
              {rows.length} {rows.length === 1 ? 'change' : 'changes'} in {entries.length} {entries.length === 1 ? 'document' : 'documents'}
            </h3>
            <DiffList rows={rows} limit={80} />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={pending} data-pending={pending}>
              <Send className="icon-sm" aria-hidden="true" />
              {pending ? 'Sending' : 'Send for approval'}
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => ref.current?.close()} disabled={pending}>
              Cancel
            </button>
            <p className="form-error" role="alert">
              {error ? (
                <>
                  <CircleAlert className="icon-sm" aria-hidden="true" />
                  {error}
                </>
              ) : null}
            </p>
          </div>
        </form>
      )}
    </dialog>
  )
}
