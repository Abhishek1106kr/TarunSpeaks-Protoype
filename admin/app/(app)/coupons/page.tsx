import type { Metadata } from 'next'
import Link from 'next/link'
import { TicketPercent } from 'lucide-react'
import { ActionForm } from '@/components/ActionForm'
import { EmptyState, Flag } from '@/components/ui'
import { createCouponAction } from '@/lib/actions/coupons'
import { requireUser } from '@/lib/auth'
import { getContact } from '@/lib/crm'
import { courseOf, describeDiscount, listCoupons } from '@/lib/coupons'
import { formatDate } from '@/lib/format'
import { mailMode } from '@/lib/enquiry-email'
import { CouponFields } from './CouponFields'
import { statusFlag } from './status'

export const metadata: Metadata = { title: 'Coupons' }

const uuidLike = /^[0-9a-f-]{36}$/i

export default async function CouponsPage({ searchParams }: PageProps<'/coupons'>) {
  const user = await requireUser()
  const isAdmin = user.role === 'admin'
  const sp = await searchParams
  const to = typeof sp.to === 'string' && uuidLike.test(sp.to) ? await getContact(sp.to) : null
  const coupons = await listCoupons()
  const mail = mailMode()

  return (
    <div className="page cp-page">
      <div className="page-head">
        <div>
          <h1>Coupons</h1>
          <p>Discount and scholarship codes for the courses. Give a code to chosen people, email it to them, and see when they enrol with it. The website checks every code here before checkout.</p>
        </div>
      </div>
      {sp.deleted ? (
        <p className="notice" role="status">
          The code was deleted.
        </p>
      ) : null}

      {isAdmin ? (
        <details className="disclosure cp-new" open={!coupons.length || Boolean(to)}>
          <summary className="btn btn-primary">New code</summary>
          {mail !== 'live' ? <p className="notice">Email sending is not set up yet, so code emails are saved to the Outbox instead of being delivered.</p> : null}
          <ActionForm action={createCouponAction} submitLabel="Create code" pendingLabel="Creating" className="cp-form">
            <CouponFields initial={to ? [{ contactId: to.id, email: to.email, name: to.name, organisation: to.organisationName }] : []} />
          </ActionForm>
        </details>
      ) : (
        <p className="meta">Only admins can create or send codes.</p>
      )}

      {coupons.length ? (
        <div className="cp-table-wrap">
          <table className="cp-table">
            <thead>
              <tr>
                <th scope="col">Code</th>
                <th scope="col">Discount</th>
                <th scope="col">For</th>
                <th scope="col">Used</th>
                <th scope="col">Status</th>
                <th scope="col" className="cp-hide-narrow">
                  Expires
                </th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => {
                const sent = c.recipients.filter((r) => r.sentAt).length
                const names = c.recipients.map((r) => r.name || r.email)
                return (
                  <tr key={c.id}>
                    <td>
                      <Link className="cp-code-link" href={`/coupons/${c.id}`}>
                        {c.code}
                      </Link>
                      {c.note ? <span className="cp-sub">{c.note}</span> : null}
                    </td>
                    <td>{describeDiscount(c.kind, c.value, courseOf(c.course).fee)}<br /><span className="small muted">{courseOf(c.course).name}</span></td>
                    <td>
                      {c.restricted ? (names.length > 2 ? `${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : names.join(', ')) : 'Anyone with the code'}
                      {c.recipients.length ? <span className="cp-sub">{sent ? `Emailed ${sent} of ${c.recipients.length}` : 'Not emailed'}</span> : null}
                    </td>
                    <td className="cp-num">
                      {c.uses} of {c.maxUses}
                    </td>
                    <td>
                      <Flag tone={statusFlag[c.status].tone}>{statusFlag[c.status].label}</Flag>
                    </td>
                    <td className="cp-hide-narrow">{c.expiresAt ? formatDate(c.expiresAt) : 'Never'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={TicketPercent} title="No codes yet">
          {isAdmin ? 'Create the first one with New code.' : 'An admin can create one.'}
        </EmptyState>
      )}
    </div>
  )
}
