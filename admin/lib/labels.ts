import type { Source, Stage } from '@/db/schema'

export const stages: { value: Stage; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'proposal', label: 'Proposal' },
  { value: 'won', label: 'Won' },
  { value: 'lost', label: 'Lost' },
]

export const sources: { value: Source; label: string }[] = [
  { value: 'company-enquiry', label: 'Company site enquiry' },
  { value: 'portfolio-invite', label: 'Portfolio speaking invite' },
  { value: 'lead-email', label: 'Email capture' },
  { value: 'manual', label: 'Added by hand' },
  { value: 'course-payment', label: 'Course payment' },
  { value: 'callback-request', label: 'Call-back request' },
]

export const stageValues = stages.map((stage) => stage.value) as [Stage, ...Stage[]]
export const sourceValues = sources.map((source) => source.value) as [Source, ...Source[]]

export const stageLabel = (value: string) => stages.find((stage) => stage.value === value)?.label ?? value
export const sourceLabel = (value: string) => sources.find((source) => source.value === value)?.label ?? value

export const openStages: Stage[] = ['new', 'contacted', 'proposal']
