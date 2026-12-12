// Copy-ready connection snippets for the Agents and Settings pages.
export const appUrl = () => (process.env.APP_URL || 'http://localhost:3300').replace(/\/+$/, '')

export const mcpUrl = () => `${appUrl()}/api/mcp`

export const TOKEN_PLACEHOLDER = '<token>'
export const CODEX_ENV = 'TARUNSPEAKS_MCP_TOKEN'

export function claudeCodeCommand(token = TOKEN_PLACEHOLDER) {
  return `claude mcp add --transport http tarunspeaks ${mcpUrl()} --header "Authorization: Bearer ${token}"`
}

// Codex reads a streamable HTTP server from ~/.codex/config.toml; the bearer token comes from an environment
// variable named by bearer_token_env_var, so the secret never sits in the config file.
export function codexConfig() {
  return `[mcp_servers.tarunspeaks]\nurl = "${mcpUrl()}"\nbearer_token_env_var = "${CODEX_ENV}"`
}

export function codexCommand() {
  return `codex mcp add tarunspeaks --url ${mcpUrl()} --bearer-token-env-var ${CODEX_ENV}`
}

export function codexEnv(token = TOKEN_PLACEHOLDER) {
  return `export ${CODEX_ENV}="${token}"`
}

export function codexEnvPowerShell(token = TOKEN_PLACEHOLDER) {
  return `$env:${CODEX_ENV} = "${token}"`
}
