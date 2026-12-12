import { describe, expect, it } from 'vitest'
import { deepEqual, diffValues, preview, readablePath } from '@/lib/cms/diff'
import { reviewEmail } from '@/lib/cms/email'
import { escapeHtml } from '@/lib/mail'

const kinds = (d: ReturnType<typeof diffValues>) => d.map((e) => `${e.kind} ${e.path}`)

describe('cms diff', () => {
  it('finds nothing for equal values, whatever the key order', () => {
    expect(diffValues('k', { a: 1, b: [1, 2] }, { b: [1, 2], a: 1 })).toEqual([])
    expect(deepEqual({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true)
  })

  it('reports changed, added and removed object fields with readable text', () => {
    const d = diffValues('hero', { title: 'Old', lede: 'L', cta: 'Go' }, { title: 'New', lede: 'L', badge: 'B' }, 'Hero')
    expect(kinds(d).sort()).toEqual(['added badge', 'changed title', 'removed cta'])
    const title = d.find((e) => e.path === 'title')!
    expect(title).toMatchObject({ key: 'hero', before: 'Old', after: 'New', text: 'Hero: title changed' })
  })

  it('reports a reorder as one move, not every position changing', () => {
    const before = [{ id: 'a', q: 1 }, { id: 'b', q: 2 }, { id: 'c', q: 3 }, { id: 'd', q: 4 }]
    const after = [before[3], before[0], before[1], before[2]]
    const d = diffValues('t', before, after, 'Testimonials')
    expect(d).toHaveLength(1)
    expect(d[0]).toMatchObject({ kind: 'moved', path: '[0]', before: 3, after: 0, text: 'Testimonials: item 4 moved to position 1' })
  })

  it('handles moves of plain strings and layout sections', () => {
    expect(kinds(diffValues('l', ['x', 'y', 'z'], ['y', 'x', 'z']))).toHaveLength(1)
    const layout = diffValues('layout.home', [{ id: 'hero', visible: true }, { id: 'faq', visible: true }], [{ id: 'faq', visible: false }, { id: 'hero', visible: true }])
    expect(kinds(layout).sort()).toEqual(['changed [0].visible', 'moved [0]'].sort())
  })

  it('shows a field edit inside an array item without an id as a field change', () => {
    const d = diffValues('stats', [{ value: '10+', label: 'Years' }, { value: '300+', label: 'Brands' }], [{ value: '10+', label: 'Years' }, { value: '300+', label: 'Brands served' }])
    expect(kinds(d)).toEqual(['changed [1].label'])
  })

  it('reports added and removed array items', () => {
    const d = diffValues('t', [{ id: 'a' }, { id: 'b' }], [{ id: 'b' }, { id: 'c', quote: 'New' }])
    expect(kinds(d).sort()).toEqual(['added [1]', 'removed [0]'].sort())
  })

  it('falls back to position compare when items repeat', () => {
    expect(kinds(diffValues('t', ['a', 'a'], ['a', 'a', 'b']))).toEqual(['added [2]'])
  })

  it('makes paths readable and previews long values', () => {
    expect(readablePath('[2].quote')).toBe('item 3, quote')
    expect(readablePath('hero.title')).toBe('hero, title')
    expect(preview('x'.repeat(500), 50)).toHaveLength(50)
  })
})

describe('approval email', () => {
  it('escapes every piece of user content', () => {
    expect(escapeHtml(`<a href="x">'&`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;')
    const diff = diffValues('hero', { title: 'Old' }, { title: '<img src=x onerror=alert(1)>' }, '<b>Hero</b>')
    const mail = reviewEmail({ site: 'brand', title: '<script>alert(1)</script>', note: 'Note <i>x</i>', author: 'Eve <eve@x>', diff, reviewUrl: 'http://localhost:3300/review/1?t=a"b', expiresAt: new Date('2026-12-18T00:00:00Z') })
    expect(mail.html).not.toContain('<script>')
    expect(mail.html).not.toContain('<img src=x')
    expect(mail.html).not.toContain('<b>Hero</b>')
    expect(mail.html).not.toContain('<i>x</i>')
    expect(mail.html).toContain('&lt;script&gt;')
    expect(mail.html).toContain('#1526b4')
    expect(mail.html).toContain('href="http://localhost:3300/review/1?t=a&quot;b"')
    expect(mail.text).toContain('Review and decide: http://localhost:3300/review/1?t=a"b')
    expect(mail.subject).toContain('Approve website change')
  })
})
