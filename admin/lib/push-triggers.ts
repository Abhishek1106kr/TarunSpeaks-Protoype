import 'server-only'
// The events that send a push notification. Each one returns at once: the send runs after the response (or detached
// outside a request), is a no-op when push is not set up, and never throws into the caller.
import { inBackground, notifyAdmins, notifyApprovers } from './push'

const siteNames: Record<string, string> = { brand: 'TarunSpeaks', portfolio: 'Tarun Makhija' }

// A website change request was saved (by a team member, an agent or a rollback): tell the approvers.
// `author` may be a lookup, so the name is only fetched when a notification is actually sent.
export function onSiteChangeProposed(change: { id: string; site: string; title: string; author: string | (() => Promise<string>) }) {
  inBackground(async () =>
    notifyApprovers({
      title: `Website change to review: ${siteNames[change.site] ?? change.site}`,
      body: `${change.title}. Proposed by ${typeof change.author === 'string' ? change.author : await change.author()}.`,
      link: '/website/changes',
    }),
  )
}

// A website enquiry arrived through /api/intake: tell every admin.
export function onEnquiryReceived(item: { inboxItemId: string | null | undefined; subject: string; from: string; title?: string }) {
  inBackground(() =>
    notifyAdmins({
      title: item.title ?? 'New website enquiry',
      body: item.from ? `${item.subject}. From ${item.from}.` : item.subject,
      link: item.inboxItemId ? `/inbox?item=${item.inboxItemId}` : '/inbox',
    }),
  )
}

// An agent queued a CRM write for approval: tell every admin.
export function onApprovalQueued(approval: { id: string; agentName: string; summary: string }) {
  inBackground(() =>
    notifyAdmins({
      title: `Approval needed: ${approval.agentName}`,
      body: approval.summary,
      link: '/approvals',
    }),
  )
}
