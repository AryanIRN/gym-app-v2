import { createClient } from '@supabase/supabase-js'
import { offlineFetch } from '@/lib/offline/fetch'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

/**
 * Data-client voor de hele app. In de browser loopt elk verzoek via de
 * offline-laag (lib/offline): lezen valt terug op de lokale kopie, wijzigingen
 * zonder verbinding gaan in een wachtrij en worden later gesynchroniseerd.
 * Op de server (API-routes, server actions) is dat een gewone fetch.
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: offlineFetch },
})
