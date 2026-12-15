// Conversion events (docs/UX.md §11). `track` forwards to GA4 (`window.gtag`) or the Google Tag Manager `dataLayer`.
// Analytics loads only when NEXT_PUBLIC_GTM_ID or NEXT_PUBLIC_GA_ID is set (app/layout.tsx); otherwise nothing is sent.
//
// Never put personal data (names, emails, message text) in event properties.

export type AnalyticsEvent =
  | 'primary_cta_clicked'
  | 'objective_selected'
  | 'program_viewed'
  | 'case_study_viewed'
  | 'enquiry_started'
  | 'enquiry_submitted'
  | 'consultation_booking_started'
  | 'coupon_applied'
  | 'checkout_started'
  // Course funnel (docs/ab-tests/courses.md). payment_succeeded fires only after the server verified Razorpay's
  // signature; checkout_abandoned fires once, when someone who touched the checkout leaves without paying.
  | 'course_viewed'
  | 'plan_compared'
  | 'payment_succeeded'
  | 'payment_failed'
  | 'checkout_abandoned'
  // Only after the admin accepted the call-back request (course pages, "Questions before you pay?").
  | 'callback_requested'

export type EventProps = Record<string, string | number | boolean | undefined>

type AnalyticsWindow = Window & {
  gtag?: (command: 'event', name: string, params?: EventProps) => void
  dataLayer?: Record<string, unknown>[]
}

export function track(event: AnalyticsEvent, props: EventProps = {}) {
  if (typeof window === 'undefined') return
  const target = window as AnalyticsWindow
  // Experiment variants (lib/experiments.ts) ride along on every event, so results can be split by variant.
  const variants: EventProps = {}
  for (const part of document.cookie.split('; ')) {
    const [k, v] = part.split('=')
    if (k?.startsWith('ts_exp_') && v) variants[`exp_${k.slice(7)}`] = decodeURIComponent(v)
  }
  const payload = { route: window.location.pathname, ...variants, ...props }
  if (typeof target.gtag === 'function') target.gtag('event', event, payload)
  // Create the dataLayer if Tag Manager has not loaded yet (it loads after hydration), so events fired on mount are
  // queued for GTM instead of dropped. Without GTM on the page the array is never read.
  else (target.dataLayer ??= []).push({ event, ...payload })
  if (process.env.NODE_ENV !== 'production') console.debug('[analytics]', event, payload)
}
