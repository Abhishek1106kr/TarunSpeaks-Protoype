// Web push (Firebase Cloud Messaging) configuration. Pure: reads an env object, no database, no Firebase imports,
// so it is unit-tested directly (tests/push.test.ts). Import it only from server code: the service account must never
// reach a client bundle. The browser receives `PublicFirebaseConfig` as props from a server component.

export type PublicFirebaseConfig = {
  apiKey: string
  authDomain: string
  projectId: string
  messagingSenderId: string
  appId: string
  vapidKey: string
}

export type ServiceAccount = { projectId: string; clientEmail: string; privateKey: string }

export type PushConfig = { configured: true; web: PublicFirebaseConfig; serviceAccount: ServiceAccount } | { configured: false; missing: string[] }

type Env = Record<string, string | undefined>

const publicKeys = {
  apiKey: 'NEXT_PUBLIC_FIREBASE_API_KEY',
  authDomain: 'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
  projectId: 'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
  messagingSenderId: 'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  appId: 'NEXT_PUBLIC_FIREBASE_APP_ID',
  vapidKey: 'NEXT_PUBLIC_FIREBASE_VAPID_KEY',
} as const satisfies Record<keyof PublicFirebaseConfig, string>

export const PUSH_ENV_VARS = [...Object.values(publicKeys), 'FIREBASE_SERVICE_ACCOUNT'] as const

// FIREBASE_SERVICE_ACCOUNT holds the service-account JSON file's contents, either raw or base64-encoded.
export function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
  const value = (raw ?? '').trim()
  if (!value) return null
  let text = value
  if (!value.startsWith('{')) {
    try {
      text = Buffer.from(value, 'base64').toString('utf8').trim()
    } catch {
      return null
    }
  }
  try {
    const json = JSON.parse(text) as Record<string, unknown>
    const projectId = typeof json.project_id === 'string' ? json.project_id : ''
    const clientEmail = typeof json.client_email === 'string' ? json.client_email : ''
    // Env files often store the key with literal "\n" sequences.
    const privateKey = typeof json.private_key === 'string' ? json.private_key.replace(/\\n/g, '\n') : ''
    if (!projectId || !clientEmail || !privateKey.includes('PRIVATE KEY')) return null
    return { projectId, clientEmail, privateKey }
  } catch {
    return null
  }
}

// Configured only when every public value is set and the service account parses. Anything less is "not set up".
export function readPushConfig(env: Env = process.env): PushConfig {
  const missing: string[] = []
  const web = {} as PublicFirebaseConfig
  for (const [field, name] of Object.entries(publicKeys) as [keyof PublicFirebaseConfig, string][]) {
    const value = (env[name] ?? '').trim()
    if (!value) missing.push(name)
    web[field] = value
  }
  const serviceAccount = parseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT)
  if (!serviceAccount) missing.push('FIREBASE_SERVICE_ACCOUNT')
  if (missing.length || !serviceAccount) return { configured: false, missing }
  return { configured: true, web, serviceAccount }
}

export const pushConfigured = (env: Env = process.env) => readPushConfig(env).configured

// The public web config for the browser, or null when push is not set up.
export function publicPushConfig(env: Env = process.env): PublicFirebaseConfig | null {
  const config = readPushConfig(env)
  return config.configured ? config.web : null
}

// A short device name from the user agent, e.g. "Chrome on Windows" or "Safari on iPhone".
export function deviceLabel(userAgent: string | null | undefined): string {
  const ua = userAgent ?? ''
  if (!ua) return 'Unknown browser'
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/.test(ua)
      ? 'Opera'
      : /SamsungBrowser/.test(ua)
        ? 'Samsung Internet'
        : /Firefox\/|FxiOS/.test(ua)
          ? 'Firefox'
          : /Chrome\/|CriOS/.test(ua)
            ? 'Chrome'
            : /Safari\//.test(ua)
              ? 'Safari'
              : 'Browser'
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Mac OS X|Macintosh/.test(ua)
            ? 'macOS'
            : /CrOS/.test(ua)
              ? 'ChromeOS'
              : /Linux/.test(ua)
                ? 'Linux'
                : ''
  return os ? `${browser} on ${os}` : browser
}
