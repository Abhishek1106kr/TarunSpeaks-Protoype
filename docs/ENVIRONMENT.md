# Environment variables

Set in Vercel (Project Settings, Environment Variables) or in `nextjs/.env.local` for development. Never commit real values.

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Yes in production | Canonical origin for metadata, sitemap and JSON-LD. Example: `https://example.com`. If unset, code falls back to a hard-coded default in `lib/seo.ts`. |
| `CONTACT_WEBHOOK_URL` | One delivery option needed | Enquiries are POSTed here. Example: `https://hooks.example.com/abc`. |
| `RESEND_API_KEY` | Alternative to the webhook | Resend API key. Example: `re_xxxxxxxx`. |
| `CONTACT_TO_EMAIL` | With Resend | Inbox that receives enquiries. |
| `CONTACT_FROM_EMAIL` | With Resend | Verified sender address. |

If no delivery option is set, the enquiry form tells the visitor it could not be delivered. It does not show success.
