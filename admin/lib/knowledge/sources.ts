// Reads the knowledge sources from the repository and turns them into titled records.
//  - nextjs/data/*.ts (the files named below) and personalwebsite/data/*.ts: parsed with the TypeScript compiler, so
//    each exported object (a program, a case study, an FAQ) becomes one readable record. Nothing is executed.
//  - docs/*.md: split at headings.
//  - The company profile PDF: one record per page, titled "Company profile p.N" (the repo's citation style).
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import ts from 'typescript'

export type SourceRecord = { title: string; text: string }
export type SourceDocument = { sourcePath: string; title: string; kind: 'data' | 'doc' | 'pdf'; records: SourceRecord[] }

// The company-site data files with content worth searching (images, navigation and site config are left out).
export const COMPANY_DATA_FILES = ['programs', 'consulting', 'speaking', 'caseStudies', 'articles', 'faq', 'company', 'clients', 'testimonials']
export const PROFILE_PDF = "Company Profile - TarunSpeaks '26 (2).pdf"

export function knowledgeRoot() {
  // Read at run time from the repository, not bundled (the ingest reads files outside this app).
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.KNOWLEDGE_ROOT || '..')
}

const SKIP_KEYS = /^(image|images|photo|photos|src|logo|logos|icon|width|height|alt|href|imageAlt|photoName|focal|position|objectPosition|tone|accent|id)$/i
const TITLE_KEYS = ['title', 'name', 'question', 'heading', 'label', 'headline', 'role', 'client']

const humanise = (name: string) =>
  name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, (c) => c.toUpperCase())

function unwrap(node: ts.Expression): ts.Expression {
  let current = node
  for (;;) {
    if (ts.isAsExpression(current) || ts.isSatisfiesExpression(current) || ts.isParenthesizedExpression(current) || ts.isTypeAssertionExpression(current)) {
      current = current.expression
    } else if (ts.isCallExpression(current) && ts.isIdentifier(current.expression) && current.expression.text === 'cmsDoc' && current.arguments.length >= 2) {
      // Site data is wrapped as cmsDoc('key', value) so the admin can override it; index the value in the code.
      current = current.arguments[current.arguments.length - 1]
    } else break
  }
  return current
}

function literalText(node: ts.Expression): string | null {
  const n = unwrap(node)
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text
  // Written the way sources and drafts write figures: 30000 -> "30,000".
  if (ts.isNumericLiteral(n)) return Number(n.text) >= 1000 ? Number(n.text).toLocaleString('en-US') : n.text
  if (ts.isTemplateExpression(n)) return [n.head.text, ...n.templateSpans.map((span) => span.literal.text)].join(' ').replace(/\s+/g, ' ').trim()
  return null
}

const propName = (prop: ts.ObjectLiteralElementLike) => {
  if (!ts.isPropertyAssignment(prop)) return null
  const name = prop.name
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text
  return null
}

// Flattens a value into readable lines: "Key: value", lists joined, nested objects indented by their key.
function flatten(node: ts.Expression, key: string, lines: string[], depth = 0) {
  if (depth > 6) return
  const n = unwrap(node)
  const text = literalText(n)
  if (text !== null) {
    if (text.trim()) lines.push(key ? `${humanise(key)}: ${text}` : text)
    return
  }
  if (ts.isArrayLiteralExpression(n)) {
    const strings = n.elements.map((el) => (ts.isExpression(el) ? literalText(el) : null))
    if (n.elements.length && strings.every((s) => s !== null)) {
      const joined = (strings as string[]).filter(Boolean).join('; ')
      if (joined) lines.push(key ? `${humanise(key)}: ${joined}` : joined)
      return
    }
    for (const el of n.elements) if (ts.isExpression(el)) flatten(el, key, lines, depth + 1)
    return
  }
  if (ts.isObjectLiteralExpression(n)) {
    // A stat object ({ value: 30000, suffix: '+', label: 'Individuals trained' }) also reads as one figure line,
    // so a draft's "30,000+ individuals trained" matches it.
    const stat = statLine(n)
    if (stat) lines.push(stat)
    for (const prop of n.properties) {
      const name = propName(prop)
      if (!name || SKIP_KEYS.test(name) || !ts.isPropertyAssignment(prop)) continue
      flatten(prop.initializer, name, lines, depth + 1)
    }
  }
}

function prop(node: ts.ObjectLiteralExpression, name: string) {
  const found = node.properties.find((p) => propName(p) === name)
  return found && ts.isPropertyAssignment(found) ? literalText(found.initializer) : null
}

function statLine(node: ts.ObjectLiteralExpression) {
  const value = prop(node, 'value')
  const label = prop(node, 'label')
  if (!value || !label || !/^[\d,.]+$/.test(value)) return null
  return `Figure: ${prop(node, 'prefix') ?? ''}${value}${prop(node, 'suffix') ?? ''} (${label})`
}

// Comments directly above an exported statement, e.g. "// profile pp.2, 6-8. These supersede ...".
function leadingComments(source: string, node: ts.Node) {
  return (ts.getLeadingCommentRanges(source, node.getFullStart()) ?? [])
    .map((range) => source.slice(range.pos, range.end).replace(/^\/\/\s?|^\/\*+\s?|\s?\*+\/$/g, '').trim())
    .filter(Boolean)
    .join(' ')
}

function objectTitle(node: ts.ObjectLiteralExpression) {
  for (const wanted of TITLE_KEYS) {
    const prop = node.properties.find((p) => propName(p) === wanted)
    if (prop && ts.isPropertyAssignment(prop)) {
      const text = literalText(prop.initializer)
      if (text) return text
    }
  }
  return null
}

export function extractTsRecords(source: string, fileName: string): SourceRecord[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const records: SourceRecord[] = []
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue
    if (!statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue
    const note = leadingComments(source, statement)
    const before = records.length
    for (const decl of statement.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || !decl.initializer) continue
      const varName = humanise(decl.name.text)
      const init = unwrap(decl.initializer)
      if (ts.isArrayLiteralExpression(init)) {
        const objects = init.elements.filter((el): el is ts.ObjectLiteralExpression => ts.isExpression(el) && ts.isObjectLiteralExpression(unwrap(el))).map((el) => unwrap(el) as ts.ObjectLiteralExpression)
        if (objects.length) {
          for (const obj of objects) {
            const lines: string[] = []
            flatten(obj, '', lines)
            if (lines.length) records.push({ title: objectTitle(obj) ?? varName, text: lines.join('\n') })
          }
          continue
        }
      }
      const lines: string[] = []
      flatten(init, '', lines)
      if (lines.length) records.push({ title: ts.isObjectLiteralExpression(init) ? (objectTitle(init) ?? varName) : varName, text: lines.join('\n') })
    }
    if (note) for (const record of records.slice(before)) record.text += `\nSource note: ${note}`
  }
  return records
}

export function extractMarkdownRecords(markdown: string, fallbackTitle: string): SourceRecord[] {
  const records: SourceRecord[] = []
  let title = fallbackTitle
  let buffer: string[] = []
  const flush = () => {
    const text = buffer.join('\n').trim()
    if (text) records.push({ title, text })
    buffer = []
  }
  for (const line of markdown.split(/\r?\n/)) {
    const heading = /^#{1,4}\s+(.+)$/.exec(line)
    if (heading) {
      flush()
      title = heading[1].replace(/[`*_]/g, '').trim()
    } else buffer.push(line)
  }
  flush()
  return records
}

async function tsDocuments(root: string, dir: string, names: string[] | null, label: string): Promise<SourceDocument[]> {
  const full = path.join(root, dir)
  let files: string[]
  try {
    files = (await readdir(full)).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))
  } catch {
    return []
  }
  if (names) files = files.filter((f) => names.includes(f.replace(/\.ts$/, '')))
  const docs: SourceDocument[] = []
  for (const file of files.sort()) {
    const source = await readFile(path.join(full, file), 'utf8')
    const records = extractTsRecords(source, file)
    if (records.length) docs.push({ sourcePath: `${dir}/${file}`, title: `${label}: ${humanise(file.replace(/\.ts$/, ''))}`, kind: 'data', records })
  }
  return docs
}

async function markdownDocuments(root: string): Promise<SourceDocument[]> {
  let files: string[]
  try {
    files = (await readdir(path.join(root, 'docs'))).filter((f) => f.endsWith('.md'))
  } catch {
    return []
  }
  const docs: SourceDocument[] = []
  for (const file of files.sort()) {
    const markdown = await readFile(path.join(root, 'docs', file), 'utf8')
    const records = extractMarkdownRecords(markdown, file.replace(/\.md$/, ''))
    if (records.length) docs.push({ sourcePath: `docs/${file}`, title: `Docs: ${file}`, kind: 'doc', records })
  }
  return docs
}

async function pdfDocument(root: string): Promise<SourceDocument[]> {
  let buffer: Buffer
  try {
    buffer = await readFile(path.join(root, PROFILE_PDF))
  } catch {
    return []
  }
  const { extractText, getDocumentProxy } = await import('unpdf')
  const pdf = await getDocumentProxy(new Uint8Array(buffer))
  const { text } = await extractText(pdf, { mergePages: false })
  const records = text
    .map((page, i) => ({ title: `Company profile p.${i + 1}`, text: page.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim() }))
    .filter((record) => record.text.length > 20)
  return records.length ? [{ sourcePath: PROFILE_PDF, title: 'Company profile (PDF)', kind: 'pdf', records }] : []
}

export async function loadSources(root = knowledgeRoot()): Promise<SourceDocument[]> {
  const [company, portfolio, docs, pdf] = await Promise.all([
    tsDocuments(root, 'nextjs/data', COMPANY_DATA_FILES, 'Company site'),
    tsDocuments(root, 'personalwebsite/data', null, 'Portfolio'),
    markdownDocuments(root),
    pdfDocument(root),
  ])
  return [...company, ...portfolio, ...docs, ...pdf]
}
