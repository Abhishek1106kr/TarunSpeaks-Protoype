'use server'

// Course edits from the admin's Courses section. Anyone signed in can propose; nothing goes live until an
// approver approves it (same approval email and Changes list as every website change).
import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/components/ActionForm'
import { requireUser } from '../auth'
import { getCourse, isCourseId, proposeCourseEdit } from '../courses'

export async function updateCourseAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser()
  const id = String(formData.get('courseId') ?? '')
  if (!isCourseId(id)) return { error: 'Unknown course.' }
  const course = await getCourse(id)
  if (!course) return { error: 'Unknown course.' }
  const edit: Record<string, string> = {}
  for (const f of course.fields) {
    const v = formData.get(`f_${f.name}`)
    if (typeof v === 'string') edit[f.name] = v
  }
  const result = await proposeCourseEdit(id, edit, { userId: user.id }, String(formData.get('note') ?? '').slice(0, 4000) || undefined)
  if (!result.ok) return { error: result.error }
  revalidatePath('/courses')
  revalidatePath(`/courses/${id}`)
  const mail = result.mail === 'sent' ? ' The approver has been emailed.' : result.mail === 'logged' ? ' Email is not set up, so the approval email is in the Outbox.' : ''
  return { ok: true, at: Date.now(), message: `Sent for approval: ${result.diff.length} ${result.diff.length === 1 ? 'change' : 'changes'}. The site updates once it is approved.${mail}` }
}
