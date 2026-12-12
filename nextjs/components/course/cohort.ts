import type { RmdmCohort } from '../../data/courses'

// Dates are entered in IST. "YYYY-MM-DD" for a deadline means the end of that day.
export function parseIst(value: string, endOfDay: boolean): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/.exec(value.trim())
  if (!m) return null
  const [, y, mo, d, h, mi] = m
  const time = h ? `${h}:${mi}:00` : endOfDay ? '23:59:59' : '00:00:00'
  const ms = Date.parse(`${y}-${mo}-${d}T${time}+05:30`)
  return Number.isNaN(ms) ? null : ms
}

export function formatIstDate(ms: number) {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(ms)
}

// What the page may honestly say about the current batch. Anything not set by the team stays null.
export function cohortFacts(c: RmdmCohort) {
  const start = c.startDate ? parseIst(c.startDate, false) : null
  const deadline = c.applyBy ? parseIst(c.applyBy, true) : null
  const seatsLeft = typeof c.seatsTaken === 'number' ? Math.max(c.seatsTotal - c.seatsTaken, 0) : null
  const scholarshipsLeft = typeof c.scholarshipsLeft === 'number' ? Math.max(Math.min(c.scholarshipsLeft, c.scholarshipsTotal), 0) : null
  return { batch: c.batch.trim(), start, deadline, seatsLeft, scholarshipsLeft, seatsTotal: c.seatsTotal, scholarshipsTotal: c.scholarshipsTotal }
}
export type CohortFacts = ReturnType<typeof cohortFacts>

// Count down to the application deadline when the team has set one, otherwise to day one of the batch.
export function cohortClock(f: CohortFacts) {
  if (f.deadline) return { at: f.deadline, label: 'Applications close', suffix: 'left to apply', closed: 'Applications for this batch have closed.' }
  if (f.start) return { at: f.start, label: 'Classes begin', suffix: 'until day one', closed: 'This batch has begun. Ask the team about the next one.' }
  return null
}

// Money facts derived from the published price, the listed earlier price and the 12-month 0% EMI plan.
export function courseMoney(price: string, was: string) {
  const rupees = (v: string) => Number(v.replace(/[^0-9]/g, ''))
  const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`
  const fee = rupees(price)
  return { fee, inr, saving: rupees(was) - fee, monthly: Math.ceil(fee / 12) }
}
