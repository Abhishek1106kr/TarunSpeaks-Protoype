import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { supabaseKey, supabaseUrl } from './config'

// For Server Components, Server Actions and Route Handlers. In a Server Component cookies cannot be written; the
// proxy (proxy.ts) refreshes the session on the account routes, so that write can be skipped safely.
export async function createClient() {
  const store = await cookies()
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options)
        } catch {
          // Called from a Server Component: ignore, the proxy keeps the session fresh.
        }
      },
    },
  })
}
