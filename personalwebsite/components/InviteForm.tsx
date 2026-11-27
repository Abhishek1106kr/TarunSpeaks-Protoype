'use client'

import { useState, type FormEvent } from 'react'
import { contact, formats } from '../data/content'

// There is no server delivery yet, so this only prepares an email in the visitor's own mail app.
// It must never say a message was sent.
export function InviteForm() {
  const [draft, setDraft] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const value = (key: string) => String(data.get(key) ?? '').trim()
    const subject = `Speaking invitation: ${value('organisation')}`
    const body = [
      `Hi Tarun,`,
      ``,
      `My name is ${value('name')} from ${value('organisation')}.`,
      `Format: ${value('format')}`,
      `Date and city: ${value('when') || 'To be decided'}`,
      ``,
      value('message'),
    ].join('\n')
    const href = `mailto:${contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    setDraft(href)
    window.location.href = href
  }

  return (
    <form className="form" onSubmit={submit} action={`mailto:${contact.email}`} method="post" encType="text/plain">
      <label className="field">
        <span>Your name</span>
        <input name="name" autoComplete="name" required />
      </label>
      <label className="field">
        <span>Organisation</span>
        <input name="organisation" autoComplete="organization" required />
      </label>
      <label className="field">
        <span>Format</span>
        <select name="format" defaultValue={formats[0].title}>
          {formats.map((format) => <option key={format.title}>{format.title}</option>)}
          <option>Consultation</option>
          <option>Not sure yet</option>
        </select>
      </label>
      <label className="field">
        <span>Date and city (optional)</span>
        <input name="when" />
      </label>
      <label className="field field-wide">
        <span>Who will be in the room, and what should they leave with?</span>
        <textarea name="message" rows={4} required />
      </label>
      <div className="field-wide form-foot">
        <button type="submit" className="button button-brand">Write the email</button>
        <p>This opens your email app with the details filled in. Nothing is sent until you press send there.</p>
      </div>
      <p className="field-wide form-note" role="status">
        {draft && <>If your email app did not open, <a href={draft}>try the link again</a> or write to {contact.email}.</>}
      </p>
    </form>
  )
}
