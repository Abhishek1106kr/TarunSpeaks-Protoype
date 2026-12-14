'use client'

import { createBrowserClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { authConfigured, supabaseKey, supabaseUrl } from './config'

let client: SupabaseClient | null = null

// One browser client per tab. Null when accounts are not set up, so callers can hide account UI.
export function browserClient(): SupabaseClient | null {
  if (!authConfigured()) return null
  client ??= createBrowserClient(supabaseUrl, supabaseKey)
  return client
}
