'use client'

import Image from 'next/image'
import { useState, useSyncExternalStore } from 'react'
import { type Client, clients, type SectorId, sectors } from '../data/clients'
import { contact } from '../data/content'

// Port of the company site's client section (nextjs/components/blocks/ClientEcosystem.tsx).
type Filter = SectorId | 'all'

const MOBILE_INITIAL = 12
const curated = clients.filter((client) => client.curated)
const midpoint = Math.ceil(curated.length / 2)
const rows = [curated.slice(0, midpoint), curated.slice(midpoint)]
const motionQuery = '(prefers-reduced-motion: no-preference)'

function subscribe(onStoreChange: () => void) {
  const media = window.matchMedia(motionQuery)
  media.addEventListener('change', onStoreChange)
  return () => media.removeEventListener('change', onStoreChange)
}

// Gives every logo roughly the same visual area, so crests and long wordmarks read at similar weight.
function logoSize(client: Client) {
  const { width, height } = client.colorLogo ?? client.logo!
  const aspect = width / height
  const prominent = Boolean(client.caseStudy)
  const maxWidth = prominent ? 150 : 132
  const h = Math.min(prominent ? 64 : 56, Math.max(20, Math.sqrt((prominent ? 6200 : 4600) / aspect)))
  return { width: Math.round(Math.min(h * aspect, maxWidth)), height: Math.round(Math.min(h, maxWidth / aspect)) }
}

function Tile({ client, duplicate = false, eager = false }: { client: Client; duplicate?: boolean; eager?: boolean }) {
  const logo = client.colorLogo ?? client.logo
  const size = logo ? logoSize(client) : null
  const body = (
    <>
      <span className="logo-tile">
        {logo && size
          ? <Image src={logo.src} alt={client.name} width={size.width} height={size.height} loading={eager ? 'eager' : 'lazy'} unoptimized className={client.colorLogo ? undefined : 'logo-mono'} style={{ width: size.width, height: size.height }} />
          : <span className="logo-text">{client.name}</span>}
      </span>
      <span className="logo-name" aria-hidden="true">{client.name}{client.caseStudy ? ': case study' : ''}</span>
    </>
  )

  return client.caseStudy
    ? <a className="logo-item" href={`${contact.companySite}/case-studies/${client.caseStudy}`} aria-label={`${client.name}: read the case study on TarunSpeaks`} tabIndex={duplicate ? -1 : undefined}>{body}</a>
    : <div className="logo-item">{body}</div>
}

export function Clients() {
  const [filter, setFilter] = useState<Filter>('all')
  const [expanded, setExpanded] = useState(false)
  const [paused, setPaused] = useState(false)
  // False on the server, so the page starts as a still grid and works without JavaScript.
  const motionAllowed = useSyncExternalStore(subscribe, () => window.matchMedia(motionQuery).matches, () => false)

  const pool = filter === 'all' ? clients : clients.filter((client) => client.sector === filter)
  const visible = filter === 'all' && !expanded ? curated : pool
  const trim = !expanded && visible.length > MOBILE_INITIAL
  const scrolling = filter === 'all' && !expanded && motionAllowed
  const options: { id: Filter; label: string }[] = [{ id: 'all', label: 'All industries' }, ...sectors]

  return (
    <>
      <div className="wrap">
        <div className="filters" role="group" aria-label="Filter organisations by industry">
          {options.map((option) => (
            <button key={option.id} type="button" aria-pressed={filter === option.id} onClick={() => { setFilter(option.id); setExpanded(false) }}>
              {option.label}
              <span>{option.id === 'all' ? clients.length : clients.filter((client) => client.sector === option.id).length}</span>
            </button>
          ))}
        </div>
      </div>

      {scrolling ? (
        <div className="marquee" data-paused={paused || undefined}>
          {rows.map((row, rowIndex) => (
            <div className="marquee-row" key={rowIndex}>
              <div className="marquee-track">
                <ul className="marquee-set">
                  {row.map((client) => <li key={client.name}><Tile client={client} eager /></li>)}
                </ul>
                <ul className="marquee-set" aria-hidden="true">
                  {row.map((client) => <li key={client.name}><Tile client={client} duplicate eager /></li>)}
                </ul>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <ul className={`logo-grid wrap${trim ? ' logo-grid-trim' : ''}`}>
          {visible.map((client) => <li key={client.name}><Tile client={client} /></li>)}
        </ul>
      )}

      <div className="wrap clients-foot">
        {scrolling && <button type="button" className="text-button" onClick={() => setPaused((value) => !value)}>{paused ? 'Resume scrolling' : 'Pause scrolling'}</button>}
        {filter === 'all' && <button type="button" className="text-button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? 'Show a selection' : `View all ${clients.length} organisations`}</button>}
        {filter !== 'all' && trim && <button type="button" className="text-button only-phone" onClick={() => setExpanded(true)}>View all {visible.length} in this industry</button>}
        <p>Named organisations are a selection; the overall figure is 300+ brands across 15+ industries.</p>
      </div>
    </>
  )
}
