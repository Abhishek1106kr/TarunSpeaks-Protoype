// A/B tests for the course funnel, defined in docs/ab-tests/courses.md. No testing service is used: a variant is
// picked on the server, kept in a first-party cookie for 30 days, and attached to every analytics event
// (lib/analytics.ts). Everything is OFF unless NEXT_PUBLIC_EXPERIMENTS=on, so by default every visitor sees control.
export const experiments = {
  // Personal Branding pages: show the reviews and instructor proof before the curriculum (variant) or after it.
  pbc_proof_first: ['control', 'proof_first'],
} as const

export type ExperimentName = keyof typeof experiments
export type Variant<N extends ExperimentName> = (typeof experiments)[N][number]

export const experimentsOn = () => process.env.NEXT_PUBLIC_EXPERIMENTS === 'on'
export const experimentCookie = (name: ExperimentName) => `ts_exp_${name}`

// The visitor's variant: the one in their cookie if it is still valid, else a fresh 50/50 pick. `fresh` tells the
// page to store the pick (components/course/ExperimentCookie.tsx), since a server component cannot set cookies.
export function pickVariant<N extends ExperimentName>(name: N, cookieValue: string | undefined): { variant: Variant<N>; fresh: boolean } {
  const options = experiments[name] as readonly Variant<N>[]
  if (!experimentsOn()) return { variant: options[0], fresh: false }
  if (cookieValue && (options as readonly string[]).includes(cookieValue)) return { variant: cookieValue as Variant<N>, fresh: false }
  return { variant: options[Math.floor(Math.random() * options.length)], fresh: true }
}
