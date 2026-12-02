# Architecture

Describes `nextjs/`, the live site. Verified against the code on 2 Dec 2026.

## Shape

A Next.js 16 App Router site. Pages are server components by default. Client components are used only where interaction needs them (navbar, mobile menu, FAQ chat, enquiry form, consultation popup, contact dock, article reading tools, motion).

```
data/  ->  app/ pages  ->  components/  ->  lib/
(facts)    (routes)        (UI blocks)      (helpers)
```

Dependencies flow one way. `data/` imports nothing from the UI. `components/` and `app/` import from `data/` and `lib/`. `lib/` imports only from `data/`.

## Layers

- **`data/`**: every fact, figure, program, case study, client and article, each with a source comment. Pages import from here. No figure is hard-coded in a component. This is the factual-integrity boundary.
- **`app/`**: routes and metadata. One folder per route with a `page.tsx`. `app/contact/actions.ts` is the only server-side action (enquiry delivery). `sitemap.ts`, `robots.ts` and the Open Graph images live here.
- **`components/`**: grouped by role. `ui/` primitives (Button, Photo, SectionHeader), `blocks/` reusable page sections, `home/` homepage-only sections, `layout/` shell, `insights/` article tools, `motion/` reveal and analytics listeners, `seo/` JSON-LD, `sections/` the Journey timeline.
- **`lib/`**: `seo.ts` (metadata and JSON-LD builders), `images.ts` (photo registry), `analytics.ts` (event interface, no provider connected), `format.ts`, `useMotionAllowed.ts`.

## Key flows

- **Enquiry:** `EnquiryForm` (client) calls the Server Action in `app/contact/actions.ts`. It delivers through `CONTACT_WEBHOOK_URL` or, if absent, Resend. If neither is configured the form says so; it never reports success it did not achieve.
- **SEO:** each page calls `pageMetadata()` and renders `JsonLd` from `lib/seo.ts`. `sitemap.ts` lists routes, case studies and articles.
- **Redirects and the RMDM subdomain:** `next.config.ts` holds the legacy redirects and a host-based rewrite that proxies `rmdm.tarunspeaks.in` to the owner's Netlify site.
- **Images:** photos are registered in `data/images.generated.ts` and `data/images.profile.ts`, merged in `lib/images.ts`, and rendered with `components/ui/Photo.tsx`.

## Not in the live site

There is no database, no authentication and no test suite. Analytics events are emitted through `lib/analytics.ts` but no provider is connected.
