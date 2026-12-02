# Development

## Setup and commands (run in `nextjs/`)

```bash
npm install
npx next dev -p 3100     # local development
npm run typecheck        # tsc --noEmit
npm run lint             # eslint
npm run build            # production build
```

Visual and interaction checks, from the repo root, against a running server:

```bash
MSYS_NO_PATHCONV=1 node .claude/skills/visual-qa/qa.mjs --base http://localhost:3100 --routes /,/programs --widths 1440,834,390
node .claude/skills/visual-qa/flows.mjs http://localhost:3100
```

If `tsc` reports `Cannot find name 'PageProps'`, run `npx next typegen` (the type is generated into `.next/`).

## Conventions

- Facts live in `data/` with a source comment ("profile p.N" or a URL). Never hard-code a figure in a component.
- Server components by default. Add `'use client'` only for real interaction.
- Colour and type come from tokens in `app/globals.css`. Brand is black and rich blue; fonts are Poppins and DM Sans.
- Respect `prefers-reduced-motion`, keyboard focus and 44px tap targets.
- A CTA must lead somewhere real. A form must not claim success unless delivery succeeded.
- No invented clients, testimonials, outcomes, prices or response-time promises.
- No AI attribution anywhere. No em dashes in user-visible copy.

## Workflow

Branch from `main`, make focused changes, run the checks above, and open a PR. Commit and push only when the owner asks. Vercel deploys `main` automatically (Root Directory `nextjs`).
