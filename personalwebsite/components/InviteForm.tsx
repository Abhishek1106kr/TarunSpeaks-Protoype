'use client'

import { useActionState, useEffect, useRef } from 'react'
import { submitInvite } from '../app/actions'
import type { InviteFields, InviteState } from '../app/invite'
import { contact, formats } from '../data/content'

const empty: InviteFields = { name: '', email: '', organisation: '', format: formats[0].title, when: '', message: '' }

// A prepared email, offered only when the form could not deliver the invitation itself.
function mailtoFor(values: InviteFields) {
  const subject = `Speaking invitation: ${values.organisation}`
  const body = [`Hi Tarun,`, ``, `My name is ${values.name} from ${values.organisation} (${values.email}).`, `Format: ${values.format}`, `Date and city: ${values.when || 'To be decided'}`, ``, values.message].join('\n')
  return `mailto:${contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

// Sends the invitation through the site's server. It says "sent" only after delivery succeeded.
export function InviteForm() {
  const [state, action, pending] = useActionState<InviteState, FormData>(submitInvite, { status: 'idle' })
  const started = useRef<HTMLInputElement>(null)
  const status = useRef<HTMLParagraphElement>(null)

  useEffect(() => { if (started.current && !started.current.value) started.current.value = String(Date.now()) }, [])
  useEffect(() => {
    if (state.status === 'idle') return
    // Until direct sending is connected, the invitation goes out through the visitor's own email app.
    if (state.status === 'not-sent' && state.reason === 'unconfigured') window.location.href = mailtoFor(state.values)
    status.current?.focus()
  }, [state])

  if (state.status === 'sent') {
    return (
      <div className="form form-done" role="status" tabIndex={-1} ref={status}>
        <h3>Thank you. Your invitation is with my team.</h3>
        <p>We reply from {contact.email}. For anything urgent, call {contact.phone.label}.</p>
      </div>
    )
  }

  const values = state.status === 'invalid' || state.status === 'not-sent' ? state.values : empty
  const errors = state.status === 'invalid' ? state.errors : {}
  const field = (name: keyof InviteFields) => ({
    name,
    defaultValue: values[name],
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  })
  const error = (name: keyof InviteFields) => errors[name] && <span className="field-error" id={`${name}-error`}>{errors[name]}</span>

  return (
    // key: a new result remounts the fields, so the values sent back fill them again.
    <form className="form" action={action} key={JSON.stringify(state)} noValidate>
      <label className="field">
        <span>Your name</span>
        <input {...field('name')} autoComplete="name" required />
        {error('name')}
      </label>
      <label className="field">
        <span>Work email</span>
        <input {...field('email')} type="email" autoComplete="email" required />
        {error('email')}
      </label>
      <label className="field">
        <span>Organisation</span>
        <input {...field('organisation')} autoComplete="organization" required />
        {error('organisation')}
      </label>
      <label className="field">
        <span>Format</span>
        <select {...field('format')}>
          {formats.map((format) => <option key={format.title}>{format.title}</option>)}
          <option>Consultation</option>
          <option>Not sure yet</option>
        </select>
        {error('format')}
      </label>
      <label className="field field-wide">
        <span>Date and city (optional)</span>
        <input {...field('when')} />
      </label>
      <label className="field field-wide">
        <span>Who will be in the room, and what should they leave with?</span>
        <textarea {...field('message')} rows={4} required />
        {error('message')}
      </label>
      {/* Spam guards: a field people never see, and when the form was opened. */}
      <label className="visually-hidden" aria-hidden="true">
        Leave this empty
        <input name="company_website" tabIndex={-1} autoComplete="off" />
      </label>
      <input type="hidden" name="started_at" ref={started} />
      <div className="field-wide form-foot">
        <button type="submit" className="button button-brand" disabled={pending}>{pending ? 'Sending…' : 'Send the invitation'}</button>
        <p>My team replies from {contact.email}.</p>
      </div>
      <p className="field-wide form-note" role="status" tabIndex={-1} ref={status}>
        {state.status === 'invalid' && 'Please check the highlighted fields.'}
        {state.status === 'not-sent' && state.reason === 'unconfigured' && (
          <>Your email app is opening with your invitation written out. Press send there. If it does not open, <a href={mailtoFor(state.values)}>open it here</a> or write to {contact.email}.</>
        )}
        {state.status === 'not-sent' && state.reason === 'failed' && (
          <>Something went wrong on our side. Please try again, or <a href={mailtoFor(state.values)}>send it by email</a>.</>
        )}
      </p>
    </form>
  )
}
