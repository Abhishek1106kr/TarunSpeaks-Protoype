import type { CSSProperties } from 'react'

// One drawing per format, showing only what its description says. They are decoration for the text
// beside them, so screen readers skip them. `--d` is when each part appears.
const at = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties

// A person seen head and shoulders.
function Person({ x, y, ms, tone = 'fv-person' }: { x: number; y: number; ms: number; tone?: string }) {
  return (
    <g className={`fv-pop ${tone}`} style={at(ms)}>
      <circle cx={x} cy={y} r="6" />
      <path d={`M${x - 10} ${y + 18}a10 10 0 0 1 20 0z`} />
    </g>
  )
}

// "A single session for a conference, offsite or leadership gathering."
function Keynote() {
  return (
    <>
      <path className="fv-draw" pathLength={1} style={at(0)} d="M60 78H260" />
      <Person x={160} y={44} ms={150} tone="fv-speaker" />
      {/* Microphone: a handle with a solid rounded head. */}
      <g className="fv-pop" style={at(320)}>
        <path className="fv-line" d="M171 61l7-10" />
        <ellipse className="fv-speaker" cx="180.5" cy="47.5" rx="4" ry="6" transform="rotate(35 180.5 47.5)" />
      </g>
      {[0, 1, 2].map((wave) => (
        <g className="fv-wave" style={at(420 + wave * 140)} key={wave}>
          <path d={`M${192 + wave * 13} ${34 - wave * 6}q${10 + wave * 2} ${15 + wave * 6} 0 ${30 + wave * 12}`} />
          <path d={`M${128 - wave * 13} ${34 - wave * 6}q${-10 - wave * 2} ${15 + wave * 6} 0 ${30 + wave * 12}`} />
        </g>
      ))}
      {/* One voice, and the rows fill from the front. */}
      {[7, 8, 9].map((seats, row) =>
        Array.from({ length: seats }, (_, seat) => (
          <Person key={`${row}-${seat}`} x={160 + (seat - (seats - 1) / 2) * 32} y={100 + row * 27} ms={600 + row * 200 + Math.abs(seat - (seats - 1) / 2) * 35} />
        )),
      )}
    </>
  )
}

// "A deeper, practical session with frameworks the audience applies in the room."
function Masterclass() {
  return (
    <>
      <rect className="fv-draw" pathLength={1} style={at(0)} x="70" y="12" width="180" height="76" rx="6" />
      {/* The framework is built on the board, step by step. */}
      {[0, 1, 2].map((step) => (
        <rect className="fv-block fv-pop" style={at(350 + step * 260)} key={step} x={86 + step * 54} y="36" width="40" height="28" rx="4" />
      ))}
      <path className="fv-draw" pathLength={1} style={at(520)} d="M126 50h14" />
      <path className="fv-draw" pathLength={1} style={at(780)} d="M180 50h14" />
      {/* Then each person fills in the same framework on their own sheet. */}
      {[0, 1, 2].map((seat) => (
        <g key={seat}>
          <Person x={68 + seat * 92} y={112} ms={1050 + seat * 90} />
          <rect className="fv-sheet fv-pop" style={at(1200 + seat * 90)} x={36 + seat * 92} y="138" width="64" height="30" rx="4" />
          {[0, 1, 2].map((step) => (
            <rect className="fv-block fv-pop" style={at(1450 + step * 220 + seat * 90)} key={step} x={43 + seat * 92 + step * 18} y="147" width="14" height="12" rx="2" />
          ))}
        </g>
      ))}
    </>
  )
}

// "Hands-on, scenario-based work for teams: profile reviews, live exercises and role-play."
function Workshop() {
  return (
    <>
      {/* Profile review */}
      <g className="fv-pop" style={at(100)}>
        <rect className="fv-sheet" x="14" y="38" width="84" height="92" rx="6" />
        <circle className="fv-block" cx="38" cy="62" r="11" />
        <path className="fv-line" d="M56 57h30M56 68h20M28 88h56M28 100h40" />
      </g>
      <path className="fv-tick fv-draw" pathLength={1} style={at(550)} d="M62 114l8 8 18-19" />
      {/* Live exercise */}
      <g className="fv-pop" style={at(750)}>
        <rect className="fv-sheet" x="118" y="38" width="84" height="92" rx="6" />
        <path className="fv-line" d="M130 58h10v10h-10zM130 80h10v10h-10zM130 102h10v10h-10zM150 63h38M150 85h30M150 107h34" />
      </g>
      {[0, 1, 2].map((row) => (
        <path className="fv-tick fv-draw" pathLength={1} style={at(1100 + row * 280)} key={row} d={`M131 ${62 + row * 22}l4 5 9-11`} />
      ))}
      {/* Role-play: the two speakers take turns. */}
      <Person x={242} y={100} ms={1750} tone="fv-speaker" />
      <Person x={290} y={100} ms={1850} />
      <g className="fv-pop" style={at(2050)}>
        <path className="fv-block" d="M222 40h48a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6h-24l-10 10v-10h-14a6 6 0 0 1-6-6V46a6 6 0 0 1 6-6z" />
        <path className="fv-line" d="M230 51h32M230 60h22" />
      </g>
      <g className="fv-pop" style={at(2450)}>
        <path className="fv-sheet" d="M268 20h34a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5h-6v9l-9-9h-19a5 5 0 0 1-5-5V25a5 5 0 0 1 5-5z" />
        <path className="fv-line" d="M273 29h24M273 36h14" />
      </g>
      {[['Profile review', 56], ['Live exercise', 160], ['Role-play', 266]].map(([label, x], i) => (
        <text className="fv-pop" style={at(300 + i * 700)} key={label} x={x} y="157">{label}</text>
      ))}
    </>
  )
}

const drawings: Record<string, () => React.JSX.Element> = { Keynote, Masterclass, Workshop }

export function FormatVisual({ title }: { title: string }) {
  const Drawing = drawings[title]
  if (!Drawing) return null
  return (
    <svg className="format-visual" viewBox="0 0 320 180" aria-hidden="true" focusable="false">
      <Drawing />
    </svg>
  )
}
