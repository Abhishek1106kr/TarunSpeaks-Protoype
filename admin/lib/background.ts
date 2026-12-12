import { after } from 'next/server'

// Fire-and-forget work that must not slow or fail the request: inside a request it runs after the response is sent
// (next/server `after`); outside one (scheduled agents, scripts, tests) as a detached promise. Never throws.
export function runAfterResponse(label: string, task: () => Promise<unknown>) {
  const run = () => task().catch((error) => console.error(`${label}:`, error instanceof Error ? error.message : error))
  try {
    after(run)
  } catch {
    void run()
  }
}
