import type { Metadata } from 'next'
import { Mail } from 'lucide-react'
import { EmptyState, Flag, type FlagTone } from '@/components/ui'
import { requireAdmin } from '@/lib/auth'
import { listOutbox } from '@/lib/cms'
import { Ago } from '@/lib/ui/time'

export const metadata: Metadata = { title: 'Outbox' }

const tone: Record<string, FlagTone> = { sent: 'green', queued: 'amber', logged: 'blue', failed: 'red' }
const label: Record<string, string> = { sent: 'Sent', queued: 'Queued', logged: 'Logged, not sent', failed: 'Failed' }

export default async function OutboxPage() {
  await requireAdmin()
  const mails = await listOutbox(50)
  const logged = mails.some((m) => m.status === 'logged')

  return (
    <div className="page cms-page">
      <div className="page-head">
        <div>
          <h1>Outbox</h1>
          <p>Emails the panel has sent or tried to send, newest first. Open one to read it as the recipient would. Links inside the preview are switched off.</p>
        </div>
      </div>
      {logged ? <p className="notice cms-notice">No email service is set up (RESEND_API_KEY), so emails are saved here as &ldquo;Logged, not sent&rdquo;. Nobody received them.</p> : null}
      {mails.length ? (
        <ul className="cms-mails">
          {mails.map((m) => (
            <li key={m.id} className="cms-mail">
              <details>
                <summary className="cms-mail-head">
                  <span className="cms-mail-text">
                    <strong>{m.subject}</strong>
                    <span className="meta">
                      To {m.to}, <Ago value={m.createdAt} className="" />
                    </span>
                  </span>
                  <Flag tone={tone[m.status] ?? 'off'}>{label[m.status] ?? m.status}</Flag>
                </summary>
                {m.error ? <p className="form-error">{m.error}</p> : null}
                {m.html ? (
                  <>
                    <iframe className="cms-mail-frame" title={`Email: ${m.subject}`} sandbox="" srcDoc={m.html} />
                    {m.text ? (
                      <details className="cms-mail-plain">
                        <summary>Plain text version, with the full link addresses</summary>
                        <pre className="code cms-json">{m.text}</pre>
                      </details>
                    ) : null}
                  </>
                ) : (
                  <pre className="code cms-json">{m.text}</pre>
                )}
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Mail} title="No emails yet">
          Approval emails appear here once someone proposes a website change.
        </EmptyState>
      )}
    </div>
  )
}
