'use client'

import Link from 'next/link'
import { useOptimistic, useState, useTransition } from 'react'
import { ChevronDown } from 'lucide-react'
import { moveLeadAction } from '@/app/(app)/actions'
import { Avatar } from '@/components/ui'
import { stages } from '@/lib/labels'
import s from '@/app/(app)/leads/pipeline.module.css'
import { toast } from './Toaster'

export type BoardLead = { id: string; title: string; stage: string; type: string; contact: string; organisation: string | null; received: string; receivedFull: string }

const emptyCopy: Record<string, string> = {
  new: 'No new leads. Website enquiries land here.',
  contacted: 'Drag a lead here once you have replied',
  proposal: 'Nothing out for review',
  won: 'No wins yet',
  lost: 'None lost',
}

// Lanes by stage. Drag a card to another lane, or use its "Move to" menu from the keyboard.
export function LeadBoard({ leads }: { leads: BoardLead[] }) {
  const [optimistic, move] = useOptimistic(leads, (current, change: { id: string; stage: string }) => current.map((lead) => (lead.id === change.id ? { ...lead, stage: change.stage } : lead)))
  const [, start] = useTransition()
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)

  function moveTo(id: string, stage: string) {
    const lead = optimistic.find((l) => l.id === id)
    if (!lead || lead.stage === stage) return
    start(async () => {
      move({ id, stage })
      const result = await moveLeadAction(id, stage)
      toast(result.error ?? result.message ?? 'Moved', result.error ? 'error' : 'ok')
    })
  }

  return (
    <div className={`${s.scope} ${s.board}`} role="list" aria-label="Leads by stage">
      {stages.map((stage) => {
        const cards = optimistic.filter((lead) => lead.stage === stage.value)
        return (
          <section
            key={stage.value}
            role="listitem"
            className={s.lane}
            data-dragging={dragging !== null}
            data-over={over === stage.value}
            aria-labelledby={`lane-${stage.value}`}
            onDragOver={(e) => {
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
              if (over !== stage.value) setOver(stage.value)
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver((v) => (v === stage.value ? null : v))
            }}
            onDrop={(e) => {
              e.preventDefault()
              setOver(null)
              setDragging(null)
              const id = e.dataTransfer.getData('text/plain')
              if (id) moveTo(id, stage.value)
            }}
          >
            <h2 className={s.laneHead} id={`lane-${stage.value}`}>
              <span className={s.key} data-stage={stage.value} aria-hidden="true" />
              {stage.label}
              <span>{cards.length}</span>
            </h2>
            {cards.length ? (
              <ul className={s.cards}>
                {cards.map((lead) => (
                  <li
                    key={lead.id}
                    className={s.card}
                    draggable
                    data-dragging={dragging === lead.id}
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', lead.id)
                      e.dataTransfer.effectAllowed = 'move'
                      setDragging(lead.id)
                    }}
                    onDragEnd={() => {
                      setDragging(null)
                      setOver(null)
                    }}
                  >
                    <span>
                      <span className={s.tag} data-quiet={lead.type === 'Sign-up' || lead.type === 'Enquiry'}>
                        {lead.type}
                      </span>
                    </span>
                    <Link className={s.cardTitle} href={`/leads/${lead.id}`} draggable={false}>
                      {lead.title}
                    </Link>
                    <div className={s.cardRow}>
                      <Avatar name={lead.contact} size="sm" />
                      <span className={s.org}>{lead.organisation ?? lead.contact}</span>
                    </div>
                    <div className={s.cardFoot}>
                      <time title={lead.receivedFull} className={s.num}>
                        {lead.received}
                      </time>
                      <details className={s.moveMenu}>
                        <summary aria-label={`Move ${lead.title} to another stage`}>
                          Move to
                          <ChevronDown width={12} height={12} aria-hidden="true" />
                        </summary>
                        <div className={s.menuPop}>
                          {stages
                            .filter((option) => option.value !== lead.stage)
                            .map((option) => (
                              <button
                                key={option.value}
                                type="button"
                                onClick={(e) => {
                                  e.currentTarget.closest('details')?.removeAttribute('open')
                                  moveTo(lead.id, option.value)
                                }}
                              >
                                <span className={s.key} data-stage={option.value} aria-hidden="true" />
                                {option.label}
                              </button>
                            ))}
                        </div>
                      </details>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={s.emptyLane}>{emptyCopy[stage.value]}</p>
            )}
          </section>
        )
      })}
    </div>
  )
}
