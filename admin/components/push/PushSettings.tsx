'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, BellOff, MonitorSmartphone, Send } from 'lucide-react'
import { toast } from '@/components/Toaster'
import { Button, EmptyState, Flag, SectionHead, type FlagTone } from '@/components/ui'
import { removePushDeviceAction, removePushTokenAction, savePushTokenAction, sendTestPushAction } from '@/lib/actions/push'
import type { PublicFirebaseConfig } from '@/lib/push-config'
import { disablePush, enablePush, forgetToken, pushSupported, storedToken, type DeviceState } from './client'

export type DeviceRow = { id: string; label: string; added: string; lastSeen: string; tail: string }

type State = DeviceState | 'not-set-up'

const flags: Record<State, { tone: FlagTone; label: string }> = {
  'not-set-up': { tone: 'off', label: 'Not set up' },
  checking: { tone: 'off', label: 'Checking' },
  unsupported: { tone: 'off', label: 'Not available' },
  blocked: { tone: 'red', label: 'Blocked by browser' },
  off: { tone: 'off', label: 'Off' },
  on: { tone: 'green', label: 'On' },
}

export function PushSettings({ config, devices }: { config: PublicFirebaseConfig | null; devices: DeviceRow[] }) {
  const router = useRouter()
  const [state, setState] = useState<State>(config ? 'checking' : 'not-set-up')
  const [token, setToken] = useState<string | null>(null)
  const [busy, setBusy] = useState<null | 'on' | 'off' | 'test'>(null)
  const [removing, startRemove] = useTransition()
  const [error, setError] = useState<string | null>(null)

  // Work out this browser's state: support, permission, and whether its saved token is still in the list.
  useEffect(() => {
    if (!config) return
    let cancelled = false
    pushSupported().then((supported) => {
      if (cancelled) return
      const saved = storedToken()
      setToken(saved)
      if (!supported) setState('unsupported')
      else if (Notification.permission === 'denied') setState('blocked')
      else if (Notification.permission === 'granted' && saved && devices.some((d) => saved.endsWith(d.tail))) setState('on')
      else setState('off')
    })
    return () => {
      cancelled = true
    }
  }, [config, devices])

  async function turnOn() {
    if (!config) return
    setBusy('on')
    setError(null)
    try {
      const result = await enablePush(config)
      if ('error' in result) {
        setError(result.error)
        if (result.state) setState(result.state)
        return
      }
      const saved = await savePushTokenAction(result.token)
      if (saved.error) {
        forgetToken()
        setError(saved.error)
        return
      }
      setToken(result.token)
      setState('on')
      toast(saved.message ?? 'Notifications are on.')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error && /permission|denied|blocked/i.test(e.message) ? 'The browser blocked notifications for this site.' : 'Could not turn notifications on. Reload the page and try again.')
    } finally {
      setBusy(null)
    }
  }

  async function turnOff() {
    if (!config) return
    setBusy('off')
    setError(null)
    try {
      const current = token ?? storedToken()
      await disablePush(config)
      if (current) await removePushTokenAction(current)
      setToken(null)
      setState(Notification.permission === 'denied' ? 'blocked' : 'off')
      toast('Notifications are off for this device.')
      router.refresh()
    } finally {
      setBusy(null)
    }
  }

  async function sendTest() {
    setBusy('test')
    setError(null)
    try {
      const result = await sendTestPushAction()
      if (result.error) setError(result.error)
      else toast(result.message ?? 'Test sent.')
      router.refresh()
    } finally {
      setBusy(null)
    }
  }

  function remove(device: DeviceRow) {
    startRemove(async () => {
      const result = await removePushDeviceAction(device.id)
      if (token && token.endsWith(device.tail)) {
        forgetToken()
        setToken(null)
        setState('off')
      }
      toast(result.error ?? result.message ?? 'Device removed.', result.error ? 'error' : 'ok')
      router.refresh()
    })
  }

  const flag = flags[state]
  const thisDevice = (d: DeviceRow) => Boolean(token && token.endsWith(d.tail))

  return (
    <>
      <section className="d3-section" aria-labelledby="push-title">
        <SectionHead id="push-title" title="Notifications on this device" meta={<Flag tone={flag.tone}>{flag.label}</Flag>} />
        <p className="meta">A notification arrives when a website change is waiting for approval, a website enquiry comes in, or an agent asks for approval. It opens the right page when you click it.</p>

        <div className="push-status" aria-live="polite">
          {state === 'not-set-up' ? (
            <p className="notice">Notifications are not set up yet. An admin adds the Firebase keys to the panel&apos;s environment (listed in the README), then each person turns them on here.</p>
          ) : state === 'unsupported' ? (
            <p className="notice">This browser cannot receive notifications from the panel. On iPhone and iPad, add the panel to the Home Screen first, then open it from there.</p>
          ) : state === 'blocked' ? (
            <p className="notice">This browser blocks notifications from the panel. Allow them in the site settings (the icon next to the address), then reload this page.</p>
          ) : state === 'checking' ? (
            <p className="meta">Checking this browser.</p>
          ) : null}

          {state === 'off' || state === 'on' ? (
            <div className="push-actions">
              {state === 'off' ? (
                <Button variant="primary" icon={<Bell className="icon-sm" aria-hidden="true" />} onClick={turnOn} disabled={busy !== null}>
                  {busy === 'on' ? 'Turning on' : 'Turn on'}
                </Button>
              ) : (
                <>
                  <Button icon={<Send className="icon-sm" aria-hidden="true" />} onClick={sendTest} disabled={busy !== null}>
                    {busy === 'test' ? 'Sending' : 'Send a test notification'}
                  </Button>
                  <Button variant="ghost" icon={<BellOff className="icon-sm" aria-hidden="true" />} onClick={turnOff} disabled={busy !== null}>
                    {busy === 'off' ? 'Turning off' : 'Turn off'}
                  </Button>
                </>
              )}
            </div>
          ) : null}
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </section>

      <section className="d3-section" aria-labelledby="devices-title">
        <SectionHead id="devices-title" title="Your devices" meta={devices.length || undefined} />
        {devices.length ? (
          <div className="table-wrap">
            <table className="push-devices">
              <thead>
                <tr>
                  <th scope="col">Device</th>
                  <th scope="col" className="hide-narrow">
                    Turned on
                  </th>
                  <th scope="col">Last delivered</th>
                  <th scope="col">
                    <span className="visually-hidden">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {devices.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <span className="push-device">
                        {d.label || 'Unknown browser'}
                        {thisDevice(d) ? <Flag tone="blue">This device</Flag> : null}
                      </span>
                    </td>
                    <td className="hide-narrow nowrap num">{d.added}</td>
                    <td className="nowrap num">{d.lastSeen}</td>
                    <td className="num">
                      <Button variant="ghost" tiny onClick={() => remove(d)} disabled={removing} aria-label={`Remove ${d.label || 'this device'}, added ${d.added}`}>
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon={MonitorSmartphone} title="No devices yet" compact>
            Each browser where you turn notifications on appears here, so you can remove one you no longer use.
          </EmptyState>
        )}
      </section>
    </>
  )
}
