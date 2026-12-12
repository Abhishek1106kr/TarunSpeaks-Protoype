// The approval email for a site change request. Plain table layout (email clients), brand blue, every piece of
// user content escaped. Pure, so tests can check escaping.
import { escapeHtml } from '../mail'
import { preview } from './diff'
import { siteLabel, type DiffEntry, type Site } from './types'

const BLUE = '#1526b4'
const MAX_ROWS = 25

export function reviewEmail(input: { site: Site; title: string; note: string; author: string; diff: DiffEntry[]; reviewUrl: string; expiresAt: Date }) {
  const site = siteLabel(input.site)
  const subject = `Approve website change: ${input.title}`.slice(0, 180)
  const rows = input.diff.slice(0, MAX_ROWS)
  const more = input.diff.length - rows.length
  const cell = 'padding:8px 10px;border-top:1px solid #e3e6ee;vertical-align:top;font-size:13px;line-height:1.45;color:#1c2333;'
  const value = (v: unknown, kind: string) => {
    if (kind === 'moved') return ''
    const text = preview(v, 280)
    return text ? escapeHtml(text) : '<span style="color:#8a93a6;">(empty)</span>'
  }
  const rowsHtml = rows
    .map(
      (d) => `<tr>
<td style="${cell}"><strong>${escapeHtml(d.text)}</strong></td>
<td style="${cell}background:#fdf1f1;">${value(d.before, d.kind)}</td>
<td style="${cell}background:#eff7f1;">${value(d.after, d.kind)}</td>
</tr>`,
    )
    .join('\n')
  const expires = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata' }).format(input.expiresAt)
  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:#f3f5f9;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f5f9;padding:24px 0;"><tr><td align="center">
<table role="presentation" width="640" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td style="background:${BLUE};padding:16px 24px;color:#ffffff;font-size:15px;font-weight:bold;">${escapeHtml(site)} website change</td></tr>
<tr><td style="padding:22px 24px 8px 24px;color:#1c2333;">
<h1 style="margin:0 0 8px 0;font-size:20px;line-height:1.3;">${escapeHtml(input.title)}</h1>
<p style="margin:0 0 6px 0;font-size:14px;color:#4a5468;">Proposed by ${escapeHtml(input.author)}. ${input.diff.length} ${input.diff.length === 1 ? 'difference' : 'differences'}.</p>
${input.note ? `<p style="margin:10px 0 0 0;font-size:14px;line-height:1.5;color:#1c2333;white-space:pre-wrap;">${escapeHtml(input.note)}</p>` : ''}
</td></tr>
<tr><td style="padding:12px 24px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e3e6ee;border-collapse:collapse;">
<tr><th align="left" style="padding:8px 10px;font-size:12px;color:#4a5468;">What</th><th align="left" style="padding:8px 10px;font-size:12px;color:#4a5468;">Before</th><th align="left" style="padding:8px 10px;font-size:12px;color:#4a5468;">After</th></tr>
${rowsHtml}
</table>
${more > 0 ? `<p style="margin:8px 0 0 0;font-size:13px;color:#4a5468;">And ${more} more on the review page.</p>` : ''}
</td></tr>
<tr><td style="padding:12px 24px 24px 24px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${BLUE};border-radius:6px;">
<a href="${escapeHtml(input.reviewUrl)}" style="display:inline-block;padding:11px 22px;color:#ffffff;font-size:14px;font-weight:bold;text-decoration:none;">Review and decide</a>
</td></tr></table>
<p style="margin:14px 0 0 0;font-size:12px;line-height:1.5;color:#6b7488;">Nothing changes on the site until you approve. The link works once and expires on ${escapeHtml(expires)}.</p>
</td></tr>
</table>
</td></tr></table>
</body></html>`

  const text = [
    `${site} website change: ${input.title}`,
    `Proposed by ${input.author}.`,
    input.note ? `\n${input.note}\n` : '',
    ...rows.map((d) => (d.kind === 'moved' ? `- ${d.text}` : `- ${d.text}\n  Before: ${preview(d.before, 200) || '(empty)'}\n  After: ${preview(d.after, 200) || '(empty)'}`)),
    more > 0 ? `And ${more} more on the review page.` : '',
    `\nReview and decide: ${input.reviewUrl}`,
    `Nothing changes on the site until you approve. The link works once and expires on ${expires}.`,
  ]
    .filter(Boolean)
    .join('\n')
  return { subject, html, text }
}
