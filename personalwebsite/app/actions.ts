'use server'

import { formats } from '../data/content'
import type { InviteErrors, InviteFields, InviteState } from './invite'

// Mirrors the company site's enquiry action (nextjs/app/contact/actions.ts): the same delivery
// channels, the same spam guards and the same honest states.
const limits: Record<keyof InviteFields, number> = { name: 100, email: 200, organisation: 150, format: 40, when: 120, message: 3000 }
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const formatOptions = [...formats.map((format) => format.title), 'Consultation', 'Not sure yet']
const MIN_FILL_MS = 2500

const read = (formData: FormData, key: keyof InviteFields) => String(formData.get(key) ?? '').trim().slice(0, limits[key])

function validate(values: InviteFields) {
  const errors: InviteErrors = {}
  if (!values.name) errors.name = 'Please enter your name.'
  if (!values.email) errors.email = 'Please enter your work email.'
  else if (!emailPattern.test(values.email)) errors.email = 'Please enter a valid email address, like name@company.com.'
  if (!values.organisation) errors.organisation = 'Please enter your organisation.'
  if (!formatOptions.includes(values.format)) errors.format = 'Please choose a format.'
  if (values.message.length < 10) errors.message = 'Please tell me a little about the room (at least 10 characters).'
  return errors
}

// Delivery channels, set as server-only environment variables. Returns false when none is set;
// throws when a configured channel fails.
async function deliver(values: InviteFields): Promise<boolean> {
  const subject = `Speaking invitation: ${values.format}, ${values.organisation}`
  const text = [
    `Name: ${values.name}`,
    `Email: ${values.email}`,
    `Organisation: ${values.organisation}`,
    `Format: ${values.format}`,
    `Date and city: ${values.when || 'Not provided'}`,
    '',
    values.message,
  ].join('\n')

  const webhook = process.env.CONTACT_WEBHOOK_URL
  if (webhook) {
    const response = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject, text, source: 'Portfolio invite form', ...values, submittedAt: new Date().toISOString() }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) throw new Error(`Webhook responded ${response.status}`)
    return true
  }

  const { RESEND_API_KEY: apiKey, CONTACT_TO_EMAIL: to, CONTACT_FROM_EMAIL: from } = process.env
  if (apiKey && to && from) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: to.split(','), reply_to: values.email, subject, text }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) throw new Error(`Resend responded ${response.status}`)
    return true
  }

  return false
}

export async function submitInvite(_previous: InviteState, formData: FormData): Promise<InviteState> {
  const values: InviteFields = {
    name: read(formData, 'name'),
    email: read(formData, 'email'),
    organisation: read(formData, 'organisation'),
    format: read(formData, 'format'),
    when: read(formData, 'when'),
    message: read(formData, 'message'),
  }

  // Validate first: a person who submits too early must see their errors, never a spam-guard response.
  const errors = validate(values)
  if (Object.keys(errors).length) return { status: 'invalid', errors, values }

  // Spam guards on otherwise valid submissions: a hidden field people never fill, and a minimum time
  // on the form. Bots get a quiet "sent" and nothing is delivered.
  const honeypot = String(formData.get('company_website') ?? '')
  const startedAt = Number(formData.get('started_at') ?? 0)
  if (honeypot || (startedAt && Date.now() - startedAt < MIN_FILL_MS)) return { status: 'sent' }

  try {
    const delivered = await deliver(values)
    return delivered ? { status: 'sent' } : { status: 'not-sent', reason: 'unconfigured', values }
  } catch (error) {
    console.error('Invite delivery failed', error)
    return { status: 'not-sent', reason: 'failed', values }
  }
}
