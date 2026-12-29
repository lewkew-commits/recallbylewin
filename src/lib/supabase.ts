import { createClient } from '@supabase/supabase-js'

// Publishable values (safe to ship in the browser). Env vars override them, e.g. for a staging project.
const url = (import.meta.env?.VITE_SUPABASE_URL as string | undefined) || 'https://hyfnntctnekxztydayud.supabase.co'
const key = (import.meta.env?.VITE_SUPABASE_KEY as string | undefined) || 'sb_publishable_o13MPfzEZxm4Ifa9UldopA_KOE8gDKL'

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
})
