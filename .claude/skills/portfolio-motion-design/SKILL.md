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
- Roman only. Sentence case, except Tarun's name in the hero and footer, which is set in large capitals.
- Square corners: `--radius` and `--radius-card` are both 4px. Avatars stay round.

## Design references

The owner chose two Refero styles: [14islands](https://styles.refero.design/style/139c4bee-396d-494c-baf0-fe211bf4928d) and [SVZ](https://styles.refero.design/style/4d4772a3-e1da-415f-a6d7-658dcefdcecd). Take layout from them, never their colours, fonts, code or images.

- Used: a staggered display name with a short intro set off to one side, a full-width photo, photos in strict pairs, very large headings, wide section spacing, a muted "&", arrow links and an outlined header button.
- Not used: their typefaces, SVZ's red, its serif italic and ornamental letter, 14islands' white canvas, and either guide's ban on filled buttons (the main invitation actions stay filled blue).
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
| Opening sequence, once per load | `.hero` | CSS keyframes `lift`, `rise`, `wipe`, `settle` |
| Section reveals, once | `data-reveal="rise"` or `"stagger"` | `components/Motion.tsx` sets `data-state`; 20px rise, 600ms, 60ms stagger |
| Current story chapter | `data-chapter` | Observer sets `data-current` |
| Story line | `.timeline` | CSS scroll timeline inside `@supports` |
| Topic open and close | `.topics details` | `::details-content` and `interpolate-size`, 250ms |
| Silent video clips | `components/Clip.tsx` | Plays only on screen; no visible button (owner's request), the video itself is the play or pause control; reduced motion waits for the visitor; native controls without JavaScript |
| Client logo rows | `components/Clients.tsx` | Two CSS rows in opposite directions; pause button, pauses on hover and focus; still grid for reduced motion or no JavaScript. Approved exception to the no-looping rule, matching the company site |
| Press and hover feedback | buttons, nav, topics | `scale(0.97)` on press, 160ms |

## Client logos

`data/clients.ts` and `public/images/clients*` are unchanged copies from `nextjs/`. Update the company site first, then copy. Keep the supplied names and groupings, never add or redraw a logo, and keep the note that the named list is a selection.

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

- A tight overflow mask clips letters. The name is in capitals; if its case, size or line height changes, look at the rendered letters, especially the "J".
- The hero name is sized by width and height (`min(16.4vw, 28svh, 17rem)`), and the wide-screen intro uses the same value. Change both together.
- The hero photo crop (`object-position`) keeps Tarun's head in frame. Check it after changing the photo or its height.
- Very tight letter spacing on large type can merge letters. Read the headline in a screenshot.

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
5. Topics work by keyboard; each photo pair lines up on wide screens and stacks on phones; submitting the form creates the expected email draft.
6. Look at screenshots. Passing checks does not show the page looks right.
7. Judge feel by watching it, ideally on a real phone. Screenshots cannot show smoothness. Say what was not tested.
