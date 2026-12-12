import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { eq, inArray } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'
import { closeDb, getDb, schema } from '@/db'
import { enquiryEmail, enquirySubject, mailMode, parseEmailList, resolveRecipients } from '@/lib/enquiry-email'
import { emailEnquiry, ENQUIRY_RECIPIENTS_KEY, getEnquiryRecipients, saveEnquiryRecipients } from '@/lib/enquiry-notify'
import { mapIntake, type MappedIntake } from '@/lib/intake'
import { companyEnquiryPayload, leadEmailPayload, portfolioInvitePayload } from './payloads'

function mapped(payload: unknown): MappedIntake {
  const result = mapIntake(payload)
  if (!result.ok) throw new Error(result.error)
  return result.value
}

const withContact = (extra: Record<string, string>) => ({ ...companyEnquiryPayload(), ...extra })

describe('enquiry email recipients', () => {
  it('uses the saved list, else OWNER_EMAIL, else every admin', () => {
    expect(resolveRecipients(['A@x.test', 'a@x.test', 'not-an-email'], 'owner@x.test', ['admin@x.test'])).toEqual({ emails: ['a@x.test'], source: 'settings' })
    expect(resolveRecipients([], 'Owner@x.test, second@x.test', ['admin@x.test'])).toEqual({ emails: ['owner@x.test', 'second@x.test'], source: 'owner' })
    expect(resolveRecipients([], '  ', ['admin@x.test', 'Admin@x.test'])).toEqual({ emails: ['admin@x.test'], source: 'admins' })
    expect(resolveRecipients(['junk'], undefined, [])).toEqual({ emails: [], source: 'admins' })
    expect(parseEmailList('a@x.test; b@x.test\nbad')).toEqual(['a@x.test', 'b@x.test'])
  })

  it('reports truthfully whether mail is sent or only logged', () => {
    expect(mailMode({})).toBe('logging')
    expect(mailMode({ RESEND_API_KEY: 're_x' })).toBe('test-sender')
    expect(mailMode({ RESEND_API_KEY: 're_x', MAIL_FROM: 'Admin <a@x.test>' })).toBe('live')
  })
})

describe('enquiry email body', () => {
  it('escapes every submitted value and links to the inbox item', () => {
    const payload = withContact({
      name: 'Eve <script>alert(1)</script>',
      organisation: 'Acme & "Sons"',
      message: "Hi <b>there</b>, it's <img src=x onerror=alert(1)>",
      contactMethod: 'phone',
      contactMethodLabel: 'Phone call',
      callTime: 'morning',
      callTimeLabel: 'Morning (9 to 12)',
    })
    const m = mapped(payload)
    const mail = enquiryEmail({ mapped: m, payload, inboxUrl: 'https://admin.example.test/inbox?item=abc&x="1"', isNewLead: true })
    expect(mail.html).not.toContain('<script>')
    expect(mail.html).not.toContain('<img')
    expect(mail.html).not.toContain('<b>there')
    expect(mail.html).toContain('Eve &lt;script&gt;alert(1)&lt;/script&gt;')
    expect(mail.html).toContain('Acme &amp; &quot;Sons&quot;')
    expect(mail.html).toContain('href="https://admin.example.test/inbox?item=abc&amp;x=&quot;1&quot;"')
    expect(mail.html).toContain('#1526b4')
    for (const label of ['Name', 'Email', 'Phone', 'Organisation', 'Role', 'Interest', 'Request type', 'Preferred way to talk', 'Best time to call', 'Team size', 'Timeline', 'Message']) {
      expect(mail.html).toContain(`>${label}</th>`)
      expect(mail.text).toContain(`${label}:`)
    }
    expect(mail.text).toContain('Phone call')
    expect(mail.text).toContain('Morning (9 to 12)')
    expect(mail.subject).toBe('New consultation request: AI capability building, Acme & "Sons"')
    expect(mail.html + mail.text + mail.subject).not.toMatch(/\u2014/)
  })

  it('names the subject after the kind of submission', () => {
    const invite = portfolioInvitePayload('host@example.test', 'Example University')
    expect(enquirySubject(mapped(invite), invite)).toMatch(/^New speaking invitation: .+, Example University$/)
    const lead = leadEmailPayload('reader@example.test')
    expect(enquirySubject(mapped(lead), lead)).toBe('New email lead: reader@example.test')
    const general = withContact({ request: 'enquiry' })
    expect(enquirySubject(mapped(general), general)).toMatch(/^New enquiry: /)
  })

  it('intake keeps the new contact fields and adds them to the note when the text lacks them', () => {
    const payload = withContact({ contactMethodLabel: 'Video call', callTimeLabel: 'Afternoon' })
    const m = mapped(payload)
    expect(m.lead.details).toMatchObject({ contactMethod: 'Video call', callTime: 'Afternoon' })
    expect(m.note).toContain('Preferred way to talk: Video call')
    expect(m.note).toContain('Best time to call: Afternoon')
    // Older senders without the fields still map.
    expect(mapped(companyEnquiryPayload()).note).not.toContain('Preferred way to talk')
  })
})

const dbUp = await getDb()
  .select({ id: schema.users.id })
  .from(schema.users)
  .limit(1)
  .then(() => true, () => false)

describe.skipIf(!dbUp)('enquiry recipients setting and sending', () => {
  const run = randomBytes(4).toString('hex')
  const addr = (n: string) => `enq-${run}-${n}@example.test`
  let original: { value: unknown; updatedBy: string | null; updatedAt: Date } | undefined
  const savedEnv = { RESEND_API_KEY: process.env.RESEND_API_KEY }

  afterAll(async () => {
    const db = getDb()
    if (original) await db.update(schema.appSettings).set(original).where(eq(schema.appSettings.key, ENQUIRY_RECIPIENTS_KEY))
    else await db.delete(schema.appSettings).where(eq(schema.appSettings.key, ENQUIRY_RECIPIENTS_KEY))
    await db.delete(schema.outboxEmails).where(inArray(schema.outboxEmails.to, [addr('a'), addr('b')]))
    if (savedEnv.RESEND_API_KEY !== undefined) process.env.RESEND_API_KEY = savedEnv.RESEND_API_KEY
    await closeDb()
  })

  it('saves the list, records who changed it, and emails every recipient (logged without a key)', async () => {
    const db = getDb()
    ;[original] = await db.select({ value: schema.appSettings.value, updatedBy: schema.appSettings.updatedBy, updatedAt: schema.appSettings.updatedAt }).from(schema.appSettings).where(eq(schema.appSettings.key, ENQUIRY_RECIPIENTS_KEY))
    const [user] = await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).limit(1)

    expect(await saveEnquiryRecipients(['not an email'], user.id)).toMatchObject({ ok: false })
    expect(await saveEnquiryRecipients([addr('a'), addr('B'), addr('a')], user.id)).toEqual({ ok: true })
    const setting = await getEnquiryRecipients()
    expect(setting).toMatchObject({ saved: [addr('a'), addr('b')], effective: [addr('a'), addr('b')], source: 'settings', updatedByName: user.name })

    delete process.env.RESEND_API_KEY
    const payload = withContact({ name: `Enquirer ${run}` })
    expect(await emailEnquiry({ mapped: mapped(payload), payload, inboxItemId: '00000000-0000-0000-0000-000000000001', isNewLead: true })).toBe(2)
    const rows = await db.select().from(schema.outboxEmails).where(inArray(schema.outboxEmails.to, [addr('a'), addr('b')]))
    expect(rows).toHaveLength(2)
    expect(rows.every((r) => r.status === 'logged' && r.subject.startsWith('New consultation request:'))).toBe(true)
    expect(rows[0].html).toContain('/inbox?item=00000000-0000-0000-0000-000000000001')
  })
})
