// Agent connections: scoped bearer tokens (only a SHA-256 is stored) and the audit log of their tool calls.
import { and, desc, eq, isNull } from 'drizzle-orm'
import { getDb, schema } from '@/db'
import { randomToken, sha256 } from './crypto'
import { TOKEN_PREFIX, type Scope, tokenPattern } from './scopes'

const { agents, agentAudit } = schema

export type AuthedAgent = { id: string; name: string; scopes: string[]; requireApproval: boolean }

export async function createAgent(name: string, scopes: Scope[], createdBy: string | null, requireApproval = false) {
  const token = `${TOKEN_PREFIX}${randomToken(32)}`
  const [agent] = await getDb()
    .insert(agents)
    
    .values({ name, scopes, createdBy, requireApproval, tokenHash: sha256(token), tokenPrefix: token.slice(0, TOKEN_PREFIX.length + 6) })
    .returning({ id: agents.id })
  return { id: agent.id, token }
}

export async function revokeAgent(id: string) {
  await getDb().update(agents).set({ revokedAt: new Date() }).where(and(eq(agents.id, id), isNull(agents.revokedAt)))
}

export async function authenticateAgent(token: string | null): Promise<AuthedAgent | null> {
  if (!token || !tokenPattern.test(token)) return null
  const [agent] = await getDb()
    .select({ id: agents.id, name: agents.name, scopes: agents.scopes, requireApproval: agents.requireApproval })
    .from(agents)
    .where(and(eq(agents.tokenHash, sha256(token)), isNull(agents.revokedAt)))
  if (!agent) return null
  await getDb().update(agents).set({ lastUsedAt: new Date() }).where(eq(agents.id, agent.id))
  return agent
}

export async function listAgents() {
  return getDb().select({ id: agents.id, name: agents.name, scopes: agents.scopes, requireApproval: agents.requireApproval, tokenPrefix: agents.tokenPrefix, createdAt: agents.createdAt, lastUsedAt: agents.lastUsedAt, revokedAt: agents.revokedAt }).from(agents).orderBy(desc(agents.createdAt))
}

export async function listAudit(limit = 50) {
  return getDb().select().from(agentAudit).orderBy(desc(agentAudit.createdAt)).limit(limit)
}
