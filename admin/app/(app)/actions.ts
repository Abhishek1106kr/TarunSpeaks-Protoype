'use server'

// Every mutation in the panel. Each one checks the session (and role where needed) and validates with zod.
// Server Actions are POST-only and Next.js rejects cross-origin calls, which with the SameSite=Lax session
// cookie covers CSRF.
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { and, eq, ne } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, schema } from '@/db'
import type { ActionState } from '@/components/ActionForm'
import { createAgent, revokeAgent } from '@/lib/agents'
import { ask } from '@/lib/ask'
import { requireAdmin, requireUser } from '@/lib/auth'
import { addNote, createManualLead, createTask, setTaskDone, updateContact, updateLeadStage } from '@/lib/crm'
import { MIN_PASSWORD_LENGTH, hashPassword } from '@/lib/crypto'
import { runIngest, type SearchHit } from '@/lib/knowledge'
import { stageLabel, stageValues } from '@/lib/labels'
import { scopeValues } from '@/lib/scopes'
import { builtinByKey, isBuiltinKey } from '@/lib/builtin/defaults'
import { AgentUnavailableError, ensureBuiltinAgents, factCheckText, runBuiltin } from '@/lib/builtin/runner'
import { decideApproval } from '@/lib/tools'

const text = (max: number) => z.string().trim().max(max)
const optionalText = (max: number) => z.string().trim().max(max).optional().default('')
const fail = (error: unknown): ActionState => ({ error: error instanceof z.ZodError ? (error.issues[0]?.message ?? 'Check the form.') : 'Something went wrong. Try again.' })
const fields = (formData: FormData) => Object.fromEntries([...formData.entries()].filter(([key]) => !key.startsWith('$ACTION')))

export async function addNoteAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser()
  const parsed = z.object({ leadId: z.uuid(), body: text(5000).min(1, 'Write a note first.') }).safeParse(fields(formData))
  if (!parsed.success) return fail(parsed.error)
  const id = await addNote(parsed.data.leadId, parsed.data.body, { userId: user.id })
  if (!id) return { error: 'That lead no longer exists.' }
  revalidatePath(`/leads/${parsed.data.leadId}`)
  return { ok: true, message: 'Note added.', at: Date.now() }
}

export async function updateStageAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser()
  const parsed = z.object({ leadId: z.uuid(), stage: z.enum(stageValues) }).safeParse(fields(formData))
  if (!parsed.success) return fail(parsed.error)
  const result = await updateLeadStage(parsed.data.leadId, parsed.data.stage, { userId: user.id })
  if (!result) return { error: 'That lead no longer exists.' }
  revalidatePath(`/leads/${parsed.data.leadId}`)
  revalidatePath('/leads')
  return { ok: true, message: result.changed ? `Stage set to ${stageLabel(parsed.data.stage)}` : 'Already at that stage', at: Date.now() }
}

const taskSchema = z.object({
  title: text(300).min(1, 'Give the task a title.'),
  leadId: z.union([z.uuid(), z.literal('')]).optional(),
  dueDate: z.union([z.iso.date(), z.literal('')]).optional(),
  assigneeId: z.union([z.uuid(), z.literal('')]).optional(),
})

export async function createTaskAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser()
  const parsed = taskSchema.safeParse(fields(formData))
  if (!parsed.success) return fail(parsed.error)
  const task = await createTask({ title: parsed.data.title, leadId: parsed.data.leadId || null, dueDate: parsed.data.dueDate || null, assigneeId: parsed.data.assigneeId || null }, { userId: user.id })
  if (!task) return { error: 'That lead no longer exists.' }
  revalidatePath('/tasks')
  if (parsed.data.leadId) revalidatePath(`/leads/${parsed.data.leadId}`)
  return { ok: true, message: 'Task added.', at: Date.now() }
}

// Called directly from the task checkbox (optimistic UI).
export async function setTaskDoneAction(taskId: string, done: boolean): Promise<ActionState> {
  await requireUser()
  if (!z.uuid().safeParse(taskId).success || typeof done !== 'boolean') return { error: 'That task could not be updated.' }
  await setTaskDone(taskId, done)
  revalidatePath('/', 'layout')
  return { ok: true }
}

// Called from the board (drag and drop, or the Move to menu).
export async function moveLeadAction(leadId: string, stage: string): Promise<ActionState> {
  const user = await requireUser()
  const parsed = z.object({ leadId: z.uuid(), stage: z.enum(stageValues) }).safeParse({ leadId, stage })
  if (!parsed.success) return { error: 'That move is not valid.' }
  const result = await updateLeadStage(parsed.data.leadId, parsed.data.stage, { userId: user.id })
  if (!result) return { error: 'That lead no longer exists.' }
  revalidatePath('/leads')
  revalidatePath('/')
  return { ok: true, message: `Moved to ${stageLabel(parsed.data.stage)}` }
}

export async function createLeadAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser()
  const parsed = z
    .object({
      title: text(300).min(1, 'Give the lead a title.'),
      name: text(150).min(1, 'Enter the contact name.'),
      email: z.string().trim().toLowerCase().max(200).pipe(z.email('Enter a valid email address.')),
      organisation: optionalText(200),
      interest: optionalText(120),
      note: optionalText(5000),
    })
    .safeParse(fields(formData))
  if (!parsed.success) return fail(parsed.error)
  const id = await createManualLead(parsed.data, { userId: user.id })
  redirect(`/leads/${id}`)
}

export async function updateContactAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser()
  const parsed = z.object({ contactId: z.uuid(), name: text(150), phone: optionalText(40), jobTitle: optionalText(150) }).safeParse(fields(formData))
  if (!parsed.success) return fail(parsed.error)
  await updateContact(parsed.data.contactId, { name: parsed.data.name, phone: parsed.data.phone || null, jobTitle: parsed.data.jobTitle || null })
  revalidatePath(`/contacts/${parsed.data.contactId}`)
  return { ok: true, message: 'Contact saved.', at: Date.now() }
}

export type CreateAgentState = ActionState & { token?: string; agentName?: string }

export async function createAgentAction(_state: CreateAgentState, formData: FormData): Promise<CreateAgentState> {
  const user = await requireAdmin()
  const parsed = z
    .object({ name: text(80).min(1, 'Name the connection, e.g. "Claude Code, Tarun laptop".'), scopes: z.array(z.enum(scopeValues)).min(1, 'Choose at least one scope.') })
    .safeParse({ name: formData.get('name'), scopes: formData.getAll('scopes') })
  if (!parsed.success) return fail(parsed.error)
  const { token } = await createAgent(parsed.data.name, parsed.data.scopes, user.id, formData.get('requireApproval') === 'on')
  revalidatePath('/agents')
  return { ok: true, token, agentName: parsed.data.name, message: 'Connection created.', at: Date.now() }
}

export async function revokeAgentAction(formData: FormData) {
  await requireAdmin()
  const parsed = z.object({ agentId: z.uuid() }).safeParse(fields(formData))
  if (!parsed.success) return
  await revokeAgent(parsed.data.agentId)
  revalidatePath('/agents')
}

export async function reindexAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin()
  try {
    const summary = await runIngest({ trigger: 'panel', force: formData.get('force') === 'on' })
    revalidatePath('/knowledge')
    return { ok: true, message: `Indexed ${summary.documents} documents: ${summary.embedded} embedded, ${summary.skipped} unchanged, ${summary.removed} removed. ${summary.chunks} chunks.`, at: Date.now() }
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Re-index failed.' }
  }
}

export type AskState = ActionState & { question?: string; answer?: string; sources?: Pick<SearchHit, 'title' | 'sourcePath' | 'similarity'>[] }

export async function askAction(_state: AskState, formData: FormData): Promise<AskState> {
  await requireUser()
  const parsed = z.object({ question: text(1000).min(3, 'Ask a question first.') }).safeParse({ question: formData.get('question') })
  if (!parsed.success) return fail(parsed.error)
  try {
    const result = await ask(parsed.data.question)
    return { ok: true, question: parsed.data.question, answer: result.answer, sources: result.sources.map(({ title, sourcePath, similarity }) => ({ title, sourcePath, similarity })), at: Date.now() }
  } catch (error) {
    console.error('Ask failed', error instanceof Error ? error.message : error)
    return { error: 'The assistant could not answer just now. Check ANTHROPIC_API_KEY and try again.', question: parsed.data.question }
  }
}

export async function createUserAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin()
  const parsed = z
    .object({
      name: text(100).min(1, 'Enter a name.'),
      email: z.string().trim().toLowerCase().max(200).pipe(z.email('Enter a valid email address.')),
      role: z.enum(['admin', 'staff']),
      password: z.string().min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters for the password.`).max(200),
    })
    .safeParse(fields(formData))
  if (!parsed.success) return fail(parsed.error)
  const db = getDb()
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, parsed.data.email))
  if (existing) return { error: 'Someone already has an account with that email.' }
  await db.insert(schema.users).values({ name: parsed.data.name, email: parsed.data.email, role: parsed.data.role, passwordHash: await hashPassword(parsed.data.password) })
  revalidatePath('/settings')
  return { ok: true, message: `Account created for ${parsed.data.email}. Share the password with them privately.`, at: Date.now() }
}

export async function removeUserAction(formData: FormData) {
  const admin = await requireAdmin()
  const parsed = z.object({ userId: z.uuid() }).safeParse(fields(formData))
  if (!parsed.success || parsed.data.userId === admin.id) return
  await getDb().delete(schema.users).where(and(eq(schema.users.id, parsed.data.userId), ne(schema.users.id, admin.id)))
  revalidatePath('/settings')
}

// Built-in agents: switches, prompt, Run now.
export async function setBuiltinFlagAction(formData: FormData) {
  await requireAdmin()
  const key = String(formData.get('key') ?? '')
  const field = String(formData.get('field') ?? '')
  const value = formData.get('value') === 'true'
  if (!isBuiltinKey(key) || !['enabled', 'needsApproval'].includes(field)) return
  await ensureBuiltinAgents()
  await getDb().update(schema.builtinAgents).set({ [field]: value, updatedAt: new Date() }).where(eq(schema.builtinAgents.key, key))
  revalidatePath('/agents', 'layout')
}

export async function saveBuiltinPromptAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin()
  const key = String(formData.get('key') ?? '')
  if (!isBuiltinKey(key)) return { error: 'Unknown agent.' }
  const reset = formData.get('reset') === 'true'
  const parsed = z.object({ prompt: text(8000).min(40, 'The prompt is too short to guide the agent.'), staleDays: z.coerce.number().int().min(1).max(60).optional() }).safeParse({ prompt: reset ? builtinByKey[key].prompt : formData.get('prompt'), staleDays: formData.get('staleDays') ?? undefined })
  if (!parsed.success) return fail(parsed.error)
  await ensureBuiltinAgents()
  const settings = { ...(builtinByKey[key].settings ?? {}), ...(parsed.data.staleDays ? { staleDays: parsed.data.staleDays } : {}) }
  await getDb().update(schema.builtinAgents).set({ systemPrompt: parsed.data.prompt, settings, updatedAt: new Date() }).where(eq(schema.builtinAgents.key, key))
  revalidatePath(`/agents/${key}`)
  return { ok: true, message: reset ? 'Default prompt restored' : 'Prompt saved', at: Date.now() }
}

export type RunState = ActionState & { runId?: string }

export async function runBuiltinAction(_state: RunState, formData: FormData): Promise<RunState> {
  await requireUser()
  const key = String(formData.get('key') ?? '')
  if (!isBuiltinKey(key)) return { error: 'Unknown agent.' }
  const leadId = String(formData.get('leadId') ?? '') || null
  if (leadId && !z.uuid().safeParse(leadId).success) return { error: 'Choose a lead from the list.' }
  try {
    const run = await runBuiltin(key, { trigger: 'manual', leadId, input: String(formData.get('input') ?? '').slice(0, 8000) })
    revalidatePath('/', 'layout')
    return { ok: true, runId: run.id, message: `${builtinByKey[key].name} finished`, at: Date.now() }
  } catch (error) {
    if (error instanceof AgentUnavailableError) return { error: error.message }
    return { error: error instanceof Error ? `Run failed: ${error.message}` : 'Run failed.' }
  }
}

// The figure and dash check works without the API; with a key it adds the model review.
export type FactState = ActionState & { result?: Awaited<ReturnType<typeof factCheckText>> }
export async function factCheckAction(_state: FactState, formData: FormData): Promise<FactState> {
  await requireUser()
  const parsed = z.object({ input: text(8000).min(10, 'Paste the draft to check.') }).safeParse({ input: formData.get('input') })
  if (!parsed.success) return fail(parsed.error)
  return { ok: true, result: await factCheckText(parsed.data.input), at: Date.now() }
}

export async function decideApprovalAction(formData: FormData) {
  const user = await requireAdmin()
  const id = String(formData.get('approvalId') ?? '')
  const decision = formData.get('decision') === 'approve' ? 'approve' : 'reject'
  if (!z.uuid().safeParse(id).success) return
  await decideApproval(id, decision, user)
  revalidatePath('/', 'layout')
}
