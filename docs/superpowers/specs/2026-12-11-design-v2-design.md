# Design v2: TarunSpeaks brand site and Tarun Makhija portfolio

Approved by the owner on 11 Dec 2026 ("I am approving it, do it"). Content, references, palette and
facts: `drafts/BRIEF.md`. Reply to Tarun: `drafts/REPLY-TO-TARUN.md`.

## Intent
Tarun's review: both sites must make the work, outcomes and credibility clear to CHROs and founders,
feel like TarunSpeaks (blue #1526b4, black, grey, green accent), and have distinct roles.

## Goals
- Brand site: company offers (training, consulting, courses), case-study outcomes, client proof,
  "Plan a training programme".
- Portfolio: Tarun as keynote speaker and advisor, topic and format catalogue, stage proof,
  "Invite Tarun to speak".
- Both pass the taste skill's checks (copy-lint, consistency, layout, perf, gate).

## Non-goals and anti-goals
- No celebrity, sports or entertainment look; no dark celebrity hero.
- No invented figures, quotes, clients or outcomes; no fake form success; no em dashes.
- No push or deploy until the owner asks.

## Approaches
1. **Static drafts first, then port into Next.js (picked).** The taste kit and its gate run natively
   on static pages, so the drafts are checked fully and Tarun can review them quickly. The port
   then keeps the existing routes, data files and SEO.
2. Restyle the Next.js apps in place. Rejected: the current design fails the checker 388 times, so
   patching would cost more than rebuilding the homepage, and it would put the live branch at risk.
3. Replace the Next.js apps with the static pages. Rejected: it would lose routes, the data-driven
   facts, articles, redirects and SEO.

## Build steps
1. Static homepage drafts: `drafts/brand/`, `drafts/portfolio/` (in progress, built in parallel by
   two forked sessions).
2. Review the drafts against BRIEF and the skill; fill in the wireframe and palette sections of
   the reply to Tarun.
3. Port each homepage into its Next.js app on branch `design-v2-drafts`: the kit's CSS and JS go in
   `public/assets`, the sections become components, and facts come from the `data/*.ts` files.
   Brand site: `nextjs/app/page.tsx`. Portfolio: `personalwebsite/app/page.tsx`.
4. Portfolio's new routes (`/keynotes`, `/about`, `/media`, `/invite`) follow once the homepage is
   approved; the brand site's inner pages get the new tokens and header and footer.
5. Verify: tsc, eslint, next build, visual-qa flows, and the taste checker on the dev servers.

## Left to the builder
Section composition within the skill's dealt layouts, the image crops, and the copy wording within
the facts in BRIEF.
