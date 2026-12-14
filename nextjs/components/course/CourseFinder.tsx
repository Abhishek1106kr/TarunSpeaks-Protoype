'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, RotateCcw } from 'lucide-react'
import { track } from '../../lib/analytics'
import { useMotionAllowed } from '../../lib/useMotionAllowed'

export type FinderCourse = { key: string; name: string; href: string; price: string; why: string }
type Props = { courses: { pbc: FinderCourse; mentorship: FinderCourse; rmdm: FinderCourse } }

type Goal = 'brand' | 'career'

// Two questions to a recommendation. The answer is the course whose published format fits the choice; it never
// hides the others, and "Compare all three" is always one link away.
export function CourseFinder({ courses }: Props) {
  const [goal, setGoal] = useState<Goal | null>(null)
  const [guidance, setGuidance] = useState<boolean | null>(null)
  const motionAllowed = useMotionAllowed()
  const result = goal === 'career' ? courses.rmdm : goal === 'brand' && guidance !== null ? (guidance ? courses.mentorship : courses.pbc) : null

  const pick = (g: Goal) => {
    setGoal(g)
    setGuidance(null)
    if (g === 'career') track('plan_compared', { source: 'finder', result: courses.rmdm.key })
  }
  const pickGuidance = (v: boolean) => {
    setGuidance(v)
    track('plan_compared', { source: 'finder', result: v ? courses.mentorship.key : courses.pbc.key })
  }
  const reset = () => {
    setGoal(null)
    setGuidance(null)
  }

  const option = (on: boolean) =>
    `inline-flex min-h-12 items-center rounded-[0.4rem] border-2 px-4 py-2.5 text-left text-[1rem] font-semibold transition-[border-color,background-color,transform] duration-200 active:scale-[0.98] ${on ? 'border-brand bg-brand/10 text-ink' : 'border-ink/15 hover:border-ink/40'}`
  const fade = motionAllowed ? { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -4 }, transition: { duration: 0.25 } } : {}

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="grid gap-6 lg:col-span-7">
        <fieldset>
          <legend className="font-primary text-[1.2rem] font-semibold">1. What do you want from January?</legend>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" aria-pressed={goal === 'brand'} onClick={() => pick('brand')} className={option(goal === 'brand')}>To be known for my work</button>
            <button type="button" aria-pressed={goal === 'career'} onClick={() => pick('career')} className={option(goal === 'career')}>A career or business in digital marketing</button>
          </div>
        </fieldset>
        <AnimatePresence initial={false}>
          {goal === 'brand' ? (
            <motion.fieldset key="q2" {...fade}>
              <legend className="font-primary text-[1.2rem] font-semibold">2. Do you want private 1:1 time with Tarun?</legend>
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" aria-pressed={guidance === false} onClick={() => pickGuidance(false)} className={option(guidance === false)}>No, the live cohort is enough</button>
                <button type="button" aria-pressed={guidance === true} onClick={() => pickGuidance(true)} className={option(guidance === true)}>Yes, I want personal feedback</button>
              </div>
            </motion.fieldset>
          ) : null}
        </AnimatePresence>
      </div>
      <div aria-live="polite" className="lg:col-span-5">
        <AnimatePresence mode="wait" initial={false}>
          {result ? (
            <motion.div key={result.key} {...fade} className="rounded-[0.4rem] border-2 border-brand bg-white p-6">
              <p className="t-meta">Your best fit</p>
              <p className="mt-1 font-primary text-[1.4rem] font-semibold leading-snug">{result.name}</p>
              <p className="mt-2 text-ink-2">{result.why}</p>
              <p className="nums mt-3 font-semibold">{result.price}</p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
                <Link href={result.href} onClick={() => track('primary_cta_clicked', { cta: `finder-${result.key}` })} className="inline-flex min-h-12 items-center gap-2 rounded-[0.3rem] bg-brand px-5 font-semibold text-white transition-colors hover:bg-brand-bright">
                  See the course<ArrowRight aria-hidden="true" className="size-4" />
                </Link>
                <button type="button" onClick={reset} className="inline-flex min-h-11 items-center gap-1.5 text-[0.92rem] font-semibold text-ink-2 hover:text-ink"><RotateCcw aria-hidden="true" className="size-4" />Start again</button>
              </div>
            </motion.div>
          ) : (
            <motion.p key="empty" {...fade} className="rounded-[0.4rem] border border-dashed border-ink/25 p-6 text-ink-2">
              Answer {goal === 'brand' ? 'one more question' : 'two quick questions'} and we will point you to the course that fits. Or compare all three in the table below.
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
