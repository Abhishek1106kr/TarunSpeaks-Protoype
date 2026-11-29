'use client'

import Link from 'next/link'
import { useRef } from 'react'
import { contact } from '../data/content'
import { invite, pages, type PagePath } from '../data/nav'
import { useCurrentSection } from './useCurrentSection'

export function SiteHeader({ path }: { path: PagePath }) {
  const here = pages.find((page) => page.path === path)!
  const other = pages.find((page) => page.path !== path)!
  const current = useCurrentSection(here.sections.map((section) => section.id), invite.id)
  const menu = useRef<HTMLDialogElement>(null)
  const close = () => menu.current?.close()
  // The invitation form lives on the portfolio.
  const inviteHref = path === '/' ? `#${invite.id}` : `/#${invite.id}`

  return (
    <>
      <header className="bar">
        <Link className="wordmark" href="/">Tarun Makhija</Link>

        <nav className="bar-nav" aria-label="Main">
          <ul>
            {here.sections.map((section) => (
              <li key={section.id}><a href={`#${section.id}`} aria-current={current === section.id ? 'location' : undefined}>{section.label}</a></li>
            ))}
            {/* The other page is set apart from the sections of this one. */}
            <li className="bar-page"><Link href={other.path}>{other.label} <span aria-hidden="true">→</span></Link></li>
          </ul>
        </nav>

        <div className="bar-actions">
          <a className="bar-company" href={contact.companySite}>tarunspeaks.in <span aria-hidden="true">↗</span></a>
          <a className="button button-brand button-small" href={inviteHref}>{invite.label}</a>
          <button type="button" className="menu-button" aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>Menu</button>
        </div>
        <span className="bar-progress" aria-hidden="true" />
      </header>

      <dialog ref={menu} className="menu" aria-label="Menu">
        <div className="menu-head">
          <span className="wordmark">Tarun Makhija</span>
          <button type="button" className="menu-button" onClick={close}>Close</button>
        </div>
        <a className="menu-company" href={contact.companySite}>
          <span>I lead TarunSpeaks</span>
          <strong>tarunspeaks.in <span aria-hidden="true">↗</span></strong>
        </a>
        <nav aria-label="Menu">
          {pages.map((page) => (
            <div className="menu-group" key={page.path}>
              <Link className="menu-page" href={page.path} onClick={close} aria-current={page.path === path ? 'page' : undefined}>{page.label}</Link>
              <ul>
                {page.sections.map((section) => (
                  <li key={section.id}>
                    {page.path === path
                      ? <a href={`#${section.id}`} onClick={close} aria-current={current === section.id ? 'location' : undefined}>{section.label}</a>
                      : <Link href={`${page.path}#${section.id}`} onClick={close}>{section.label}</Link>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="menu-foot">
          <a className="button button-brand" href={inviteHref} onClick={close}>Invite me to speak</a>
          <a href={`mailto:${contact.email}`}>{contact.email}</a>
          <a href={contact.phone.href}>{contact.phone.label}</a>
        </div>
      </dialog>

      {/* Without JavaScript the menu cannot open, so the links are listed instead. */}
      <noscript>
        <nav className="noscript-nav" aria-label="Pages and sections">
          {here.sections.map((section) => <a key={section.id} href={`#${section.id}`}>{section.label}</a>)}
          <a href={other.path}>{other.label}</a>
        </nav>
      </noscript>
    </>
  )
}
