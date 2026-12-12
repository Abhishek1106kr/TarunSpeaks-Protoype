import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { authenticateAgent } from '@/lib/agents'
import { buildMcpServer } from '@/lib/mcp'
import { rateLimit } from '@/lib/ratelimit'
import { bearerToken } from '@/lib/scopes'
import { sha256 } from '@/lib/crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Per token: 120 requests a minute (in-memory, per process; see lib/ratelimit.ts).
const LIMIT = 120

const jsonRpcError = (status: number, message: string, headers: Record<string, string> = {}) =>
  Response.json({ jsonrpc: '2.0', error: { code: -32001, message }, id: null }, { status, headers })

async function handle(request: Request) {
  const token = bearerToken(request.headers.get('authorization'))
  if (!token) return jsonRpcError(401, 'Missing bearer token', { 'WWW-Authenticate': 'Bearer realm="tarunspeaks-admin"' })

  // Rate-limit on a hash of the token, so even invalid tokens cannot hammer the database.
  const limit = rateLimit(`mcp:${sha256(token).slice(0, 32)}`, LIMIT, 60_000)
  if (!limit.ok) return jsonRpcError(429, 'Rate limit exceeded', { 'Retry-After': String(limit.retryAfter) })

  const agent = await authenticateAgent(token)
  if (!agent) return jsonRpcError(401, 'Invalid or revoked token', { 'WWW-Authenticate': 'Bearer realm="tarunspeaks-admin", error="invalid_token"' })

  // Stateless: a fresh server and transport per request, JSON responses instead of SSE streams.
  const server = buildMcpServer(agent)
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await server.connect(transport)
  try {
    return await transport.handleRequest(request)
  } finally {
    // The JSON response is fully built by now; close to release the per-request server.
    void transport.close().catch(() => {})
    void server.close().catch(() => {})
  }
}

export const POST = handle
export const GET = handle
export const DELETE = handle
