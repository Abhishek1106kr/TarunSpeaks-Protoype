// Shared shapes for the invite form and its server action.
export type InviteFields = { name: string; email: string; organisation: string; format: string; when: string; message: string }
export type InviteErrors = Partial<Record<keyof InviteFields, string>>

export type InviteState =
  | { status: 'idle' }
  | { status: 'invalid'; errors: InviteErrors; values: InviteFields }
  | { status: 'sent' }
  // Not delivered: no channel is configured yet, or the configured one failed. Never shown as sent.
  | { status: 'not-sent'; reason: 'unconfigured' | 'failed'; values: InviteFields }
