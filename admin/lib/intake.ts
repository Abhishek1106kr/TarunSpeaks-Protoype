// Parses the JSON the two sites already POST to CONTACT_WEBHOOK_URL and maps it to CRM records.
// Pure: no database access, so it is unit-tested directly (tests/intake.test.ts).
//
// The three payloads, as built today:
//  - Company enquiry  (nextjs/app/contact/actions.ts, submitEnquiry): subject, text, request, name, email,
//    organisation, role, interest, message, phone, contactMethod, callTime, teamSize, timeline, interestLabel,
//    requestLabel, contactMethodLabel, callTimeLabel, submittedAt. The call preferences also appear inside `text`.
//  - Lead email       (nextjs/app/contact/actions.ts, submitLeadEmail): subject, text, email, submittedAt.
//    The capture point ("Footer email form" or "Floating email-capture widget") is only inside `text`.
//  - Portfolio invite (personalwebsite/app/actions.ts, submitInvite): subject, text, source: 'Portfolio invite form',
//    name, email, organisation, format, when, message, submittedAt.
import { z } from 'zod'
import type { Source } from '@/db/schema'

// Limits mirror the sites' own field limits, with headroom; anything longer is rejected rather than silently cut.
const str = (max: number) => z.string().trim().max(max).optional().default('')

const base = {
  subject: str(400),
  text: str(8000),
  email: z.string().trim().toLowerCase().max(200).pipe(z.email()),
  submittedAt: z.string().trim().max(60).optional(),
}

export const companyEnquirySchema = z.object({
  ...base,
  request: str(40),
  requestLabel: str(100),
  name: z.string().trim().min(1).max(150),
  organisation: z.string().trim().min(1).max(200),
  role: str(150),
  interest: str(60),
  interestLabel: str(100),
  message: str(4000),
  phone: str(40),
  teamSize: str(40),
  timeline: str(40),
  // Added to the brand contact form later; older senders omit them.
  contactMethod: str(40),
  contactMethodLabel: str(100),
  callTime: str(40),
  callTimeLabel: str(100),
})

export const portfolioInviteSchema = z.object({
  ...base,
  source: z.literal('Portfolio invite form'),
  name: z.string().trim().min(1).max(150),
  organisation: z.string().trim().min(1).max(200),
  format: str(80),
  when: str(200),
  message: str(4000),
})

export const leadEmailSchema = z.object(base)

// The company site sends option values for these two fields (labels only appear inside `text`).
// Copied from nextjs/app/contact/enquiry.ts; an unknown value is kept as sent.
const teamSizeLabels: Record<string, string> = { 'under-25': 'Under 25 people', '25-100': '25–100 people', '100-500': '100–500 people', '500-plus': '500+ people', 'not-sure': 'Not sure yet' }
const timelineLabels: Record<string, string> = { 'this-month': 'Within a month', '1-3-months': 'In 1–3 months', later: 'Later this year', exploring: 'Exploring options' }
const labelFor = (labels: Record<string, string>, value: string) => labels[value] ?? value

export type MappedIntake = {
  source: Source
  contact: { email: string; name: string; phone: string | null; jobTitle: string | null }
  organisation: string | null
  lead: { title: string; interest: string | null; details: Record<string, unknown> }
  note: string
  // A bare email capture for someone who already has an open lead becomes a note on that lead, not a new lead.
  attachToOpenLead: boolean
}

export type IntakeResult = { ok: true; value: MappedIntake } | { ok: false; error: string }

const orNull = (value: string) => (value ? value : null)

// Adds "Label: value" lines the sender's own text does not already carry (older site builds leave them out).
function withLines(note: string, lines: [string, string][]) {
  const extra = lines.filter(([label, value]) => value && !note.includes(`${label}:`)).map(([label, value]) => `${label}: ${value}`)
  return extra.length ? [note, ...extra].filter(Boolean).join('\n') : note
}

function firstIssue(error: z.ZodError) {
  const issue = error.issues[0]
  return issue ? `${issue.path.join('.') || 'body'}: ${issue.message}` : 'Invalid payload'
}

export function mapIntake(payload: unknown): IntakeResult {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return { ok: false, error: 'Body must be a JSON object' }
  const body = payload as Record<string, unknown>

  if (body.source === 'Portfolio invite form') {
    const parsed = portfolioInviteSchema.safeParse(body)
    if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
    const v = parsed.data
    return {
      ok: true,
      value: {
        source: 'portfolio-invite',
        contact: { email: v.email, name: v.name, phone: null, jobTitle: null },
        organisation: v.organisation,
        lead: {
          title: v.subject || `Speaking invitation: ${v.format || 'format not given'}, ${v.organisation}`,
          interest: orNull(v.format),
          details: { format: v.format, when: v.when, sourceLabel: v.source, submittedAt: v.submittedAt ?? null },
        },
        note: v.text || v.message,
        attachToOpenLead: false,
      },
    }
  }

  // The company enquiry is the only payload carrying an organisation without a `source` field.
  if ('organisation' in body || 'request' in body || 'interest' in body) {
    const parsed = companyEnquirySchema.safeParse(body)
    if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
    const v = parsed.data
    const interest = v.interestLabel || v.interest
    const contactMethod = v.contactMethodLabel || v.contactMethod
    const callTime = v.callTimeLabel || v.callTime
    return {
      ok: true,
      value: {
        source: 'company-enquiry',
        contact: { email: v.email, name: v.name, phone: orNull(v.phone), jobTitle: orNull(v.role) },
        organisation: v.organisation,
        lead: {
          title: v.subject || `${v.requestLabel || 'Enquiry'}: ${interest || 'general'}, ${v.organisation}`,
          interest: orNull(interest),
          details: {
            request: v.requestLabel || v.request,
            teamSize: labelFor(teamSizeLabels, v.teamSize),
            timeline: labelFor(timelineLabels, v.timeline),
            ...(contactMethod ? { contactMethod } : {}),
            ...(callTime ? { callTime } : {}),
            submittedAt: v.submittedAt ?? null,
          },
        },
        note: withLines(v.text || v.message, [
          ['Preferred way to talk', contactMethod],
          ['Best time to call', callTime],
        ]),
        attachToOpenLead: false,
      },
    }
  }

  const parsed = leadEmailSchema.safeParse(body)
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
  const v = parsed.data
  const captureLabel = /^Source:\s*(.+)$/m.exec(v.text)?.[1]?.trim() ?? 'Email capture'
  return {
    ok: true,
    value: {
      source: 'lead-email',
      contact: { email: v.email, name: '', phone: null, jobTitle: null },
      organisation: null,
      lead: {
        title: v.subject || 'New email lead',
        interest: null,
        details: { sourceLabel: captureLabel, submittedAt: v.submittedAt ?? null },
      },
      note: v.text || `Email captured via ${captureLabel}`,
      attachToOpenLead: true,
    },
  }
}

// "Acme  Corp " and "acme corp" are the same organisation.
export const organisationKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()
