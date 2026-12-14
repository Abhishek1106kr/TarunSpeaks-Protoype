import Link from 'next/link'
import { statusBar } from '../../data/site'

// The bar above the navigation ("what is happening right now"), controlled from the admin.
// Server-rendered and hidden by default; statusBarScript (in <head>) shows it before first paint when it is switched
// on, inside its time window and not closed by this visitor, and sets --status-h so the fixed navbar and the page
// move down by its height. No layout shift, and nothing shows if JavaScript is off.

const s = statusBar as typeof statusBar & Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const message = str(s.message)
const mobileMessage = str(s.mobileMessage) || message
const linkLabel = str(s.linkLabel)
const linkUrl = str(s.linkUrl)
const tone = ['blue', 'black', 'amber'].includes(str(s.tone)) ? str(s.tone) : 'blue'
const dismissKey = (str(s.key) || message).slice(0, 120)

export const statusBarActive = Boolean(s.show) && message.length > 0

export const statusBarScript = statusBarActive
  ? `(function(){try{var a=${JSON.stringify(str(s.startsAt))},b=${JSON.stringify(str(s.endsAt))},k=${JSON.stringify(dismissKey)},n=Date.now();if(a&&n<Date.parse(a))return;if(b&&n>=Date.parse(b))return;try{if(localStorage.getItem('ts-status-closed')===k)return}catch(e){}document.documentElement.setAttribute('data-status','')}catch(e){}})()`
  : ''

const tones: Record<string, string> = {
  blue: 'bg-brand text-white',
  black: 'bg-canvas text-fg border-b border-line',
  amber: 'bg-[#ffb020] text-[#080B10]',
}

export function StatusBar() {
  if (!statusBarActive) return null
  const external = /^https?:\/\//.test(linkUrl)
  return (
    <div id="status-bar" role="region" aria-label="Current status" className={`status-bar fixed inset-x-0 top-0 z-[60] ${tones[tone]}`}>
      <div className="mx-auto flex h-[var(--status-bar-h)] max-w-7xl items-center justify-center gap-3 px-12 text-center font-secondary text-[0.82rem] leading-tight sm:text-[0.9rem]">
        {s.live ? <span aria-hidden="true" className="status-dot size-2 shrink-0 rounded-full bg-[#3ddc84]" /> : null}
        {linkUrl ? (
          <a href={linkUrl} {...(external ? { target: '_blank', rel: 'noreferrer' } : {})} data-track="primary_cta_clicked" data-track-location="status_bar" className="min-w-0 truncate font-semibold sm:hidden">
            {mobileMessage} →
          </a>
        ) : (
          <p className="min-w-0 truncate font-medium sm:hidden">{mobileMessage}</p>
        )}
        <p className="hidden min-w-0 truncate sm:block">
          <span className="font-medium">{message}</span>
          {linkLabel && linkUrl ? (
            <>
              {' '}
              {external ? (
                <a href={linkUrl} target="_blank" rel="noreferrer" data-track="primary_cta_clicked" data-track-location="status_bar" className="whitespace-nowrap font-semibold underline underline-offset-2">
                  {linkLabel} →
                </a>
              ) : (
                <Link href={linkUrl} data-track="primary_cta_clicked" data-track-location="status_bar" className="whitespace-nowrap font-semibold underline underline-offset-2">
                  {linkLabel} →
                </Link>
              )}
            </>
          ) : null}
        </p>
        {s.dismissible !== false ? (
          <button
            type="button"
            aria-label="Close this message"
            data-status-close={dismissKey}
            className="absolute right-2 grid size-9 place-items-center rounded-full opacity-80 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        ) : null}
      </div>
    </div>
  )
}

// Closing works without hydrating a client component: one delegated listener.
export const statusBarCloseScript = statusBarActive
  ? `document.addEventListener('click',function(e){var t=e.target&&e.target.closest&&e.target.closest('[data-status-close]');if(!t)return;try{localStorage.setItem('ts-status-closed',t.getAttribute('data-status-close'))}catch(x){}document.documentElement.removeAttribute('data-status')});`
  : ''
