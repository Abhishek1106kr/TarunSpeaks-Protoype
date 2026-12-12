import { count, eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { unreadCount } from './inbox'

// Badge counts for the sidebar: approvals waiting and unread inbox items.
export async function navCounts() {
  const [[approvals], unread] = await Promise.all([getDb().select({ n: count() }).from(schema.approvals).where(eq(schema.approvals.status, 'pending')), unreadCount()])
  return { approvals: approvals?.n ?? 0, unread }
}
