import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { createBrowserClient } from '@supabase/ssr'
import { offlineFetch, setAuthTokenProvider } from '@/lib/offline/fetch'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

/**
 * Data-client voor de hele app — en de énige: inloggen, de sessie en alle
 * data-verzoeken gebruiken hetzelfde object. Daardoor gaat bij elk verzoek je
 * inlog (JWT) mee en kan de database met RLS per gebruiker afschermen.
 *
 * In de browser loopt elk verzoek via de offline-laag (lib/offline): lezen valt
 * terug op de lokale kopie, wijzigingen zonder verbinding gaan in een wachtrij
 * en worden later — met je dan geldige inlog — gesynchroniseerd.
 *
 * Op de server is dit een kale client zonder sessie; API-routes maken per
 * verzoek een eigen client met de inlog van de aanvrager (lib/server-auth.ts).
 */
export const supabase: SupabaseClient = typeof window === 'undefined'
  ? createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } })
  : createBrowserClient(supabaseUrl, supabaseAnonKey, { global: { fetch: offlineFetch } })

/** Huidige access token (of null). Voor de wachtrij en voor /api-aanroepen. */
export async function getAccessToken(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession()
    return data.session?.access_token ?? null
  } catch {
    return null
  }
}

/** Headers voor een aanroep naar onze eigen /api-routes. */
export async function authHeaders(): Promise<Record<string, string>> {
  const token = await getAccessToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

if (typeof window !== 'undefined') setAuthTokenProvider(getAccessToken)
