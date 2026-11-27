# TarunSpeaks website: Claude session handoff

Context saved from the long Claude Code session (Oct to Nov 2026) that built and launched the new TarunSpeaks site. Load this file at the start of a new session to pick up where it stopped. Last updated 28 Nov 2026.

## 1. The project

- **What:** corporate training and consulting company site for Tarun Makhija (TarunSpeaks). Goal: qualified B2B enquiries (CHROs, L&D, founders, business leaders).
- **Code:** https://github.com/Abhishek1106kr/TarunSpeaks-Protoype (public), branch `main`. Last commit in this session: `1daf156` "Improve the site on phones".
- **Live app:** the folder `nextjs/` (Next.js 16 App Router, TypeScript, Tailwind v4, framer-motion). The repo root (`src/`, `index.html`, root `vercel.json`) is the legacy Vite site; do not touch it.
- **Local copy:** was at `Desktop\Tarun\TarunSpeaks-Protoype`; it no longer exists on this PC (checked 28 Nov). Re-clone the repo to continue. Files that were never committed (the `feedback/` Codex briefs, `docs/copy-review/` content strategy notes, the Diwali source image, `nextjs/imageRefrences/`) are not in the repo.
- **Source of truth for facts:** `Company Profile - TarunSpeaks '26 (2).pdf` in the repo root ("profile p.N"). Every figure lives in `nextjs/data/*.ts` with a source comment.

## 2. Live setup

| What | Where |
|---|---|
| Main site | https://tarunspeaks.in (www redirects to apex) |
| Old RMDM course page | https://rmdm.tarunspeaks.in (proxied, see below) |
| Vercel project | `tarunspeaks`, team "demoDesk's projects" (`team_8N4N0GQxmDr9Jkc8dqbq5I40`), project `prj_dWxCUVW38u0jpwngh9vGiWJV4D4q` |
| Vercel settings | Root Directory `nextjs`, framework Next.js, Node 24. `nextjs/vercel.json` exists because Vercel otherwise applied the root Vite `vercel.json` (output `dist`) and failed |
| Deploys | Automatic on every push to `main` |
| Env vars | `NEXT_PUBLIC_SITE_URL=https://tarunspeaks.in` (production). `CONTACT_WEBHOOK_URL` (or `RESEND_API_KEY` + `CONTACT_TO_EMAIL` + `CONTACT_FROM_EMAIL`) NOT set, so enquiry forms do not deliver yet |
| Stale second Vercel project | `tarun-speaks-protoype` in another account (akhinishs-projects), still serves the old Vite site at tarun-speaks-protoype.vercel.app and is the repo's GitHub homepage link. No access from this account |

### DNS (GoDaddy, nameservers ns77/ns78.domaincontrol.com)

The owner only has GoDaddy access (DNS was previously on Hostinger nameservers). Records:

| Type | Name | Value |
|---|---|---|
| A | @ | 216.198.79.1 |
| A | @ | 64.29.17.1 |
| CNAME | www | 8fa64bebf0f1f0ac.vercel-dns-017.com |
| CNAME | rmdm | 8fa64bebf0f1f0ac.vercel-dns-017.com |
| MX | @ | mx1.hostinger.com (5), mx2.hostinger.com (10) |
| TXT | @ | v=spf1 include:_spf.mail.hostinger.com ~all |
| CNAME | hostingermail-a/b/c._domainkey | hostingermail-a/b/c.dkim.mail.hostinger.com |
| CNAME | autodiscover / autoconfig | autodiscover / autoconfig.mail.hostinger.com |
| TXT | _dmarc | GoDaddy default (p=quarantine) |

### RMDM subdomain

`nextjs/next.config.ts` has a `beforeFiles` rewrite: host `rmdm.tarunspeaks.in` proxies everything to `https://tarunspeaks-landing.netlify.app` (the owner's Netlify site). Legacy redirects carry `missing: host rmdm.tarunspeaks.in`. The RMDM page has a React #418 error that also exists on the Netlify original. It says "28,300+ trained"; the owner confirmed **30,000+** is correct but that page's source is on Netlify only.

## 3. Standing rules from the owner (keep following)

- **All coding goes through the Codex CLI**, ideally several sessions in parallel on non-overlapping files. Claude writes a brief to `feedback/<date>-codex-brief-*.md`, runs `codex exec -s workspace-write -C . -o <out> "Read feedback/<brief>.md and carry out everything in it exactly." < /dev/null`, then verifies independently in a real browser. The `< /dev/null` is required or Codex hangs.
- **No AI attribution** anywhere: no Co-Authored-By Claude, no AI credit in commits, PRs, files or UI. Commits are authored as the owner (Abhishek1106kr).
- **No em dashes** in user-visible copy or in Claude's messages.
- **Never invent** figures, testimonials, ratings, logos, client stories or outcomes (CLAUDE.md). Testimonials and articles are verbatim from tarunmakhija.in.
- Commit/push only when asked; the owner usually asks for "push and deploy".
- Owner prefers fewer questions and fast shipping; decide defaults, ask only real forks.
- Use they/them for Tarun unless stated.

## 4. Design system

- Dark theme, black + rich blue. Primary colour `#1526b4`.
- Fonts: **Poppins** (brand font, confirmed from the company profile PDF) as primary for headings, **DM Sans** as secondary for body/UI. No italics except the festive serif.
- Hallmark skill (`.claude/skills/hallmark/`) used for anti-"AI slop" linting; stamp lines live at the top of `globals.css`.
- `--radius-card: 1.25rem` token now defined.

## 5. What was built (chronological highlights)

1. Speaker-website reference PDF from 13 real sites.
2. Full Next.js redesign: hero collage with video tile, transparent navbar, interactive grid background, Polaris/LIT School-inspired structure, colour client logos, case studies from the profile, FAQ as a chat, LIT-style footer, enquiry flow with honest delivery states.
3. Typography switch to Poppins + DM Sans; founder video crop; hero tile swapped to a suit photo (`hero-collage-desktop-v2.webp`, renamed to beat the next/image cache).
4. Floating contact dock (WhatsApp, Instagram, Call, Email). WhatsApp uses +91 97702 23646, **not yet confirmed** to be on WhatsApp.
5. Homepage testimonial bento grid (5 verbatim quotes, no ratings; Shailesh Benedict's "7-8x" quote kept off the homepage).
6. Preview notice (now switched off via `nextjs/data/site.ts` `show: false`).
7. Diwali theme (8 Nov 1:25 pm to 9 Nov 9:25 pm IST, self-expiring via a head script setting `html[data-festive]`): diya beside logo, hero greeting "Happy Diwali from #TarunSpeaks", top glow, mandala in footer. Expired; code and `festiveTheme` data remain and can be reused with new dates.
8. Blog: 9 tarunmakhija.in posts imported verbatim into `nextjs/data/articles.ts` (dashes converted, one dead Spotify link removed) at `/insights/<slug>` with reading progress, active-section contents list, image lightbox, click-to-play YouTube (nocookie), share buttons, related reads; featured card on /insights; old slugs redirect; sitemap updated.
9. Domain launch on tarunspeaks.in with RMDM on the subdomain.
10. Phone pass: consultation prompt is a bottom sheet on phones (after 30 s and 75% scroll), tighter section spacing, 44px tap targets, `scroll-padding-top`.

## 6. Open items (owner said "we will do tomorrow" on 8 Nov)

1. Phone pages are long (home about 26 screens, Programs about 21). Proposed: fold program details into tap-to-open sections on phones. Needs owner OK.
2. Owner reported "UI breaking on phone"; automated checks found no overflow. Ask for a screenshot of any remaining issue.
3. Confirm +91 97702 23646 is on WhatsApp (`company.whatsapp` in `nextjs/data/company.ts`).
4. Journey article has lines repeated three times and leading emoji; kept verbatim. Ask whether to tidy.
5. Set `CONTACT_WEBHOOK_URL` (or Resend vars) in Vercel so enquiries reach the team.
6. Admin panel / lead dashboard requested earlier; blocked on a database (Neon via Vercel Marketplace) and a definition of "sale".
7. Content strategy (`docs/copy-review/2026-11-01-content-strategy.md`, not in repo) was awaiting review; no copy rewrites without approval.
8. 25 monochrome client logos need correct websites to go colour.
9. Point the GitHub repo homepage at https://tarunspeaks.in.

## 7. Gotchas learned

- `next/image` caches by URL: replacing a file under the same name keeps serving stale widths. Rename the file.
- Running `next build` while `next dev` is up can crash the dev server's worker (Jest worker errors). Restart dev after builds. On Windows, stopping the background task may leave the node process holding port 3100; find it by PID, never kill by port blindly.
- Playwright fake clock (`page.clock.install`) freezes framer-motion exit animations, so closes look broken in tests. Use real time.
- Full-page screenshots taller than about 16k px come out blank in headless Chrome; capture screen by screen instead.
- Git Bash rewrites args starting with `/` into Windows paths; prefix with `MSYS_NO_PATHCONV=1`.
- Heredocs containing backslash escapes or `\'` break in this shell; write scripts to files with the Write tool.
- Framer-motion cannot animate a CSS variable string (`y: 'var(--x)'`); the exit never finishes and the element never unmounts.
- Tailwind v4: custom classes like `t-h2` cannot take variants (`sm:t-h2` does nothing); `translate-*`/`scale-*` compile to the `translate`/`scale` properties.
- The Claude Code auto-mode classifier blocks DNS record creation and certificate issuing through the Vercel MCP; a production redeploy triggered cert issuance instead.
- Vercel MCP needs OAuth via its authenticate tool; the connected account only sees the demoDesk team.

## 8. Verification toolkit used

Repo: `.claude/skills/visual-qa/flows.mjs http://localhost:3100` (41 checks, must pass), `npx tsc --noEmit`, `npx eslint app components data lib next.config.ts`, `npx next build`. Ad hoc Playwright (Python) scripts checked: overflow at 390/375/360/320, tap targets, console errors, contrast, image loading, popup behaviour, article text completeness, DNS/HTTPS. Dev server: `cd nextjs && npx next dev -p 3100`.
