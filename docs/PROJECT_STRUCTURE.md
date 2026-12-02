# Project structure

## Repository root

```
nextjs/            live site (see below)
personalwebsite/   Tarun Makhija portfolio, separate Next.js app
src/ index.html vite.config.ts package.json vercel.json e2e/ public/ scripts/ tsconfig*.json playwright.config.ts
                   legacy Vite site, kept as is, do not edit
docs/              documentation (this folder)
  archive/         react-to-nextjs-migration-notes/, tarunmakhija.in-site-export.zip
  claude-context/  session handoff and memory notes
  copy-review/     copy review notes
.claude/skills/    project skills and the visual-qa scripts
CLAUDE.md AGENTS.md   rules for every contributor
```

## `nextjs/`

```
app/               routes: about, case-studies/[slug], consulting, contact, corporate-training,
                   insights/[slug], programs, services, speaking, demo/rmdm-course
  contact/         page, Server Action (actions.ts), shared option lists (enquiry.ts)
components/
  ui/              Button, Photo, SectionHeader, Eyebrow, FormField
  blocks/          EnquiryForm, EnquiryCta, PageIntro, FaqList, CaseStudyCard, ProgramIndex ...
  home/            homepage sections
  layout/          Navbar, MobileMenu, Footer, ContactDock, ConsultationPopup ...
  insights/        article body, table of contents, reading progress, share, YouTube
  motion/          RevealObserver, AnalyticsListener
  seo/             JsonLd
  sections/        Journey timeline
data/              all facts and content, with source comments
lib/               seo, images, analytics, format, useMotionAllowed
public/            favicon, images (clients, profile, photos, insights ...), videos
scripts/           process-color-logos.mjs (client logo processing)
next.config.ts     redirects, RMDM subdomain rewrite, image config
```

`data/images.generated.ts` is generated output; edit the source images and regenerate rather than hand-editing it.
