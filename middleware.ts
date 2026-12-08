import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({ name, value, ...options })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({ name, value, ...options })
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({ name, value: '', ...options })
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          response.cookies.set({ name, value: '', ...options })
        },
      },
    }
  )

  // getClaims controleert de handtekening van de token (getSession leest alleen
  // het cookie en vertrouwt het blind). Dit is alleen de voordeur: de echte
  // afscherming van data zit in de database (RLS).
  let signedIn = false
  try {
    const { data } = await supabase.auth.getClaims()
    signedIn = !!data?.claims?.sub
  } catch { signedIn = false }

  // Geen geldige sessie: naar login (behalve als je al op login bent)
  if (!signedIn && !request.nextUrl.pathname.startsWith('/login')) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return response
}

export const config = {
  // service worker, manifest en statische bestanden nooit doorsturen naar /login
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.json|.*\\.(?:png|svg|ico|webp|jpg)$).*)'],
}