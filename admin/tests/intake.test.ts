import { describe, expect, it } from 'vitest'
import { mapIntake, organisationKey } from '@/lib/intake'
import { companyEnquiryPayload, leadEmailPayload, portfolioInvitePayload } from './payloads'

describe('mapIntake', () => {
  it('maps a company enquiry to contact, organisation, lead and first note', () => {
    const result = mapIntake(companyEnquiryPayload('Priya@Example.TEST'))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const v = result.value
    expect(v.source).toBe('company-enquiry')
    expect(v.contact).toEqual({ email: 'priya@example.test', name: 'Priya Example', phone: '+91 98765 43210', jobTitle: 'Head of L&D' })
    expect(v.organisation).toBe('Example Industries')
    expect(v.lead.title).toBe('Consultation request: AI capability building, Example Industries')
    expect(v.lead.interest).toBe('AI capability building')
    expect(v.lead.details).toMatchObject({ request: 'Request a consultation call', teamSize: '25–100 people', timeline: 'In 1–3 months' })
    expect(v.note).toContain('We want to build AI capability')
    expect(v.attachToOpenLead).toBe(false)
  })

  it('maps a lead email and reads the capture point from the text', () => {
    const result = mapIntake(leadEmailPayload('reader@example.test', 'Floating email-capture widget'))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.source).toBe('lead-email')
    expect(result.value.contact.email).toBe('reader@example.test')
    expect(result.value.contact.name).toBe('')
    expect(result.value.organisation).toBeNull()
    expect(result.value.lead.details).toMatchObject({ sourceLabel: 'Floating email-capture widget' })
    expect(result.value.attachToOpenLead).toBe(true)
  })

  it('maps a portfolio speaking invitation', () => {
    const result = mapIntake(portfolioInvitePayload())
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const v = result.value
    expect(v.source).toBe('portfolio-invite')
    expect(v.contact).toMatchObject({ email: 'events@example.test', name: 'Arjun Example' })
    expect(v.organisation).toBe('Example University')
    expect(v.lead.title).toBe('Speaking invitation: Keynote, Example University')
    expect(v.lead.interest).toBe('Keynote')
    expect(v.lead.details).toMatchObject({ format: 'Keynote', when: 'March 2027, Mumbai', sourceLabel: 'Portfolio invite form' })
    expect(v.note).toContain('Date and city: March 2027, Mumbai')
  })

  it('rejects bodies that are not a usable submission', () => {
    expect(mapIntake(null).ok).toBe(false)
    expect(mapIntake([]).ok).toBe(false)
    expect(mapIntake({ subject: 'x' }).ok).toBe(false)
    expect(mapIntake({ email: 'not-an-email' }).ok).toBe(false)
    expect(mapIntake({ ...companyEnquiryPayload(), name: '' }).ok).toBe(false)
    expect(mapIntake({ ...portfolioInvitePayload(), organisation: '' }).ok).toBe(false)
    expect(mapIntake({ ...companyEnquiryPayload(), message: 'x'.repeat(5000) }).ok).toBe(false)
  })

  it('normalises organisation names for dedupe', () => {
    expect(organisationKey('  Example   Industries ')).toBe('example industries')
    expect(organisationKey('EXAMPLE industries')).toBe(organisationKey('example Industries'))
  })
})

describe('call-back request (course page)', () => {
  it('maps a phone-only request with the course context and a stand-in address', async () => {
    const { mapIntake, isPhoneStandIn } = await import('../lib/intake')
    const r = mapIntake({ source: 'Callback request', phone: '+91 98111 22334', course: 'Personal Branding & Content Creation 101', price: '₹12,000', couponCode: 'webinar20', page: '/courses/personal-branding' })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.value.source).toBe('callback-request')
    expect(r.value.contact.phone).toBe('+91 98111 22334')
    expect(isPhoneStandIn(r.value.contact.email)).toBe(true)
    expect(r.value.contact.email).toBe('phone-919811122334@callback.invalid')
    expect(r.value.lead.details).toMatchObject({ priceShown: '₹12,000', couponCode: 'WEBINAR20' })
    expect(r.value.note).toContain('Price shown: ₹12,000 (code WEBINAR20 applied)')
  })
  it('rejects a request without a usable phone number', async () => {
    const { mapIntake } = await import('../lib/intake')
    expect(mapIntake({ source: 'Callback request', phone: 'call me' }).ok).toBe(false)
    expect(mapIntake({ source: 'Callback request' }).ok).toBe(false)
  })
})
