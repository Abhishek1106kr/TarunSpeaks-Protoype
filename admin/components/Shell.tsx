'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Activity, BookOpen, Building2, CalendarDays, Check, ChartColumn, Ellipsis, GitCompareArrows, Globe, House, Inbox, ListChecks, LogOut, Mail, Menu, MessageSquareText, PanelsTopLeft, Plus, Search, Settings, Sparkles, UserRound, X, type LucideIcon, TicketPercent, GraduationCap } from 'lucide-react'
import { initials } from '@/lib/format'
import { CommandPalette } from './CommandPalette'
import { Toaster } from './Toaster'

const icons: Record<string, LucideIcon> = {
  home: House,
  overview: House,
  inbox: Inbox,
  approvals: Check,
  leads: ChartColumn,
  contacts: UserRound,
  organisations: Building2,
  tasks: ListChecks,
  calendar: CalendarDays,
  knowledge: BookOpen,
  ask: MessageSquareText,
  agents: Ellipsis,
  usage: Activity,
  settings: Settings,
  website: Globe,
  site: PanelsTopLeft,
  changes: GitCompareArrows,
  outbox: Mail,
  coupons: TicketPercent,
  courses: GraduationCap,
}

// `tile` shows a letter tile instead of an icon (built-in agents). `hot` counts are blue: something is waiting for you.
export type ShellNavItem = { href: string; label: string; icon?: string; tile?: string; count?: number; hot?: boolean }
export type ShellNavGroup = { name: string; items: ShellNavItem[] }

const crumbNames: Record<string, string> = { leads: 'Leads', contacts: 'People', organisations: 'Organisations', tasks: 'Tasks', knowledge: 'Knowledge', source: 'Source', ask: 'Ask', agents: 'Agents', settings: 'Settings', inbox: 'Inbox', approvals: 'Approvals', calendar: 'Calendar', usage: 'Usage', website: 'Website', brand: 'TarunSpeaks', portfolio: 'Tarun Makhija', changes: 'Changes', outbox: 'Outbox', history: 'History', meetings: 'Meetings', coupons: 'Coupons', courses: 'Courses' }
const recordNames: Record<string, string> = { leads: 'Lead', contacts: 'Person', organisations: 'Organisation', inbox: 'Message', agents: 'Agent', brand: 'Document', portfolio: 'Document', meetings: 'Meeting', coupons: 'Code', courses: 'Course' }

function crumbsFor(pathname: string) {
  const parts = pathname.split('/').filter(Boolean)
  const crumbs: { href: string; label: string }[] = [{ href: '/', label: 'Home' }]
  parts.forEach((part, i) => {
    const href = `/${parts.slice(0, i + 1).join('/')}`
    const label = crumbNames[part] ?? recordNames[parts[i - 1]] ?? 'Record'
    crumbs.push({ href, label })
  })
  return crumbs.length > 1 ? crumbs.slice(1) : crumbs
}

function NavLink({ item, current }: { item: ShellNavItem; current: boolean }) {
  const Icon = item.icon ? (icons[item.icon] ?? House) : null
  return (
    <Link className="nav-link" href={item.href} aria-current={current ? 'page' : undefined}>
      {item.tile ? (
        <span className="nav-tile" aria-hidden="true">
          {item.tile}
        </span>
      ) : Icon ? (
        <Icon className="icon" aria-hidden="true" />
      ) : null}
      <span className="nav-label">{item.label}</span>
      {item.count ? (
        <span className={item.hot ? 'nav-count hot' : 'nav-count'} aria-label={item.hot ? `${item.count} waiting` : `${item.count}`}>
          {item.count}
        </span>
      ) : null}
    </Link>
  )
}

export function Shell({ top, groups, user, signOut, children }: { top: ShellNavItem[]; groups: ShellNavGroup[]; user: { name: string; role: string }; signOut: () => Promise<void>; children: React.ReactNode }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const sidebar = useRef<HTMLElement>(null)
  const allItems = [...top, ...groups.flatMap((g) => g.items)]
  // The most specific matching link is current, so /agents/triage marks the agent and not "All agents".
  const currentHref = allItems
    .map((item) => item.href)
    .filter((href) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0]

  const close = useCallback(() => {
    setOpen(false)
    menuButton.current?.focus()
  }, [])

  // Close the drawer on navigation.
  const [lastPath, setLastPath] = useState(pathname)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setOpen(false)
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((value) => !value)
      }
      if (event.key === 'Escape' && open) close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, close])

  useEffect(() => {
    if (open) sidebar.current?.querySelector<HTMLElement>('a, button')?.focus()
  }, [open])

  const crumbs = crumbsFor(pathname)

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar" id="sidebar" ref={sidebar} data-open={open} aria-label="Main navigation">
        <Link className="ws-row" href="/" aria-label="TarunSpeaks admin, home">
          <Image className="logo" src="/brand/tarunspeaks-logo.webp" alt="TarunSpeaks" width={235} height={37} preload />
        </Link>
        <nav className="nav" aria-label="Sections">
          <ul className="nav-list">
            {top.map((item) => (
              <li key={item.href}>
                <NavLink item={item} current={item.href === currentHref} />
              </li>
            ))}
          </ul>
          {groups.map((group) => (
            <div className="nav-group" key={group.name}>
              <p className="nav-group-name" id={`group-${group.name}`}>
                {group.name}
              </p>
              <ul className="nav-list" aria-labelledby={`group-${group.name}`}>
                {group.items.map((item) => (
                  <li key={item.href}>
                    <NavLink item={item} current={item.href === currentHref} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="user-block">
          <span className="av av-p2" aria-hidden="true">
            {initials(user.name)}
          </span>
          <div className="who">
            <strong>{user.name}</strong>
            <span>{user.role === 'admin' ? 'Admin' : 'Staff'}</span>
          </div>
          <form action={signOut}>
            <button type="submit" className="btn btn-ghost btn-icon" aria-label="Sign out" title="Sign out">
              <LogOut className="icon" aria-hidden="true" />
            </button>
          </form>
        </div>
      </aside>
      <div className="drawer-scrim" data-open={open} onClick={close} aria-hidden="true" />
      <div className="main">
        <header className="topbar">
          <button ref={menuButton} type="button" className="btn btn-ghost btn-icon menu-button" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="sidebar" onClick={() => (open ? close() : setOpen(true))}>
            {open ? <X className="icon" aria-hidden="true" /> : <Menu className="icon" aria-hidden="true" />}
          </button>
          <nav className="crumbs" aria-label="Breadcrumb">
            <ol>
              {crumbs.map((crumb, i) => (
                <li key={crumb.href}>
                  {i === crumbs.length - 1 ? <span aria-current="page">{crumb.label}</span> : <Link href={crumb.href}>{crumb.label}</Link>}
                </li>
              ))}
            </ol>
          </nav>
          <span className="grow" />
          <button type="button" className="search-trigger" onClick={() => setPaletteOpen(true)} aria-label="Search or run a command (Ctrl+K)" aria-haspopup="dialog">
            <Search className="icon" aria-hidden="true" />
            <span className="label">Search or run a command</span>
            <kbd className="kbd">Ctrl K</kbd>
          </button>
          <Link className="btn btn-quiet topbar-ask" href="/ask" aria-label="Ask">
            <Sparkles className="icon" aria-hidden="true" />
            <span className="label">Ask</span>
          </Link>
          <Link className="btn btn-primary topbar-new" href="/leads?new=1" aria-label="New lead">
            <Plus className="icon" aria-hidden="true" />
            <span className="label">New lead</span>
          </Link>
        </header>
        <main className="content" id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} pages={allItems} />
      <Toaster />
    </>
  )
}
