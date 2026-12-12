import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ExternalLink, Globe } from 'lucide-react'
import { EmptyState, Flag } from '@/components/ui'
import { PublishAgainButton } from '@/components/cms/Actions'
import { siteInfo, type SiteSlug } from '@/components/cms/sites'
import { getCurrentUser } from '@/lib/auth'
import { cmsOverview, listChanges } from '@/lib/cms'
import { Ago } from '@/lib/ui/time'

export const metadata: Metadata = { title: 'Website' }

export default async function WebsiteOverview() {
  const user = await getCurrentUser()
  const isAdmin = user?.role === 'admin'
  const [sites, pending] = await Promise.all([cmsOverview(), listChanges({ status: 'pending', limit: 5 })])
  const totalDocs = sites.reduce((n, s) => n + s.documents, 0)

  return (
    <div className="page cms-page">
      <div className="page-head">
        <div>
          <h1>Website</h1>
          <p>Edit the content of both public sites. Every edit is a change request: it goes live only after the owner approves it.</p>
        </div>
        <div className="actions">
          <Link className="btn btn-quiet" href="/website/changes">
            All changes
          </Link>
          {isAdmin ? (
            <Link className="btn btn-quiet" href="/website/outbox">
              Outbox
            </Link>
          ) : null}
        </div>
      </div>

      {totalDocs === 0 ? (
        <EmptyState icon={Globe} title="No site content in the panel yet">
          The content documents are loaded from each site&apos;s <code>cms/defaults.json</code>. Run <code>npm run cms:seed</code> in the admin folder, then reload this page.
        </EmptyState>
      ) : null}

      <div className="cms-sites">
        {sites.map((s) => {
          const info = siteInfo[s.site as SiteSlug]
          const failed = s.lastPublishResult !== null && /fail|error/i.test(s.lastPublishResult)
          return (
            <section key={s.site} className="panel cms-site" aria-labelledby={`site-${s.site}`}>
              <div className="cms-site-head">
                <div>
                  <h2 id={`site-${s.site}`}>{s.label}</h2>
                  <a className="cms-site-domain" href={info.url} target="_blank" rel="noreferrer">
                    {info.domain}
                    <ExternalLink className="icon-xs" aria-hidden="true" />
                    <span className="visually-hidden"> (opens in a new tab)</span>
                  </a>
                </div>
                <span className="meta">{info.role}</span>
              </div>
              <dl className="cms-site-stats">
                <div>
                  <dt>Documents</dt>
                  <dd className="num">{s.documents}</dd>
                </div>
                <div>
                  <dt>Waiting for approval</dt>
                  <dd className="num">{s.pending ? <Link href={`/website/changes?status=pending&site=${s.site}`}>{s.pending}</Link> : 0}</dd>
                </div>
                <div>
                  <dt>Last published</dt>
                  <dd>{s.lastPublishedAt ? <Ago value={s.lastPublishedAt} /> : 'Never'}</dd>
                </div>
              </dl>
              <div className="cms-site-publish">
                <p className="meta">
                  Publishing:{' '}
                  {s.localDir && s.deployHook
                    ? 'writes the local site folder and triggers the deploy hook.'
                    : s.localDir
                      ? 'writes the local site folder (development).'
                      : s.deployHook
                        ? 'triggers the Vercel deploy hook. The site updates in a minute or two.'
                        : 'not set up. Approved content is saved here, but the site is not updated until a local folder or deploy hook is configured.'}
                </p>
                {s.lastPublishResult ? (
                  <p className="cms-publish-result">
                    <Flag tone={failed ? 'red' : 'green'}>{failed ? 'Last publish failed' : 'Last publish'}</Flag>
                    <span>{s.lastPublishResult}</span>
                  </p>
                ) : null}
                {isAdmin && (failed || s.lastPublishedAt) ? <PublishAgainButton site={s.site} /> : null}
              </div>
              <div className="cms-site-foot">
                <Link className="btn btn-primary" href={`/website/${s.site}`}>
                  Edit {s.label} content
                  <ArrowRight className="icon-sm" aria-hidden="true" />
                </Link>
              </div>
            </section>
          )
        })}
      </div>

      <section aria-labelledby="pending-h">
        <div className="sec-head">
          <h2 id="pending-h">Waiting for approval</h2>
          <Link className="sec-more" href="/website/changes?status=pending">
            See all
          </Link>
        </div>
        {pending.length ? (
          <ul className="home-list">
            {pending.map((c) => (
              <li key={c.id} className="home-item">
                <div className="home-item-text">
                  <Link className="home-item-link" href={`/website/changes?status=pending#change-${c.id}`}>
                    {c.title}
                  </Link>
                  <small>
                    {siteInfo[c.site as SiteSlug]?.name ?? c.site}, {c.diffCount === 1 ? '1 change' : `${c.diffCount} changes`}, by {c.authorName ?? 'unknown'}
                  </small>
                </div>
                <span className="home-item-end">
                  <Ago value={c.createdAt} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState compact title="Nothing waiting">
            Proposed edits appear here until the owner approves or rejects them.
          </EmptyState>
        )}
      </section>
    </div>
  )
}
