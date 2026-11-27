---
name: project-deployment
description: "How tarunspeaks.in is deployed (Vercel project, GoDaddy DNS, rmdm subdomain proxy) and what was still open on 2026-11-08"
metadata:
  node_type: memory
  type: project
  originSessionId: e4e86915-b5d4-402e-b7ca-bcd0aaa1e000
  modified: 2026-11-08T11:26:07.263Z
---

Live since 2026-11-08: the Next.js site in `TarunSpeaks-Protoype/nextjs` serves https://tarunspeaks.in from the Vercel project `tarunspeaks` (team demoDesk's projects, `team_8N4N0GQxmDr9Jkc8dqbq5I40`, project `prj_dWxCUVW38u0jpwngh9vGiWJV4D4q`), Root Directory `nextjs`, auto-deploys on push to `main`. `www` redirects to the apex. `rmdm.tarunspeaks.in` shows the old RMDM course page by proxying `https://tarunspeaks-landing.netlify.app` through a host-based `beforeFiles` rewrite in `nextjs/next.config.ts`.

DNS: the user only has GoDaddy access; nameservers are GoDaddy (ns77/ns78.domaincontrol.com). Records: A @ 216.198.79.1 and 64.29.17.1, CNAME www and rmdm to 8fa64bebf0f1f0ac.vercel-dns-017.com, plus Hostinger email records (MX mx1/mx2.hostinger.com, SPF TXT, hostingermail-a/b/c DKIM CNAMEs, autodiscover/autoconfig). The auto-mode classifier blocks Claude from creating DNS records or issuing certs, so the user edits GoDaddy; a production redeploy is what got Vercel to issue the HTTPS certificates.

The GitHub repo homepage still points at the old `tarun-speaks-protoype.vercel.app` (another Vercel account, akhinishs-projects, serves the legacy Vite site).

**Why:** future sessions need this to deploy or debug without rediscovering it.

**How to apply:** push to main to deploy; verify on tarunspeaks.in. Open items the user deferred to "tomorrow" on 2026-11-08: phone pages still long (offer to collapse program details on phones, needs approval), ask for a screenshot of any remaining phone breakage, confirm +91 97702 23646 is on WhatsApp, whether to tidy the journey article's repeated lines and emoji, set `CONTACT_WEBHOOK_URL` (or Resend) so enquiries are delivered. Owner confirmed 30,000+ trained is the correct figure. Coding goes through Codex per [[feedback-codex-workflow]].
