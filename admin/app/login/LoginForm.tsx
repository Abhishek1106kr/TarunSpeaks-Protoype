'use client'

import { useActionState, useState } from 'react'
import { ArrowRight, CircleAlert, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import { SubmitButton, type ActionState } from '@/components/ActionForm'
import { login } from './actions'

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

export function LoginForm({ googleError }: { googleError?: string }) {
  const [state, action] = useActionState<ActionState, FormData>(login, {})
  const [show, setShow] = useState(false)
  // Controlled, so the email survives the form reset after a wrong password.
  const [email, setEmail] = useState('')
  const error = state.error ?? googleError
  const invalid = Boolean(state.error)

  return (
    <>
      <div className="login-head">
        <h1>Welcome back</h1>
        <p>Sign in to manage enquiries, the CRM and both websites.</p>
      </div>

      {error ? (
        <p className="login-alert" role="alert" id="login-error">
          <CircleAlert className="icon-sm" aria-hidden="true" />
          {error}
        </p>
      ) : null}

      <form action={action} className="login-form">
        <div className="login-field">
          <label htmlFor="email">Email address</label>
          <div className="login-input-wrap">
          <Mail className="login-input-icon" aria-hidden="true" />
          <input
            className="login-input"
            id="email"
            type="email"
            name="email"
            autoComplete="username"
            placeholder="Enter email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            maxLength={200}
            autoFocus
            aria-invalid={invalid}
            aria-describedby={invalid ? 'login-error' : undefined}
          />
          </div>
        </div>
        <div className="login-field">
          <label htmlFor="password">Password</label>
          <div className="login-input-wrap">
            <LockKeyhole className="login-input-icon" aria-hidden="true" />
            <input
              className="login-input"
              id="password"
              type={show ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              maxLength={200}
              aria-invalid={invalid}
              aria-describedby={invalid ? 'login-error' : undefined}
            />
            <button type="button" className="login-reveal" onClick={() => setShow((v) => !v)} aria-pressed={show} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff className="icon-sm" aria-hidden="true" /> : <Eye className="icon-sm" aria-hidden="true" />}
            </button>
          </div>
        </div>
        <SubmitButton className="login-primary" pendingLabel="Signing in">
          Sign in <ArrowRight className="login-arrow" aria-hidden="true" />
        </SubmitButton>
      </form>

      <div className="login-or">
        <span>or</span>
      </div>
      <a className="login-google" href="/api/auth/google">
        <GoogleMark />
        Continue with Google
      </a>
    </>
  )
}
