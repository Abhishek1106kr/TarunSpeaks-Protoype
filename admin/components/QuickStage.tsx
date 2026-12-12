'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRightLeft, ThumbsDown, Trophy } from 'lucide-react'
import { moveLeadAction } from '@/app/(app)/actions'
import { Button } from '@/components/ui'
import { stages } from '@/lib/labels'
import s from '@/app/(app)/leads/pipeline.module.css'
import { toast } from './Toaster'

// Move stage, Mark won and Mark lost from the lead header.
export function QuickStage({ leadId, stage }: { leadId: string; stage: string }) {
  const [pending, start] = useTransition()
  const router = useRouter()
  const set = (next: string) =>
    start(async () => {
      const result = await moveLeadAction(leadId, next)
      toast(result.error ?? (next === 'won' ? 'Marked won' : next === 'lost' ? 'Marked lost' : (result.message ?? 'Moved')), result.error ? 'error' : 'ok')
      router.refresh()
    })
  return (
    <>
      <details className={s.headMenu}>
        <summary className="btn btn-quiet" aria-disabled={pending}>
          <ArrowRightLeft className="icon-sm" aria-hidden="true" />
          Move stage
        </summary>
        <div className={s.menuPop}>
          {stages
            .filter((option) => option.value !== stage)
            .map((option) => (
              <button
                key={option.value}
                type="button"
                disabled={pending}
                onClick={(e) => {
                  e.currentTarget.closest('details')?.removeAttribute('open')
                  set(option.value)
                }}
              >
                <span className={s.key} data-stage={option.value} aria-hidden="true" />
                {option.label}
              </button>
            ))}
        </div>
      </details>
      {stage !== 'won' ? (
        <Button disabled={pending} onClick={() => set('won')} icon={<Trophy className="icon-sm" aria-hidden="true" />}>
          Mark won
        </Button>
      ) : null}
      {stage !== 'lost' ? (
        <Button disabled={pending} onClick={() => set('lost')} icon={<ThumbsDown className="icon-sm" aria-hidden="true" />}>
          Mark lost
        </Button>
      ) : null}
    </>
  )
}
