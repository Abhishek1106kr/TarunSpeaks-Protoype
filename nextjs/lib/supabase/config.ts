// Website accounts use Supabase Auth on the same Supabase project as the admin panel.
// Both values are public by design (the publishable/anon key only allows what Row Level Security allows).
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''
export const authConfigured = () => Boolean(supabaseUrl && supabaseKey)
