import 'server-only'
import { eq } from 'drizzle-orm'
import { getDb, schema } from '@/db'

// Razorpay account details shown in Settings > Payments. These identify the account and are not secret.
// The checkout keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) live only in the brand site's environment.
export const PAYMENT_SETTINGS_KEY = 'razorpay_account'

export type PaymentSettings = { accountId: string; merchantId: string; updatedAt: Date | null; updatedByName: string | null }

export const ACCOUNT_ID_PATTERN = /^acc_[A-Za-z0-9]{6,40}$/
export const MERCHANT_ID_PATTERN = /^[A-Za-z0-9]{6,40}$/

export async function getPaymentSettings(): Promise<PaymentSettings> {
  const db = getDb()
  const [row] = await db
    .select({ value: schema.appSettings.value, updatedAt: schema.appSettings.updatedAt, name: schema.users.name })
    .from(schema.appSettings)
    .leftJoin(schema.users, eq(schema.users.id, schema.appSettings.updatedBy))
    .where(eq(schema.appSettings.key, PAYMENT_SETTINGS_KEY))
  const value = (row?.value ?? {}) as { accountId?: unknown; merchantId?: unknown }
  return {
    accountId: typeof value.accountId === 'string' ? value.accountId : '',
    merchantId: typeof value.merchantId === 'string' ? value.merchantId : '',
    updatedAt: row?.updatedAt ?? null,
    updatedByName: row?.name ?? null,
  }
}

export async function savePaymentSettings(input: { accountId: string; merchantId: string }, userId: string | null): Promise<{ ok: true } | { ok: false; error: string }> {
  const accountId = input.accountId.trim()
  const merchantId = input.merchantId.trim()
  if (accountId && !ACCOUNT_ID_PATTERN.test(accountId)) return { ok: false, error: 'The account ID starts with acc_ followed by letters and numbers.' }
  if (merchantId && !MERCHANT_ID_PATTERN.test(merchantId)) return { ok: false, error: 'The merchant ID is letters and numbers only.' }
  if (/^rzp_/i.test(accountId) || /^rzp_/i.test(merchantId)) return { ok: false, error: 'That looks like a checkout key. Keys belong in the website environment, not here.' }
  const value = { accountId, merchantId }
  await getDb()
    .insert(schema.appSettings)
    .values({ key: PAYMENT_SETTINGS_KEY, value, updatedBy: userId })
    .onConflictDoUpdate({ target: schema.appSettings.key, set: { value, updatedBy: userId, updatedAt: new Date() } })
  return { ok: true }
}
