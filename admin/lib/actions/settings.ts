'use server'

// Server Actions for Settings > Enquiry emails (admins only).
import { revalidatePath } from 'next/cache'
import { requireAdmin } from '../auth'
import { isEmail } from '../enquiry-email'
import { getEnquiryRecipients, saveEnquiryRecipients } from '../enquiry-notify'
import { savePaymentSettings } from '../payment-settings'

export type RecipientState = { ok?: boolean; error?: string; message?: string }

// useActionState form with field `email`.
export async function addEnquiryRecipientAction(_state: RecipientState, formData: FormData): Promise<RecipientState> {
  const admin = await requireAdmin()
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase()
  if (!isEmail(email)) return { error: 'Enter a valid email address.' }
  const { saved } = await getEnquiryRecipients()
  if (saved.includes(email)) return { error: `${email} is already on the list.` }
  const result = await saveEnquiryRecipients([...saved, email], admin.id)
  if (!result.ok) return { error: result.error }
  revalidatePath('/settings')
  return { ok: true, message: `${email} now receives every new enquiry.` }
}

// Form action with field `email`.
export async function removeEnquiryRecipientAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin()
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase()
  const { saved } = await getEnquiryRecipients()
  if (!saved.includes(email)) return
  await saveEnquiryRecipients(
    saved.filter((e) => e !== email),
    admin.id,
  )
  revalidatePath('/settings')
}

// Settings > Payments: fields `accountId`, `merchantId`.
export async function savePaymentSettingsAction(_state: RecipientState, formData: FormData): Promise<RecipientState> {
  const admin = await requireAdmin()
  const result = await savePaymentSettings({ accountId: String(formData.get('accountId') ?? ''), merchantId: String(formData.get('merchantId') ?? '') }, admin.id)
  if (!result.ok) return { error: result.error }
  revalidatePath('/settings')
  return { ok: true, message: 'Razorpay account details saved.' }
}
