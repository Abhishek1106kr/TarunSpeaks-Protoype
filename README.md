# TarunSpeaks

Website for TarunSpeaks, a corporate training, consulting and AI capability company. The goal of the site is qualified B2B enquiries.

## Repository layout

| Path | What it is |
|---|---|
| `nextjs/` | **The live site** (Next.js 16 App Router, TypeScript, Tailwind v4). All new work goes here. |
| `personalwebsite/` | Tarun Makhija's portfolio, a separate Next.js app. Isolated from the live site. |
| `src/`, `index.html`, `vite.config.ts`, root `package.json`, `vercel.json`, `e2e/`, `public/` | The legacy Vite site. Kept as is. Do not edit. |
| `docs/` | Project documentation. See below. |
| `.claude/skills/` | Project skills, including the visual QA scripts. |
| `Company Profile - TarunSpeaks '26 (2).pdf` | Primary source of truth for facts ("profile p.N"). |

## Run the live site

```bash
cd nextjs
npm install
npx next dev -p 3100
```

Checks, from `nextjs/`: `npm run typecheck`, `npm run lint`, `npm run build`.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the live site is built
- [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md): every directory explained
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): workflow, conventions, checks
- [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md): environment variables
- [docs/UX.md](docs/UX.md): the conversion brief the site is built against
- [CONTRIBUTING.md](CONTRIBUTING.md): contribution rules
- `docs/archive/`: old migration notes and a saved export of the previous site

See `CLAUDE.md` for the brand, factual-integrity and attribution rules that apply to every contributor.
