import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ExternalLink } from 'lucide-react'
import { ActionForm } from '@/components/ActionForm'
import { RecipientPicker } from '@/components/coupons/RecipientPicker'
import { EmptyState, Flag, SectionHead } from '@/components/ui'
import { addRecipientsAction, deleteCouponAction, removeRecipientAction, resendCouponAction, toggleCouponAction } from '@/lib/actions/coupons'
import { requireUser } from '@/lib/auth'
import { courseOf, describeDiscount, enrolUrl, getCoupon } from '@/lib/coupons'
import { formatDate, formatDateTime } from '@/lib/format'
import { formatRupees } from '@/lib/intake'
import { statusFlag } from '../status'

export const metadata: Metadata = { title: 'Coupon' }

export default async function CouponPage({ params }: PageProps<'/coupons/[id]'>) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const [user, coupon] = await Promise.all([requireUser(), getCoupon(id)])
  if (!coupon) notFound()
  const isAdmin = user.role === 'admin'
  const flag = statusFlag[coupon.status]

  return (
    <div className="page cp-page">
      <div className="page-head">
        <div>
          <p className="crumb">
            <Link href="/coupons">Coupons</Link>
          </p>
          <h1 className="cp-title">
            {coupon.code} <Flag tone={flag.tone}>{flag.label}</Flag>
          </h1>
          <p>
            {describeDiscount(coupon.kind, coupon.value, courseOf(coupon.course).fee)} on {coupon.course}. {coupon.restricted ? 'Only the people below can use it.' : 'Anyone with the code can use it.'}
          </p>
        </div>
      </div>

      <section className="d3-section" aria-labelledby="cp-facts">
        <SectionHead id="cp-facts" title="Details" />
        <dl className="st-facts">
          <div>
            <dt>Used</dt>
            <dd>
              {coupon.uses} of {coupon.maxUses}
            </dd>
          </div>
          <div>
            <dt>Expires</dt>
            <dd>{coupon.expiresAt ? formatDateTime(coupon.expiresAt) : 'Never'}</dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd>{formatDate(coupon.createdAt)}</dd>
          </div>
          <div className="cp-wide">
            <dt>Enrol link</dt>
            <dd>
              <a href={enrolUrl(coupon.code, coupon.course)} target="_blank" rel="noreferrer">
                {enrolUrl(coupon.code, coupon.course)} <ExternalLink size={13} aria-hidden="true" />
              </a>
            </dd>
          </div>
          {coupon.note ? (
            <div>
              <dt>Note</dt>
              <dd>{coupon.note}</dd>
            </div>
          ) : null}
        </dl>
        {isAdmin ? (
          <div className="st-actions">
            <form action={toggleCouponAction}>
              <input type="hidden" name="couponId" value={coupon.id} />
              <input type="hidden" name="disabled" value={coupon.disabled ? 'false' : 'true'} />
              <button type="submit" className="btn btn-quiet">
                {coupon.disabled ? 'Enable the code' : 'Disable the code'}
              </button>
            </form>
            {coupon.uses === 0 && !coupon.redemptions.length ? (
              <ActionForm action={deleteCouponAction} submitLabel="Delete the code" pendingLabel="Deleting" submitClassName="btn btn-danger" className="cp-inline">
                <input type="hidden" name="couponId" value={coupon.id} />
              </ActionForm>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="d3-section" aria-labelledby="cp-people">
        <SectionHead id="cp-people" title="People" meta={coupon.recipients.length || undefined} />
        {coupon.recipients.length ? (
          <div className="cp-table-wrap">
            <table className="cp-table">
              <thead>
                <tr>
                  <th scope="col">Person</th>
                  <th scope="col">Emailed</th>
                  <th scope="col">Used</th>
                  {isAdmin ? <th scope="col"><span className="visually-hidden">Actions</span></th> : null}
                </tr>
              </thead>
              <tbody>
                {coupon.recipients.map((r) => (
                  <tr key={r.id}>
                    <td>
                      {r.contactId ? <Link href={`/contacts/${r.contactId}`}>{r.name || r.email}</Link> : r.name || r.email}
                      {r.name ? <span className="cp-sub">{r.email}</span> : null}
                    </td>
                    <td>{r.sentAt ? `${formatDateTime(r.sentAt)}${r.sendCount > 1 ? ` (${r.sendCount} times)` : ''}` : 'Not yet'}</td>
                    <td>{r.redeemedAt ? formatDateTime(r.redeemedAt) : 'Not yet'}</td>
                    {isAdmin ? (
                      <td className="cp-row-actions">
                        <ActionForm action={resendCouponAction} submitLabel={r.sentAt ? 'Resend' : 'Send'} pendingLabel="Sending" submitClassName="btn btn-ghost btn-tiny" className="cp-inline" reset={false}>
                          <input type="hidden" name="couponId" value={coupon.id} />
                          <input type="hidden" name="recipientId" value={r.id} />
                        </ActionForm>
                        {!r.redeemedAt ? (
                          <form action={removeRecipientAction}>
                            <input type="hidden" name="couponId" value={coupon.id} />
                            <input type="hidden" name="recipientId" value={r.id} />
                            <button type="submit" className="btn btn-ghost btn-tiny" aria-label={`Remove ${r.name || r.email}`}>
                              Remove
                            </button>
                          </form>
                        ) : null}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="meta">{coupon.restricted ? 'Nobody has this code yet.' : 'Open code: nobody is listed, anyone with it can use it.'}</p>
        )}
      </section>

      {isAdmin && coupon.recipients.length ? (
        <section className="d3-section" aria-labelledby="cp-resend">
          <SectionHead id="cp-resend" title="Email everyone again" />
          <ActionForm action={resendCouponAction} submitLabel={`Email all ${coupon.recipients.length}`} pendingLabel="Sending" submitClassName="btn btn-quiet" className="cp-form">
            <input type="hidden" name="couponId" value={coupon.id} />
            <label className="field wide">
              <span>Personal message (optional)</span>
              <textarea className="input" name="message" rows={3} maxLength={2000} placeholder="Added to the standard email, above the enrol button." />
            </label>
          </ActionForm>
        </section>
      ) : null}

      {isAdmin ? (
        <section className="d3-section" aria-labelledby="cp-add">
          <SectionHead id="cp-add" title="Give it to more people" />
          <ActionForm action={addRecipientsAction} submitLabel="Add" pendingLabel="Adding" submitClassName="btn btn-quiet" className="cp-form">
            <input type="hidden" name="couponId" value={coupon.id} />
            <RecipientPicker />
            <label className="field wide">
              <span>Or type emails</span>
              <textarea className="input" name="emails" rows={2} placeholder="one@example.com, two@example.com" />
            </label>
            <label className="check">
              <input type="checkbox" name="sendNow" defaultChecked />
              <span>Email the code to them now</span>
            </label>
          </ActionForm>
        </section>
      ) : null}

      <section className="d3-section" aria-labelledby="cp-redemptions">
        <SectionHead id="cp-redemptions" title="Payments with this code" meta={coupon.redemptions.length || undefined} />
        {coupon.redemptions.length ? (
          <ul className="cp-redemptions">
            {coupon.redemptions.map((r) => (
              <li key={r.id}>
                <strong>{r.email}</strong> paid {r.amount != null ? formatRupees(r.amount) : 'an unknown amount'}
                {r.offRupees != null ? ` (${formatRupees(r.offRupees)} off)` : ''} on {formatDateTime(r.createdAt)}. <span className="cp-sub">Payment {r.paymentId}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Not used yet" compact>
            Verified Razorpay payments that use this code appear here.
          </EmptyState>
        )}
      </section>
    </div>
  )
}
