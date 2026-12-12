// The deterministic half of the Brand and fact checker. It runs with or without the Claude API:
//  - every figure in a draft (for example "30,000+", "2,700+ sessions", "42 cities") must appear in the knowledge base;
//  - where the confirmed company facts (nextjs/data/company.ts, the single source of truth) give a figure for the
//    same thing, that figure wins over older sources such as the company profile PDF;
//  - em and en dashes are flagged (voice rule).
// When the API is available, the model's own review (the factcheck agent) is merged in by the runner.
export type FactIssue = { claim: string; problem: string; suggestion?: string; source?: string }
export type FactCheck = {
  verdict: 'pass' | 'revise' | 'block'
  issues: FactIssue[]
  checkedFigures: string[]
  // Each supported figure with the source that backs it (the confirmed company facts when they cover it).
  supported: { figure: string; source: string }[]
  model?: string
}

export const OFFICIAL_SOURCE = 'nextjs/data/company.ts'

export type OfficialFigure = { figure: string; label: string; source: string; note?: string }

export type FactDeps = {
  // Source paths of knowledge chunks containing this exact figure (core number, e.g. "30,000").
  findFigure: (figure: string) => Promise<string[]>
  // Confirmed figures from the single source of truth, e.g. { figure: '30,000+', label: 'Individuals trained' }.
  officialFigures?: () => Promise<OfficialFigure[]>
  // Closest sourced wording for an unsupported claim.
  closest?: (claim: string) => Promise<{ text: string; source: string } | null>
}

const FIGURE = /(?:₹|Rs\.?\s?|INR\s?|\$|USD\s?)?\d{1,3}(?:,\d{2,3})+\+?|(?:₹|Rs\.?\s?|INR\s?|\$|USD\s?)?\d+(?:\.\d+)?\s?(?:\+|%|k\b|x\b|lakh|crore)|\b\d{2,}\s?(?:cities|sessions|brands|industries|years|participants|people|individuals|clients|companies|hours|countries)\b/gi

export function extractFigures(text: string) {
  return [...new Set((text.match(FIGURE) ?? []).map((m) => m.trim()))]
}

// The number part of a figure, as it would be written in a source: "30,000+" -> "30,000", "42 cities" -> "42".
export const figureCore = (figure: string) => figure.replace(/^(?:₹|Rs\.?\s?|INR\s?|\$|USD\s?)/i, '').match(/\d[\d,.]*/)?.[0] ?? figure

function sentenceAround(text: string, figure: string) {
  const i = text.indexOf(figure)
  if (i < 0) return figure
  const start = Math.max(text.lastIndexOf('.', i) + 1, 0)
  const endDot = text.indexOf('.', i + figure.length)
  return text.slice(start, endDot < 0 ? undefined : endDot + 1).trim()
}

const stem = (word: string) => word.toLowerCase().replace(/[^a-z]/g, '').replace(/(ies|es|s)$/, '')
const IGNORE = new Set(['', 'and', 'the', 'over', 'more', 'than', 'with', 'across', 'our', 'we', 'have', 'has'])

const words = (chunk: string) => new Set((chunk.match(/[A-Za-z]+/g) ?? []).map(stem).filter((w) => w.length > 3 && !IGNORE.has(w)))

function bestMatch(around: Set<string>, official: OfficialFigure[]) {
  let best: OfficialFigure | null = null
  let bestScore = 0
  for (const candidate of official) {
    const score = candidate.label
      .split(/\s+/)
      .map(stem)
      .filter((w) => w.length > 3 && around.has(w)).length
    if (score > bestScore) {
      best = candidate
      bestScore = score
    }
  }
  return best
}

// Which confirmed figure, if any, the draft's figure is about: the words right after it ("2,700+ sessions"), or
// failing that the words right before it ("trained 30,000+").
function matchOfficial(text: string, figure: string, official: OfficialFigure[]) {
  const i = text.indexOf(figure)
  const after = text.slice(i + figure.length).split(/[.,;:!?]/)[0].slice(0, 40)
  const before = text.slice(0, i).split(/[.,;:!?]/).pop()?.slice(-30) ?? ''
  return bestMatch(words(after), official) ?? bestMatch(words(before), official)
}

export async function checkDraft(text: string, deps: FactDeps): Promise<FactCheck> {
  const issues: FactIssue[] = []
  const supported: FactCheck['supported'] = []
  const figures = extractFigures(text)
  const official = deps.officialFigures ? await deps.officialFigures() : []
  let blocked = false

  for (const figure of figures) {
    const core = figureCore(figure)
    const claim = sentenceAround(text, figure)
    const confirmed = matchOfficial(text, figure, official)
    if (confirmed && figureCore(confirmed.figure) !== core) {
      const older = await deps.findFigure(core)
      blocked = true
      issues.push({
        claim,
        problem: `"${figure}" does not match the confirmed figure for ${confirmed.label.toLowerCase()}: ${confirmed.figure}.${older.length ? ` The draft's number appears in ${older.join(', ')}, which the confirmed facts supersede.` : ''}`,
        suggestion: `Use "${confirmed.figure}"${confirmed.note ? ` (${confirmed.note})` : ''}.`,
        source: confirmed.source,
      })
      continue
    }
    if (confirmed) {
      supported.push({ figure, source: confirmed.source })
      continue
    }
    const sources = await deps.findFigure(core)
    if (sources.length) {
      supported.push({ figure, source: sources.includes(OFFICIAL_SOURCE) ? OFFICIAL_SOURCE : sources[0] })
      continue
    }
    blocked = true
    const near = deps.closest ? await deps.closest(claim) : null
    issues.push({ claim, problem: `The figure "${figure}" is not in the knowledge base.`, suggestion: near ? `Closest sourced wording: "${near.text}"` : 'Remove it, or add the source first.', source: near?.source })
  }
  if (/[—–]/.test(text)) issues.push({ claim: 'Dashes', problem: 'The draft uses an em or en dash, which the voice rules do not allow.', suggestion: 'Use a comma, colon or full stop instead.' })
  return { verdict: blocked ? 'block' : issues.length ? 'revise' : 'pass', issues, checkedFigures: figures, supported }
}
