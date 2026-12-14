// The kind of work a lead is about, for the type tag on tables and cards. Pure, safe on client and server.
export type LeadType = 'Keynote' | 'Consulting' | 'Training' | 'AI capability' | 'Course' | 'Sign-up' | 'Enquiry'

// Read from where the lead came from and what it asked for.
export function leadType(source: string, interest: string | null | undefined): LeadType {
  if (source === 'lead-email') return 'Sign-up'
  if (source === 'course-payment' || source === 'callback-request') return 'Course'
  const text = (interest ?? '').toLowerCase()
  if (source === 'portfolio-invite') return /workshop|training/.test(text) ? 'Training' : 'Keynote'
  if (/\bai\b|artificial/.test(text)) return 'AI capability'
  if (/keynote|speak|talk/.test(text)) return 'Keynote'
  if (/consult|advis/.test(text)) return 'Consulting'
  if (/train|workshop|program/.test(text)) return 'Training'
  if (/course|career|brand|linkedin|1 on 1/.test(text)) return 'Course'
  return 'Enquiry'
}

