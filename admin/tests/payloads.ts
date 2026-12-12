// The three payloads exactly as the sites build them today (see the comments in lib/intake.ts).

export function companyEnquiryPayload(email = 'priya@example.test', organisation = 'Example Industries') {
  const values = {
    request: 'consultation',
    name: 'Priya Example',
    email,
    organisation,
    role: 'Head of L&D',
    interest: 'ai',
    message: 'We want to build AI capability across our sales team of about 80 people.',
    phone: '+91 98765 43210',
    teamSize: '25-100',
    timeline: '1-3-months',
  }
  return {
    subject: `Consultation request: AI capability building, ${organisation}`,
    text: [
      'Request: Request a consultation call',
      `Name: ${values.name}`,
      `Email: ${email}`,
      `Organisation: ${organisation}`,
      `Role: ${values.role}`,
      'Interest: AI capability building',
      `Phone: ${values.phone}`,
      'Team size: 25–100 people',
      'Timeline: In 1–3 months',
      '',
      values.message,
    ].join('\n'),
    ...values,
    interestLabel: 'AI capability building',
    requestLabel: 'Request a consultation call',
    submittedAt: '2026-12-11T06:00:00.000Z',
  }
}

export function leadEmailPayload(email = 'reader@example.test', source = 'Footer email form') {
  return {
    subject: 'New email lead from floating email capture',
    text: [`Email: ${email}`, `Source: ${source}`, 'Submitted at: 2026-12-11T06:01:00.000Z'].join('\n'),
    email,
    submittedAt: '2026-12-11T06:01:00.000Z',
  }
}

export function portfolioInvitePayload(email = 'events@example.test', organisation = 'Example University') {
  const values = { name: 'Arjun Example', email, organisation, format: 'Keynote', when: 'March 2027, Mumbai', message: 'Annual leadership summit for 400 students and faculty.' }
  return {
    subject: `Speaking invitation: ${values.format}, ${organisation}`,
    text: [`Name: ${values.name}`, `Email: ${email}`, `Organisation: ${organisation}`, `Format: ${values.format}`, `Date and city: ${values.when}`, '', values.message].join('\n'),
    source: 'Portfolio invite form',
    ...values,
    submittedAt: '2026-12-11T06:02:00.000Z',
  }
}
