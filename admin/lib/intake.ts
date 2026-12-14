// Parses the JSON the two sites already POST to CONTACT_WEBHOOK_URL and maps it to CRM records.
// Pure: no database access, so it is unit-tested directly (tests/intake.test.ts).
//
// The payloads, as built today:
//  - Company enquiry  (nextjs/app/contact/actions.ts, submitEnquiry): subject, text, request, name, email,
//    organisation, role, interest, message, phone, contactMethod, callTime, teamSize, timeline, interestLabel,
//    requestLabel, contactMethodLabel, callTimeLabel, submittedAt. The call preferences also appear inside `text`.
//  - Lead email       (nextjs/app/contact/actions.ts, submitLeadEmail): subject, text, email, submittedAt.
//    The capture point ("Footer email form" or "Floating email-capture widget") is only inside `text`.
//  - Portfolio invite (personalwebsite/app/actions.ts, submitInvite): subject, text, source: 'Portfolio invite form',
//    name, email, organisation, format, when, message, submittedAt.
//  - Course payment   (nextjs/lib/razorpay.ts, notifyPayment): source: 'Course payment', subject, text, paymentId,
//    orderId, amount (rupees), name, email, phone, course, batch, scholarshipOff, via ('checkout' | 'webhook'),
//    couponCode ('' when none), submittedAt. Sent once from the checkout confirmation and again from Razorpay's webhook: deduped on paymentId.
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

const rupees = z.coerce.number().finite().nonnegative().max(10_000_000)

export const coursePaymentSchema = z.object({
  ...base,
  source: z.literal('Course payment'),
  paymentId: z.string().trim().min(1).max(100),
  orderId: str(100),
  amount: rupees,
  name: str(150),
  phone: str(40),
  course: z.string().trim().min(1).max(200),
  batch: str(100),
  scholarshipOff: rupees.optional().default(0),
  via: str(20),
  couponCode: str(64),
})

// "Questions before you pay?" on the course pages: a phone number only, with the course as context.
export const callbackRequestSchema = z.object({
  source: z.literal('Callback request'),
  phone: z.string().trim().min(8).max(20).regex(/^\+?[0-9 ()-]{8,20}$/, 'Enter a valid phone number'),
  name: str(150),
  course: str(200),
  price: str(40),
  couponCode: str(64),
  page: str(300),
  question: str(1000),
  submittedAt: z.string().trim().max(60).optional(),
})

// Contacts are keyed by email. Someone who leaves only a number gets a stand-in address on the reserved
// .invalid domain (RFC 2606): it can never receive mail, and the same number always maps to the same contact.
export const phoneStandInEmail = (phone: string) => `phone-${phone.replace(/[^0-9]/g, '')}@callback.invalid`
export const isPhoneStandIn = (email: string) => email.endsWith('@callback.invalid')

// ₹4,999 or ₹4,999.50, Indian digit grouping.
export const formatRupees = (amount: number) => `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 })}`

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
  // Course payments only: recorded once per paymentId; the person's open lead (or a new one) is marked won.
  payment?: { paymentId: string; orderId: string | null; amount: number; course: string; batch: string | null; scholarshipOff: number; via: string | null; couponCode: string | null }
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

  if (body.source === 'Callback request') {
    const parsed = callbackRequestSchema.safeParse(body)
    if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
    const v = parsed.data
    const what = v.course || 'a course'
    return {
      ok: true,
      value: {
        source: 'callback-request',
        contact: { email: phoneStandInEmail(v.phone), name: v.name, phone: v.phone, jobTitle: null },
        organisation: null,
        lead: {
          title: `Call back about ${what}`,
          interest: orNull(v.course),
          details: {
            ...(v.course ? { course: v.course } : {}),
            ...(v.price ? { priceShown: v.price } : {}),
            ...(v.couponCode ? { couponCode: v.couponCode.toUpperCase() } : {}),
            ...(v.page ? { page: v.page } : {}),
            sourceLabel: 'Course page: Questions before you pay?',
            submittedAt: v.submittedAt ?? null,
          },
        },
        note: [
          `Asked for a call back about ${what} before paying.`,
          `Phone: ${v.phone}`,
          v.price ? `Price shown: ${v.price}${v.couponCode ? ` (code ${v.couponCode.toUpperCase()} applied)` : ''}` : '',
          v.question ? `Question: ${v.question}` : '',
          v.page ? `Page: ${v.page}` : '',
        ].filter(Boolean).join('\n'),
        attachToOpenLead: true,
      },
    }
  }

  if (body.source === 'Course payment') {
    const parsed = coursePaymentSchema.safeParse(body)
    if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) }
    const v = parsed.data
    const amount = formatRupees(v.amount)
    const what = [v.course, v.batch].filter(Boolean).join(', ')
    return {
      ok: true,
      value: {
        source: 'course-payment',
        contact: { email: v.email, name: v.name, phone: orNull(v.phone), jobTitle: null },
        organisation: null,
        lead: {
          title: `Course payment: ${amount} for ${what}`,
          interest: v.course,
          details: {
            course: v.course,
            ...(v.batch ? { batch: v.batch } : {}),
            amount,
            ...(v.scholarshipOff ? { scholarship: `${formatRupees(v.scholarshipOff)} off` } : {}),
            ...(v.couponCode ? { couponCode: v.couponCode.toUpperCase() } : {}),
            paymentId: v.paymentId,
            ...(v.orderId ? { orderId: v.orderId } : {}),
            sourceLabel: 'Razorpay course checkout',
            submittedAt: v.submittedAt ?? null,
          },
        },
        note: `Paid ${amount} for ${what} (payment ${v.paymentId})${v.text ? `\n\n${v.text}` : ''}`,
        attachToOpenLead: false,
        payment: { paymentId: v.paymentId, orderId: orNull(v.orderId), amount: v.amount, course: v.course, batch: orNull(v.batch), scholarshipOff: v.scholarshipOff, via: orNull(v.via), couponCode: v.couponCode ? v.couponCode.toUpperCase() : null },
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
