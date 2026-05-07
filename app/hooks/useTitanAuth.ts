'use client'
import { useState, useEffect, useMemo } from 'react'
import { createBrowserClient } from '@supabase/ssr'
import { useRouter } from 'next/navigation'

export function useTitanAuth() {
  const [currentUser, setCurrentUser] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  const supabase = useMemo(() => createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  ), [])

  useEffect(() => {
    const getUser = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser()

        if (user && user.email) {
          const email = user.email.toLowerCase()

          // --- HIER ZETTEN WE JE OUDE LOGICA TERUG ---
          // Zo blijft je database koppeling intact!
          
          if (email === 'aryanimanipours@gmail.com') {
             setCurrentUser('Aryan') // <--- DIT REDT JE PROGRESSIE
          } 
          else if (email === 'noaklaassen1404@gmail.com') {
             setCurrentUser('Noa')
          } 
          else {
            // Voor nieuwe gebruikers: automatische naam
            const namePart = email.split('@')[0]
            const cleanName = namePart.charAt(0).toUpperCase() + namePart.slice(1)
            setCurrentUser(cleanName)
          }

        } else {
          router.push('/login')
        }
      } catch (error) {
        console.error('Auth error:', error)
        router.push('/login')
      } finally {
        setLoading(false)
      }
    }

    getUser()
  }, [supabase, router])

  const logout = async () => {
    if(confirm("Uitloggen uit TITAN CORE?")) {
      await supabase.auth.signOut()
      router.refresh()
      router.push('/login')
    }
  }

  return { currentUser, loading, logout, supabase }
}