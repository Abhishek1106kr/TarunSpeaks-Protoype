import 'server-only'
import { createHash } from 'node:crypto'
import { randomToken } from './crypto'

// Google sign-in (OpenID Connect, authorization code flow with PKCE). Only people who already have an
// account in the panel can get in: the Google email must match a user's email and be verified by Google.

export const GOOGLE_STATE_COOKIE = 'ts_google_oauth'

export const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)

export const appUrl = () => (process.env.APP_URL || 'http://localhost:3300').replace(/\/+$/, '')

export const googleRedirectUri = () => `${appUrl()}/api/auth/google/callback`

export function startGoogleSignIn(loginHint?: string) {
  const state = randomToken(24)
  const verifier = randomToken(48)
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? '',
    redirect_uri: googleRedirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    prompt: 'select_account',
  })
  if (loginHint) params.set('login_hint', loginHint)
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params}`, cookie: `${state}.${verifier}` }
}

export type GoogleProfile = { email: string; emailVerified: boolean; name?: string }

export async function finishGoogleSignIn(code: string, verifier: string): Promise<GoogleProfile> {
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID ?? '',
      client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '',
      redirect_uri: googleRedirectUri(),
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!tokenRes.ok) throw new Error(`Google token exchange failed (${tokenRes.status})`)
  const token = (await tokenRes.json()) as { access_token?: string }
  if (!token.access_token) throw new Error('Google returned no access token')

  // The access token came straight from Google over TLS, so the userinfo answer can be trusted as is.
  const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
    headers: { authorization: `Bearer ${token.access_token}` },
    signal: AbortSignal.timeout(10_000),
  })
  if (!infoRes.ok) throw new Error(`Google profile request failed (${infoRes.status})`)
  const info = (await infoRes.json()) as { email?: string; email_verified?: boolean; name?: string }
  if (!info.email) throw new Error('Google returned no email')
  return { email: info.email.trim().toLowerCase(), emailVerified: info.email_verified === true, name: info.name }
}
