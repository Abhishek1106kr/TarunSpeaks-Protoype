'use client'

// Browser side of web push. Firebase loads only when used (dynamic import), so pages without push pay nothing.
import type { PublicFirebaseConfig } from '@/lib/push-config'

export const SW_URL = '/firebase-messaging-sw.js'
// The token this browser saved, so the page can tell "on" from "off" without asking FCM for a new one.
export const TOKEN_KEY = 'ts-push-token'

// Fired on window when this tab turns notifications on or off.
export const PUSH_CHANGED = 'ts-push-changed'

export type DeviceState = 'checking' | 'unsupported' | 'blocked' | 'off' | 'on'

export function storedToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

function storeToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Private mode: the device list on the server still shows it.
  }
  window.dispatchEvent(new Event(PUSH_CHANGED))
}

export async function pushSupported(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator) || !window.isSecureContext) return false
  const { isSupported } = await import('firebase/messaging')
  return isSupported().catch(() => false)
}

export async function messagingFor(config: PublicFirebaseConfig) {
  const [{ getApps, initializeApp }, { getMessaging }] = await Promise.all([import('firebase/app'), import('firebase/messaging')])
  const { vapidKey: _vapid, ...web } = config
  void _vapid
  const app = getApps()[0] ?? initializeApp(web)
  return getMessaging(app)
}

async function registerWorker() {
  const registration = await navigator.serviceWorker.register(SW_URL, { scope: '/' })
  await navigator.serviceWorker.ready
  return registration
}

// Asks for permission (must run from a click), registers the worker and returns the FCM token.
export async function enablePush(config: PublicFirebaseConfig): Promise<{ token: string } | { error: string; state?: DeviceState }> {
  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission()
  if (permission === 'denied') return { error: 'The browser blocked notifications for this site. Allow them in the site settings, then try again.', state: 'blocked' }
  if (permission !== 'granted') return { error: 'Notifications were not allowed. Turn them on again when you are ready.', state: 'off' }
  const registration = await registerWorker()
  const { getToken } = await import('firebase/messaging')
  const token = await getToken(await messagingFor(config), { vapidKey: config.vapidKey, serviceWorkerRegistration: registration })
  if (!token) return { error: 'The browser did not return a token. Try again.' }
  storeToken(token)
  return { token }
}

// Unsubscribes this browser from FCM; the caller removes the token on the server.
export async function disablePush(config: PublicFirebaseConfig) {
  try {
    const registration = await navigator.serviceWorker.getRegistration(SW_URL)
    if (registration) {
      const { deleteToken } = await import('firebase/messaging')
      await deleteToken(await messagingFor(config))
    }
  } catch {
    // The server-side removal is what stops notifications; FCM forgets an unused token on its own.
  }
  storeToken(null)
}

export const forgetToken = () => storeToken(null)
