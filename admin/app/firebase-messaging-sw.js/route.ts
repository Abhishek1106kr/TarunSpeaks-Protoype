// GET /firebase-messaging-sw.js: the push service worker, built from the public Firebase config in the environment.
// Public by design (browsers fetch it without cookies); it holds only NEXT_PUBLIC_ values.
import { SDK_VERSION } from 'firebase/app'
import { publicPushConfig } from '@/lib/push-config'

export const dynamic = 'force-dynamic'

const headers = {
  'Content-Type': 'application/javascript; charset=utf-8',
  'Service-Worker-Allowed': '/',
  'Cache-Control': 'no-cache',
}

// When push is not set up, a worker that was installed earlier removes itself.
const retire = `self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.registration.unregister()))
`

function worker(config: Record<string, string>, version: string) {
  return `// TarunSpeaks admin: web push (Firebase Cloud Messaging). Generated from the panel's environment.

// Registered before Firebase loads, so the SDK does not take over clicks on our notifications.
self.addEventListener('notificationclick', (event) => {
  const data = (event.notification && event.notification.data) || {}
  if (!data.tsLink) return
  event.notification.close()
  const target = new URL(data.tsLink, self.location.origin)
  const url = target.origin === self.location.origin ? target.href : self.location.origin + '/'
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const same = windows.find((w) => w.url === url)
    if (same) return same.focus()
    const ours = windows.find((w) => new URL(w.url).origin === self.location.origin)
    if (ours) {
      try {
        await ours.focus()
        if ('navigate' in ours) return await ours.navigate(url)
      } catch (e) {}
    }
    return self.clients.openWindow(url)
  })())
})

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

importScripts('https://www.gstatic.com/firebasejs/${version}/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/${version}/firebase-messaging-compat.js')

firebase.initializeApp(${JSON.stringify(config)})
const messaging = firebase.messaging()

// The panel sends data-only messages, so this handler draws every notification.
messaging.onBackgroundMessage((payload) => {
  if (payload.notification) return
  const data = payload.data || {}
  return self.registration.showNotification(data.title || 'TarunSpeaks admin', {
    body: data.body || '',
    icon: '/icon.svg',
    data: { tsLink: data.link || '/' },
  })
})
`
}

export function GET() {
  const config = publicPushConfig()
  if (!config) return new Response(retire, { headers })
  const { apiKey, authDomain, projectId, messagingSenderId, appId } = config
  return new Response(worker({ apiKey, authDomain, projectId, messagingSenderId, appId }, SDK_VERSION), { headers })
}
