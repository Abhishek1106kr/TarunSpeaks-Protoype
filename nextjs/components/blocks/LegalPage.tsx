import Image from 'next/image'
import Link from 'next/link'
import type { LegalDoc } from '../../data/legal'
import { legalPages } from '../../data/legal'
import { PageIntro } from './PageIntro'
import { PrintButton } from './PrintButton'

const fmt = (iso: string) => {
  const d = new Date(`${iso}T00:00:00+05:30`)
  return Number.isNaN(d.getTime()) ? iso : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(d)
}
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// Mentions of the other policies become links.
const links: [RegExp, string][] = [
  [/Refund and cancellation policy/g, '/refund-policy'],
  [/Privacy policy/g, '/privacy-policy'],
  [/Delivery policy/g, '/delivery-policy'],
]
function Text({ text }: { text: string }) {
  const parts: (string | { label: string; href: string })[] = [text]
  for (const [re, href] of links) {
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i]
      if (typeof p !== 'string') continue
      const split = p.split(re)
      const matches = p.match(re)
      if (!matches) continue
      const out: typeof parts = []
      split.forEach((s, j) => { out.push(s); if (j < matches.length) out.push({ label: matches[j], href }) })
      parts.splice(i, 1, ...out)
      i += out.length - 1
    }
  }
  return <>{parts.map((p, i) => (typeof p === 'string' ? p : <Link key={i} href={p.href} className="font-medium text-brand underline decoration-brand/40 underline-offset-4 hover:decoration-brand">{p.label}</Link>))}</>
}

function Body({ lines }: { lines: string[] }) {
  const blocks: (string | string[])[] = []
  for (const line of lines) {
    if (line.startsWith('- ')) {
      const last = blocks[blocks.length - 1]
      if (Array.isArray(last)) last.push(line.slice(2))
      else blocks.push([line.slice(2)])
    } else blocks.push(line)
  }
  return (
    <>
      {blocks.map((b, i) =>
        Array.isArray(b) ? (
          <ul key={i} className="mt-3 space-y-2">
            {b.map((li, j) => (
              <li key={j} className="relative pl-5 before:absolute before:left-0 before:top-[0.7em] before:size-1.5 before:rounded-full before:bg-brand">
                <Text text={li} />
              </li>
            ))}
          </ul>
        ) : (
          <p key={i} className="mt-3"><Text text={b} /></p>
        ),
      )}
    </>
  )
}

// A policy shown as a white, printable document in the company fonts (Poppins headings, DM Sans text).
export function LegalPage({ doc, path }: { doc: LegalDoc; path: string }) {
  const sections = Array.isArray(doc.sections) ? doc.sections : []
  const updated = fmt(doc.updated)
  return (
    <>
      <div className="legal-intro">
        <PageIntro eyebrow="Policies" title={doc.title} lead={<p>{doc.summary}</p>} crumbs={[{ name: 'Home', path: '/' }, { name: doc.title, path }]} />
      </div>
      <section className="legal-wrap bg-canvas-2 py-12 sm:py-16">
        <div className="container-x">
          <article className="legal-doc mx-auto max-w-[52rem] rounded-[var(--radius-card)] bg-white px-6 py-10 font-secondary text-[1rem] leading-[1.75] text-ink-2 shadow-[0_1px_0_rgb(0_0_0/0.04),0_24px_60px_-24px_rgb(0_0_0/0.55)] sm:px-14 sm:py-14">
            <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-ink pb-6">
              <div>
                <Image src="/images/brand/tarunspeaks-logo.webp" alt="TarunSpeaks" width={235} height={37} className="h-6 w-auto invert" />
                <p className="mt-3 text-[0.82rem] leading-snug text-ink-2">Tarun Makhija (TarunSpeaks)<br />2nd Floor, AIC-NMIMS, Vile Parle West, Mumbai 400056</p>
              </div>
              <div className="text-left text-[0.82rem] leading-snug sm:text-right">
                <p className="font-primary font-semibold uppercase tracking-[0.08em] text-ink">Policy document</p>
                <p className="mt-1 text-ink-2">Last updated {updated}</p>
                <p className="mt-1 text-ink-2">tarunspeaks.in{path}</p>
              </div>
            </header>

            <h2 className="mt-8 font-primary text-[1.7rem] font-semibold leading-tight tracking-[-0.01em] text-ink sm:text-[2rem]">{doc.title}</h2>
            {(doc.intro ?? []).map((p, i) => <p key={i} className="mt-4 text-[1.05rem] text-ink"><Text text={p} /></p>)}

            {sections.length > 2 ? (
              <nav aria-label="Contents" className="legal-toc mt-8 rounded-[0.4rem] border border-[#e3e6ec] bg-[#f7f8fa] px-5 py-4">
                <p className="font-primary text-[0.78rem] font-semibold uppercase tracking-[0.08em] text-ink">Contents</p>
                <ol className="mt-2 grid gap-x-8 gap-y-1 text-[0.92rem] sm:grid-cols-2">
                  {sections.map((s, i) => (
                    <li key={s.heading}>
                      <a href={`#${slug(s.heading)}`} className="text-ink-2 hover:text-brand"><span className="tabular-nums text-ink">{i + 1}.</span> {s.heading}</a>
                    </li>
                  ))}
                </ol>
              </nav>
            ) : null}

            {sections.map((s, i) => (
              <section key={s.heading} id={slug(s.heading)} className="mt-10 scroll-mt-[calc(6rem+var(--status-h))]">
                <h3 className="flex gap-3 font-primary text-[1.15rem] font-semibold leading-snug text-ink">
                  <span className="tabular-nums text-brand">{i + 1}.</span>
                  <span>{s.heading}</span>
                </h3>
                <div className="pl-0 sm:pl-7"><Body lines={Array.isArray(s.body) ? s.body : []} /></div>
              </section>
            ))}

            <footer className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#e3e6ec] pt-6 text-[0.82rem] text-ink-2">
              <p>© {new Date().getFullYear()} TarunSpeaks · Tarun Makhija. Questions: teamtarunspeaks@gmail.com</p>
              <PrintButton />
            </footer>
          </article>

          <nav aria-label="Other policies" className="legal-other mx-auto mt-8 flex max-w-[52rem] flex-wrap gap-x-6 gap-y-2 text-[0.92rem]">
            <span className="text-fg-3">Other policies:</span>
            {legalPages.filter((p) => p.path !== path).map((p) => (
              <Link key={p.path} href={p.path} className="text-fg-2 underline decoration-fg/30 underline-offset-4 hover:text-fg">{p.doc.title}</Link>
            ))}
          </nav>
        </div>
      </section>
    </>
  )
}
