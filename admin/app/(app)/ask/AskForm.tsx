'use client'

import Link from 'next/link'
import { useActionState, useEffect, useRef, useState } from 'react'
import { FileText } from 'lucide-react'
import { FormError, SubmitButton } from '@/components/ActionForm'
import { Avatar } from '@/components/ui'
import { askAction, type AskState } from '../actions'

type Turn = { at: number; question: string; answer: string; sources: NonNullable<AskState['sources']> }

// A short conversation for this visit: each question and its answer, with the passages it used as chips.
export function AskForm() {
  const [state, action] = useActionState<AskState, FormData>(askAction, {})
  const [turns, setTurns] = useState<Turn[]>([])
  const [seen, setSeen] = useState<number | undefined>(undefined)
  const formRef = useRef<HTMLFormElement>(null)

  if (state.ok && state.at && state.at !== seen && state.question && state.answer !== undefined) {
    setSeen(state.at)
    setTurns((t) => [...t, { at: state.at!, question: state.question!, answer: state.answer!, sources: state.sources ?? [] }])
  }
  useEffect(() => {
    if (state.ok) formRef.current?.reset()
  }, [state])

  return (
    <div className="ask">
      {turns.length ? (
        <ol className="ask-thread" aria-live="polite">
          {turns.map((t) => (
            <li key={t.at} className="d3-section">
              <div className="ask-turn">
                <Avatar name="You" size="sm" />
                <div className="ask-turn-body">
                  <strong>You</strong>
                  <p className="ask-q">{t.question}</p>
                </div>
              </div>
              <div className="ask-turn">
                <Avatar name="Ask" bot size="sm" />
                <div className="ask-turn-body">
                  <strong>Answer</strong>
                  <p className="ask-a">{t.answer}</p>
                  {t.sources.length ? (
                    <ol className="d3-chips" aria-label="Sources">
                      {t.sources.map((s, i) => (
                        <li key={`${s.sourcePath}-${i}`}>
                          <Link className="d3-chip" href={`/knowledge/source?path=${encodeURIComponent(s.sourcePath)}`} title={s.title}>
                            <FileText className="icon-sm" aria-hidden="true" />[{i + 1}] {s.sourcePath}
                          </Link>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="meta">Ask about programmes, clients, case studies or how we work. Answers quote only what the sources say.</p>
      )}
      <form ref={formRef} action={action} className="ask-form">
        <label className="visually-hidden" htmlFor="ask-q">
          Question
        </label>
        <textarea id="ask-q" className="textarea" name="question" required maxLength={1000} placeholder="Which programmes suit a sales team new to AI?" />
        <div className="form-actions">
          <FormError message={state.error} />
          <SubmitButton pendingLabel="Thinking">Ask</SubmitButton>
        </div>
      </form>
    </div>
  )
}
