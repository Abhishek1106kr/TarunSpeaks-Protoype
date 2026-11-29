---
name: portfolio-motion-design
description: Use when designing, animating or reviewing the Tarun Makhija portfolio in personalwebsite/. Covers its brand tokens and fonts, the motion system already built, the rules that keep it from looking like generic AI output, and how to verify a change.
---

# Portfolio design and motion

Applies to `personalwebsite/` only. The code is the source of truth: if this file and the code disagree, check the code and update this file.

## Boundaries

- Do not edit `nextjs/` or root configs for portfolio work. They run the live company site.
- A push to `main` can redeploy the existing Vercel projects. Commit or push only when asked.
- The app is self-contained: Next.js with plain CSS in `app/globals.css`. No Tailwind and no motion library.
- Read the bundled Next.js docs before using unfamiliar APIs (`personalwebsite/AGENTS.md`).

## Brand

The portfolio follows the company brand. Tokens in `app/globals.css` mirror `nextjs/app/globals.css`; take values from there, not from memory.

| Role | Token | Value |
|---|---|---|
| Page, alternate, raised surface | `--canvas`, `--canvas-2`, `--surface` | `#080b10`, `#0d121b`, `#131b28` |
| Blue fill, hover and rules | `--brand`, `--brand-bright` | `#1526b4`, `#2a3fd6` |
| Blue text on black | `--brand-text` | `#8e9bff` |
| Text | `--fg`, `--fg-2`, `--fg-3` | `#f5f7fb`, `#aab5c7`, `#8893a7` |
| Hairlines | `--line` | `#273246` |
| Light surface | `--paper`, `--ink` | `#f2f1ec`, `#0b0f16` |

- **Poppins** (`--primary`) for headings, figures and quotes: 600 for h1, h2 and figures, 500 for item titles, 400 for quotes and questions.
- **DM Sans** (`--secondary`) for body, navigation, buttons, forms and labels.
- Roman only, sentence case. Buttons use `--radius`; photos and panels use `--radius-card`.
- The company grid: 56px hairlines on the page and on the paper section (`--grid-*` tokens). `components/GridSpotlight.tsx` lights it near a mouse pointer, as the company site does. It is the one approved pointer effect, off for touch and reduced motion. Sections with a `--canvas-2` or blue fill have no static grid.
- One flat blue band (the invitation) and one paper section (recognition). Blue otherwise marks actions and current state.
- Use the official wordmark file for TarunSpeaks. Never retype or redraw it.

## Not AI slop

The page is led by real photographs, sourced facts and one clear action: invite Tarun to speak.

| Avoid | Do instead |
|---|---|
| Gradient blobs, glows, glassmorphism, 3D, particles | Flat brand surfaces and documentary photos |
| Grids of identical cards | Hairline lists, large type, varied section layouts |
| Tiny uppercase eyebrows, pill chips, emoji as icons | A plain heading, with one short sentence if needed |
| Custom cursors, tilt, magnetic buttons, scroll-jacking | Native scrolling and ordinary controls |
| Counting numbers, looping or floating motion, replayed reveals | Motion that explains or confirms, once |
| Decorative photo-darkening or colour gradients | A gradient only where it keeps a caption readable |
| Vague claims, invented figures, quotes or logos | Facts in `data/content.ts`, each with a source comment |
| Stock phrases and filler copy | Short, specific, first-person lines (see `stop-slop`, `brand-voice`) |

- No em dashes in visible copy.
- Testimonials are verbatim. New first-person wording needs the owner's approval.
- A topic lists `deliveredAt` only for documented engagements.
- Caption a photo with a client or place only when its origin is documented (see `brand-system`).
- The form opens a `mailto:` draft. It must never say a message was sent.
- Where `brand-system` still says 29,000+ trained, use the 30,000+ in `nextjs/data/company.ts` (owner-confirmed).

## Before adding motion

Name its job: feedback, spatial continuity, state, explanation, or a one-time first impression. If it has none, leave the element still. For general technique use `emil-animate`; to critique, `emil-review-animations`; for jank, `emil-animation-performance`.

## What is already built

| Motion | Where | How |
|---|---|---|
| Opening sequence, once per load | `.hero` | CSS keyframes `lift`, `draw`, `rise`, `wipe`, `settle` |
| Section reveals, once | `data-reveal="rise"` or `"stagger"` | `components/Motion.tsx` sets `data-state`; 20px rise, 600ms, 60ms stagger |
| Current story chapter | `data-chapter` | Observer sets `data-current` |
| Story line and crowd photo | `.timeline`, `.room` | CSS scroll timelines inside `@supports` |
| Topic open and close | `.topics details` | `::details-content` and `interpolate-size`, 250ms |
| Gallery position and arrows | `components/GalleryStrip.tsx` | Native scroll snap; progress bar uses `scaleX` |
| Silent video clips | `components/Clip.tsx` | Plays only on screen; no visible button (owner's request), the video itself is the play or pause control; reduced motion waits for the visitor; native controls without JavaScript |
| Client logo rows | `components/Clients.tsx` | Two CSS rows in opposite directions; pauses on hover and focus; no buttons or note under it (owner's request); CSS alone stills them into a grid for reduced motion. Keep them in the server HTML: swapping layouts after load broke links to `#invite`. Approved exception to the no-looping rule, matching the company site |
| Format drawings | `components/FormatVisual.tsx` | Owner's request: SVG drawing per format that builds on hover or keyboard focus; touch screens show it fully and build once; reduced motion shows the finished drawing. Draw only what the description says |
| Tiny cursor grid on the crowd photo | `components/TinyGrid.tsx` | Canvas, 18px squares, 150px reach, 650ms trail; the page spotlight hides over it. Owner's request. Off for touch and reduced motion; keep it to this one photo unless asked |
| Press and hover feedback | buttons, nav, topics | `scale(0.97)` on press, 160ms |

## Hall of fame (`/hall-of-fame`)

Owner asked for a media-heavy, richly animated page. Styles are in `app/hall-of-fame/hall.css`.

The owner prefers this design. A later "How close I get" tour with a programme-style awards list was rejected, so do not bring it back unasked.

| Motion | How |
|---|---|
| Opening photo mosaic and title | One-time CSS stagger; columns drift in opposite directions on the reader's scroll |
| Recognition plaques | Native sticky stacking; rule and year enter once |
| Stage photographs | Scroll timeline opens an inset frame to full width |
| Photo wall | `data-reveal="wipe"`; filters and the viewer use view transitions (`components/PhotoWall.tsx`) |

- No award photographs are held, so never pair an unrelated photo with an award.
- `data/hall.ts` records each photo's manifest key. Name a client only where `nextjs/data/images.profile.ts` supports it. Leave out photos with third-party watermarks.
- The viewer must keep: arrows, swipe, Escape, click outside, focus return, and a plain image link without JavaScript.

## SEO

`data/seo.ts` holds page titles, descriptions, canonical addresses and structured data. Set `NEXT_PUBLIC_SITE_URL` to the real domain. Use `pageMetadata()` on a new page and add it to `data/nav.ts` so the sitemap includes it.

## Navigation

`data/nav.ts` defines pages and sections once; `components/SiteHeader.tsx` and `Footer.tsx` read it. Add a section there when adding one to a page. Desktop (1100px and up) shows this page's sections, with the current one underlined, and a link to the other page. Narrower screens use the menu dialog.

## TarunSpeaks

The owner wants tarunspeaks.in highlighted. Keep `CompanyFeature` high on the home page, link every "TarunSpeaks" mention in body copy (`.brand-link`), and keep the header, menu and footer links. Company wording must come from `nextjs/data/company.ts`.

## Client logos

`data/clients.ts` and `public/images/clients*` are unchanged copies from `nextjs/`. Update the company site first, then copy. Keep the supplied names and groupings, never add or redraw a logo. Do not add back the pause, view-all or selection-note row the owner removed.

## Video

Use only real footage of Tarun that the project owns (`public/videos/`). The blog's YouTube links are other brands' adverts, not portfolio media. Both current clips have no audio, so never imply speech can be heard, and add captions if a clip with speech is ever used. Keep `preload="none"` and a poster frame. Playwright's Chromium may not decode H.264: test playback with a WebM stand-in, and check the real files in a normal browser.

## Rules for new motion

- Easing: `--ease-out` for entering, `--ease-in-out` for movement across the screen, plain `ease` for colour. No `ease-in`.
- Interface responses stay at 300ms or less. The hero and one-time reveals may run longer.
- Animate `transform` and `opacity`; `clip-path` for wipes. The topic accordion's height is the one exception. Never `transition: all`.
- Content is visible by default. Hide it only from JavaScript, and only if it starts below the fold.
- Reduced motion shows all content with no movement. Put new animations under the existing reduced-motion handling, and check it again in any JavaScript that scrolls or animates.
- Put movement on hover behind `@media (hover: hover) and (pointer: fine)`.
- Stagger delays are defined for five children. Add more `nth-child` rules for longer lists.
- Newer CSS (scroll timelines, `::details-content`) is progressive enhancement. The page must work without it.
- Add a motion library only for something CSS cannot do, and say why.

## Known traps

- A tight overflow mask clips descenders: the "j" in "Makhija" was cut. Keep the bottom padding on `.hero .line` and look at the rendered letters.
- Very tight letter spacing on large type can merge letters. Read the headline in a screenshot.
- Full-bleed rows need the same left inset as the headings (`--inset` on `.strip`).

## Verify

Run in `personalwebsite/` (dev server: `npm run dev`, port 3200):

```
npm run typecheck && npm run lint && npm run build
```

Then check in a real browser at 1440, 390 and 320px:

1. With motion on, scroll the whole page: no element keeps `data-state="waiting"`.
2. Jump to `#invite` from the top: it is visible.
3. With reduced motion, and again without JavaScript: no content is hidden.
4. No console errors, sideways page scroll, broken images or tap targets under 44px.
5. Topics work by keyboard; gallery arrows disable at each end; submitting the form creates the expected email draft.
6. Look at screenshots. Passing checks does not show the page looks right.
7. Judge feel by watching it, ideally on a real phone. Screenshots cannot show smoothness. Say what was not tested.
