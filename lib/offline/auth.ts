/**
 * Bron van de actuele inlog-token voor de offline-laag. lib/supabase registreert
 * hier een functie; zo hoeft de offline-laag de Supabase-client niet zelf te
 * importeren (dat zou een kringverwijzing geven).
 *
 * Waarom: een token verloopt na een uur. Wijzigingen in de wachtrij bewaren we
 * daarom zónder token en sturen ze bij het synchroniseren mee met de token die
 * op dát moment geldig is.
 */
type Provider = () => Promise<string | null>
let provider: Provider = async () => null

export function setAuthTokenProvider(p: Provider) { provider = p }
export const currentAccessToken = () => provider().catch(() => null)
