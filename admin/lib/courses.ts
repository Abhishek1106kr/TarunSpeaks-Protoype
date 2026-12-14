import 'server-only'
import { and, eq, inArray } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { proposeChange, listDocuments, type ProposeResult } from './cms'
import type { ChangeAuthor } from './cms/types'
import { brandSiteUrl } from './coupons'

// The courses on tarunspeaks.in, read from and edited through the website content (site "brand").
// Each course is spread over a few content documents; this module puts the fields people change most
// (price, dates, seats, checkout link) in one place and turns an edit into ONE proposed change, which goes
// through the same approval email as any other website change. Full editing of every document stays in
// Website > TarunSpeaks; course pages link there.

const SITE = 'brand' as const
export const COURSE_DOCS = ['pbc', 'pbcPlans', 'pbcCoupons', 'pbcPage', 'rmdm', 'rmdmCohort'] as const
type DocKey = (typeof COURSE_DOCS)[number]

export const COURSE_IDS = ['pbc', 'pbc-mentorship', 'rmdm'] as const
export type CourseId = (typeof COURSE_IDS)[number]
export const isCourseId = (v: string): v is CourseId => (COURSE_IDS as readonly string[]).includes(v)

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const arr = (v: unknown): Obj[] => (Array.isArray(v) ? v.map(obj) : [])
const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v))
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export type CourseField = {
  name: string
  label: string
  value: string
  type: 'text' | 'price' | 'date' | 'number' | 'url' | 'textarea'
  hint?: string
  required?: boolean
  shared?: boolean // also changes the other Personal Branding course
}

export type Course = {
  id: CourseId
  name: string
  url: string
  price: string
  was: string
  badge: string
  startDate: string
  seats: number | null
  seatsTaken: number | null
  checkoutUrl: string
  summary: string
  publicCodes: { code: string; price: string; label: string; active: boolean }[]
  personalCodes: { total: number; active: number }
  docs: { key: string; label: string; pending: number; version: number }[]
  pending: number
  fields: CourseField[]
}

const plans = (d: Record<string, unknown>) => arr(d.pbcPlans)
const planIdOf = (id: CourseId) => (id === 'pbc' ? 'standard' : 'premium')
const courseName: Record<CourseId, string> = {
  pbc: 'Personal Branding & Content Creation 101',
  'pbc-mentorship': 'Personal Branding & Content Creation 101: Live Cohort + Mentorship',
  rmdm: 'Roadmap to Digital Marketing 2.0',
}

async function loadDocs() {
  const rows = await getDb()
    .select({ key: schema.siteDocuments.key, value: schema.siteDocuments.value })
    .from(schema.siteDocuments)
    .where(and(eq(schema.siteDocuments.site, SITE), inArray(schema.siteDocuments.key, [...COURSE_DOCS])))
  return Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<DocKey, unknown>
}

function build(id: CourseId, d: Record<string, unknown>, meta: Awaited<ReturnType<typeof listDocuments>>, codes: { course: string; disabled: boolean }[]): Course {
  const site = brandSiteUrl()
  const docMeta = (keys: string[]) =>
    keys.flatMap((k) => {
      const m = meta.find((x) => x.key === k)
      return m ? [{ key: k, label: m.label, pending: m.pendingChanges, version: m.version }] : []
    })
  const personal = codes.filter((c) => c.course === courseName[id])
  const personalCodes = { total: personal.length, active: personal.filter((c) => !c.disabled).length }

  if (id === 'rmdm') {
    const r = obj(d.rmdm)
    const pricing = obj(r.pricing)
    const c = obj(d.rmdmCohort)
    const docs = docMeta(['rmdm', 'rmdmCohort'])
    return {
      id,
      name: courseName.rmdm, // the content's name field is the short "RMDM"
      url: `${site}/courses/digital-marketing`,
      price: str(pricing.price),
      was: str(pricing.was),
      badge: '',
      startDate: str(c.startDate),
      seats: num(c.seatsTotal),
      seatsTaken: num(c.seatsTaken),
      checkoutUrl: `${site}/courses/enrol`,
      summary: str(r.summary),
      publicCodes: [],
      personalCodes,
      docs,
      pending: docs.reduce((n, x) => n + x.pending, 0),
      fields: [
        { name: 'price', label: 'Price', value: str(pricing.price), type: 'price', required: true, hint: 'What the buyer pays, e.g. ₹97,000.' },
        { name: 'was', label: 'Struck-through price', value: str(pricing.was), type: 'price', hint: 'A real earlier or list price, or empty for none.' },
        { name: 'priceNote', label: 'Price note', value: str(pricing.note), type: 'text', hint: 'e.g. One-time payment, inclusive of all taxes.' },
        { name: 'emi', label: 'EMI line', value: str(pricing.emi), type: 'textarea' },
        { name: 'batch', label: 'Batch name', value: str(c.batch), type: 'text', hint: 'Empty hides it.' },
        { name: 'startDate', label: 'Start date', value: str(c.startDate), type: 'date', required: true },
        { name: 'applyBy', label: 'Apply by', value: str(c.applyBy).slice(0, 10), type: 'date', hint: 'Empty hides the deadline.' },
        { name: 'seatsTotal', label: 'Seats in the batch', value: str(c.seatsTotal), type: 'number', required: true },
        { name: 'seatsTaken', label: 'Seats taken', value: str(c.seatsTaken), type: 'number', hint: 'Only a true number. Empty hides "seats left".' },
        { name: 'scholarshipsTotal', label: 'Scholarships', value: str(c.scholarshipsTotal), type: 'number' },
        { name: 'scholarshipsLeft', label: 'Scholarships left', value: str(c.scholarshipsLeft), type: 'number', hint: 'Empty hides it.' },
      ],
    }
  }

  const p = obj(d.pbc)
  const plan = plans(d).find((x) => x.id === planIdOf(id)) ?? {}
  const codesForPlan = arr(d.pbcCoupons)
    .filter((x) => x.plan === planIdOf(id))
    .map((x) => ({ code: str(x.code), price: str(x.price), label: str(x.label), active: x.active !== false }))
  const docs = docMeta(['pbcPlans', 'pbc', 'pbcCoupons', 'pbcPage'])
  return {
    id,
    name: str(plan.title) || courseName[id],
    url: `${site}/courses/${str(plan.slug) || (id === 'pbc' ? 'personal-branding' : 'personal-branding-mentorship')}`,
    price: str(plan.price),
    was: str(plan.was),
    badge: str(plan.badge),
    startDate: str(p.startDate),
    seats: num(p.seats),
    seatsTaken: null,
    checkoutUrl: str(plan.checkoutUrl),
    summary: str(plan.summary),
    publicCodes: codesForPlan,
    personalCodes,
    docs,
    pending: docs.reduce((n, x) => n + x.pending, 0),
    fields: [
      { name: 'title', label: 'Course name', value: str(plan.title), type: 'text', required: true },
      { name: 'price', label: 'Price', value: str(plan.price), type: 'price', required: true, hint: 'What the buyer pays, e.g. ₹14,999.' },
      { name: 'was', label: 'Struck-through price', value: str(plan.was), type: 'price', hint: 'A real earlier or list price, or empty for none.' },
      { name: 'badge', label: 'Badge', value: str(plan.badge), type: 'text', hint: 'e.g. Best deal. Empty for none.' },
      { name: 'summary', label: 'One-line summary', value: str(plan.summary), type: 'textarea' },
      { name: 'checkoutUrl', label: 'Topmate link', value: str(plan.checkoutUrl), type: 'url', hint: 'Used until online payment on the site is switched on.' },
      { name: 'startDate', label: 'Start date', value: str(p.startDate), type: 'date', required: true, shared: true, hint: 'Check the week-by-week dates in the curriculum too.' },
      { name: 'seats', label: 'Seats', value: str(p.seats), type: 'number', required: true, shared: true },
      { name: 'schedule', label: 'Schedule', value: str(p.schedule), type: 'text', shared: true },
    ],
  }
}

export async function listCourses(): Promise<Course[]> {
  const [d, meta, codes] = await Promise.all([
    loadDocs(),
    listDocuments(SITE),
    getDb().select({ course: schema.coupons.course, disabled: schema.coupons.disabled }).from(schema.coupons),
  ])
  return COURSE_IDS.map((id) => build(id, d, meta, codes))
}

export async function getCourse(id: CourseId) {
  return (await listCourses()).find((c) => c.id === id) ?? null
}

// ---- Editing ----

const rupeeDigits = /^[\s₹]*[0-9][0-9,]*$/
export function formatPrice(raw: string) {
  const digits = raw.replace(/[^0-9]/g, '')
  return digits ? `₹${Number(digits).toLocaleString('en-IN')}` : ''
}
const longDate = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(`${iso}T00:00:00+05:30`))

export type CourseEdit = Record<string, string | undefined>

// Applies the edited fields to copies of the course's documents and proposes them as one change.
// Only fields that are present in `edit` are touched (a patch); empty strings clear optional fields.
export async function proposeCourseEdit(id: CourseId, edit: CourseEdit, author: ChangeAuthor, note?: string): Promise<ProposeResult> {
  const d = await loadDocs()
  const course = build(id, d, await listDocuments(SITE), [])
  const known = new Map(course.fields.map((f) => [f.name, f]))
  const changes: string[] = []
  const val: Record<string, string> = {}
  for (const [name, raw] of Object.entries(edit)) {
    if (raw === undefined) continue
    const f = known.get(name)
    if (!f) return { ok: false, error: `Unknown field "${name}". Fields: ${[...known.keys()].join(', ')}.` }
    let v = String(raw).trim()
    if (f.required && !v) return { ok: false, error: `${f.label} cannot be empty.` }
    if (f.type === 'price' && v) {
      if (!rupeeDigits.test(v)) return { ok: false, error: `${f.label} must be an amount in rupees, like ₹14,999.` }
      v = formatPrice(v)
    }
    if (f.type === 'date' && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { ok: false, error: `${f.label} must be a date (YYYY-MM-DD).` }
    if (f.type === 'number' && v && !/^\d{1,5}$/.test(v)) return { ok: false, error: `${f.label} must be a whole number.` }
    if (f.type === 'url' && v && !/^https:\/\/\S+$/.test(v)) return { ok: false, error: `${f.label} must start with https://.` }
    if (v.length > 2000) return { ok: false, error: `${f.label} is too long.` }
    if (v !== f.value) {
      val[name] = v
      changes.push(f.label.toLowerCase())
    }
  }
  if (!changes.length) return { ok: false, error: 'Nothing changed.' }
  const priceNum = (s: string) => Number(s.replace(/[^0-9]/g, '')) || 0
  const edits: Record<string, unknown> = {}

  if (id === 'rmdm') {
    const r = structuredClone(obj(d.rmdm))
    const pricing = obj(r.pricing)
    for (const k of ['price', 'was', 'emi'] as const) if (k in val) pricing[k] = val[k]
    if ('priceNote' in val) pricing.note = val.priceNote
    const price = 'price' in val ? val.price : str(pricing.price)
    const was = 'was' in val ? val.was : str(pricing.was)
    if (was && priceNum(was) <= priceNum(price)) return { ok: false, error: 'The struck-through price must be higher than the price.' }
    r.pricing = pricing
    if (['price', 'was', 'priceNote', 'emi'].some((k) => k in val)) edits.rmdm = r
    const c = structuredClone(obj(d.rmdmCohort))
    for (const k of ['batch', 'startDate', 'applyBy'] as const) if (k in val) c[k] = val[k]
    for (const k of ['seatsTotal', 'seatsTaken', 'scholarshipsTotal', 'scholarshipsLeft'] as const) if (k in val) c[k] = val[k] === '' ? null : Number(val[k])
    if (num(c.seatsTaken) !== null && num(c.seatsTotal) !== null && (c.seatsTaken as number) > (c.seatsTotal as number)) return { ok: false, error: 'Seats taken cannot be more than the seats in the batch.' }
    if (['batch', 'startDate', 'applyBy', 'seatsTotal', 'seatsTaken', 'scholarshipsTotal', 'scholarshipsLeft'].some((k) => k in val)) edits.rmdmCohort = c
  } else {
    const list = structuredClone(plans(d))
    const plan = list.find((x) => x.id === planIdOf(id))
    if (!plan) return { ok: false, error: 'This course is missing from the price list.' }
    for (const k of ['title', 'price', 'was', 'badge', 'summary', 'checkoutUrl'] as const) if (k in val) plan[k] = val[k]
    if (str(plan.was) && priceNum(str(plan.was)) <= priceNum(str(plan.price))) return { ok: false, error: 'The struck-through price must be higher than the price.' }
    if (['title', 'price', 'was', 'badge', 'summary', 'checkoutUrl'].some((k) => k in val)) edits.pbcPlans = list
    const p = structuredClone(obj(d.pbc))
    if ('startDate' in val) {
      p.startDate = val.startDate
      p.introSession = longDate(val.startDate)
    }
    if ('seats' in val) p.seats = Number(val.seats)
    if ('schedule' in val) p.schedule = val.schedule
    if (['startDate', 'seats', 'schedule'].some((k) => k in val)) edits.pbc = p
  }

  return proposeChange({ site: SITE, edits, title: `Course: ${course.name}: ${changes.join(', ')}`.slice(0, 200), note, author })
}
