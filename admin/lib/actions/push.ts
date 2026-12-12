'use server'

// Server Actions for "Notifications on this device" (Settings). Every action acts only on the signed-in user's devices.
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireUser } from '../auth'
import { notifyUsers, removePushToken, savePushToken } from '../push'
import { deviceLabel, pushConfigured } from '../push-config'

export type PushActionResult = { ok?: boolean; error?: string; message?: string }

const tokenSchema = z.string().trim().min(20).max(4096)

export async function savePushTokenAction(token: string): Promise<PushActionResult> {
  const user = await requireUser()
  if (!pushConfigured()) return { error: 'Notifications are not set up on this panel yet.' }
  const parsed = tokenSchema.safeParse(token)
  if (!parsed.success) return { error: 'The browser returned an unusable token. Try again.' }
  await savePushToken(user.id, parsed.data, deviceLabel((await headers()).get('user-agent')))
  revalidatePath('/settings')
  return { ok: true, message: 'Notifications are on for this device.' }
}

// Turn off: forget this browser's token.
export async function removePushTokenAction(token: string): Promise<PushActionResult> {
  const user = await requireUser()
  const parsed = tokenSchema.safeParse(token)
  if (!parsed.success) return { error: 'Unknown device.' }
  await removePushToken(user.id, { token: parsed.data })
  revalidatePath('/settings')
  return { ok: true, message: 'Notifications are off for this device.' }
}

// Remove one of the user's devices from the list.
export async function removePushDeviceAction(id: string): Promise<PushActionResult> {
  const user = await requireUser()
  if (!z.uuid().safeParse(id).success) return { error: 'Unknown device.' }
  const removed = await removePushToken(user.id, { id })
  revalidatePath('/settings')
  return removed ? { ok: true, message: 'Device removed.' } : { error: 'That device was already removed.' }
}

export async function sendTestPushAction(): Promise<PushActionResult> {
  const user = await requireUser()
  if (!pushConfigured()) return { error: 'Notifications are not set up on this panel yet.' }
  const result = await notifyUsers([user.id], { title: 'Test notification', body: 'Notifications from the TarunSpeaks admin reach this device.', link: '/settings?section=notifications' })
  revalidatePath('/settings')
  if (result.skipped === 'no-devices') return { error: 'No device has notifications on. Turn them on first.' }
  if (!result.sent) return { error: result.removed ? 'The device no longer accepts notifications and was removed. Turn them on again.' : 'Sending failed. Check the server log.' }
  const devices = result.sent === 1 ? '1 device' : `${result.sent} devices`
  return { ok: true, message: `Test sent to ${devices}.${result.removed ? ` Removed ${result.removed} expired ${result.removed === 1 ? 'device' : 'devices'}.` : ''}` }
}
