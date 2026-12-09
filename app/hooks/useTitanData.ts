'use client'
import { useState, useEffect, useRef, useCallback, useEffectEvent, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { parentOf, navDirection } from '@/lib/nav'
import { handleBack, backStackSize, subscribeBackStack } from '@/lib/backStack'
import { supabase } from '@/lib/supabase'
import { applyModePref, readModePref } from '@/lib/theme'
import type { Template } from '@/app/components/features/workout/GuidedTemplateSession'
import { todayLocal } from '@/lib/date'
import { LogEntry } from '@/app/types'
import { listIncomingRequests } from '@/lib/friends'

export function useTitanData(currentUser: string | null) {
  // --- UI STATE ---
  const [selectedDate, setSelectedDate] = useState<string>(todayLocal())
  const [currentView, setViewState] = useState('workout')
  const viewRef = useRef('workout')

  /**
   * Naar een ander scherm, met een schuif-overgang (View Transitions) die de
   * richting volgt: dieper van rechts, terug van links. Zonder ondersteuning
   * of met "minder beweging" wisselt het scherm gewoon direct.
   */
  const setCurrentView = useCallback((next: string) => {
    const prev = viewRef.current
    if (next === prev) return
    viewRef.current = next
    const dir = navDirection(prev, next)
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!doc.startViewTransition || reduce || dir === 'none') {
      setViewState(next)
      return
    }
    const root = document.documentElement
    root.dataset.nav = dir
    const t = doc.startViewTransition(() => { flushSync(() => setViewState(next)) })
    t.finished.finally(() => { if (root.dataset.nav === dir) delete root.dataset.nav })
  }, [])

  // --- APP DATA ---
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0)
  const [editingLog, setEditingLog] = useState<LogEntry | null>(null)
  const [pendingLogs, setPendingLogs] = useState<LogEntry[] | null>(null)
  const [weeklyGoal, setWeeklyGoal] = useState<number>(4)
  const [focusedExercise, setFocusedExercise] = useState<string | null>(null)
  const [focusedFriend, setFocusedFriend] = useState<string | null>(null)
  const [friendRequests, setFriendRequests] = useState<number>(0)
  const [activeTemplateSession, setActiveTemplateSession] = useState<Template | null>(null)

  // --- TERUGKNOP (Android/browser) ---
  // De views zijn geen routes, dus zonder dit sluit "terug" de hele app. Zolang
  // er een scherm boven ons ligt, een pop-up open staat of een sessie loopt,
  // staat er één extra history-entry klaar; "terug" vangt die op en sluit eerst
  // de bovenste pop-up (lib/backStack), anders gaat het één niveau omhoog.
  const trapped = useRef(false)
  const ignoreNextPop = useRef(false)
  const sessionActive = activeTemplateSession !== null
  const openOverlays = useSyncExternalStore(subscribeBackStack, backStackSize, () => 0)

  useEffect(() => {
    const needTrap = sessionActive || openOverlays > 0 || parentOf(currentView) !== null
    if (needTrap && !trapped.current) {
      window.history.pushState({ titanBack: true }, '')
      trapped.current = true
    } else if (!needTrap && trapped.current) {
      trapped.current = false
      ignoreNextPop.current = true
      window.history.back()
    }
  }, [currentView, sessionActive, openOverlays])

  const onPopState = useEffectEvent(() => {
    if (ignoreNextPop.current) { ignoreNextPop.current = false; return }
    trapped.current = false
    const retrap = () => {
      window.history.pushState({ titanBack: true }, '')
      trapped.current = true
    }
    // eerst de bovenste pop-up/sheet/sessie sluiten
    if (handleBack()) { retrap(); return }
    const parent = parentOf(viewRef.current)
    if (parent) setCurrentView(parent)
    // een lopende sessie nooit per ongeluk wegvegen door de app te sluiten
    else if (sessionActive) retrap()
  })

  useEffect(() => {
    const h = () => onPopState()
    window.addEventListener('popstate', h)
    return () => window.removeEventListener('popstate', h)
  }, [])

  // --- 1. THEME LOADER (v2: theme / accent / mode / density) ---
  useEffect(() => {
    if (typeof window === 'undefined') return
    // Titan (''), Clay, Crimson, Olympia en Nachtsessie; een oud thema valt terug op Titan.
    const KNOWN_THEMES = ['', 'clay', 'crimson', 'olympia', 'nachtsessie']
    let theme = localStorage.getItem('titan_theme') || ''   // '' = Titan (default)
    if (!KNOWN_THEMES.includes(theme)) {
      theme = ''
      localStorage.setItem('titan_theme', '')
    }
    const accent = localStorage.getItem('titan_accent') || '' // '' = electric (default)
    const density = localStorage.getItem('titan_density') || 'cozy'
    const root = document.documentElement
    if (theme) root.setAttribute('data-theme', theme)
    else root.removeAttribute('data-theme')
    if (accent) root.setAttribute('data-accent', accent)
    else root.removeAttribute('data-accent')
    applyModePref(readModePref())
    root.setAttribute('data-density', density)
  }, [])

  // --- openstaande vriendverzoeken (voor de indicator) ---
  useEffect(() => {
    if (!currentUser) return
    let active = true
    listIncomingRequests(currentUser).then(r => { if (active) setFriendRequests(r.length) })
    return () => { active = false }
  }, [currentUser, refreshTrigger])

  // --- 2. FETCH WEEKLY GOAL ---
  useEffect(() => {
    const fetchUserStats = async () => {
        if (!currentUser) return
        const { data } = await supabase.from('user_bio').select('weekly_goal').eq('username', currentUser).single()
        if (data?.weekly_goal) setWeeklyGoal(data.weekly_goal)
    }
    fetchUserStats()
  }, [currentUser])

  // --- ACTIONS ---

  // Regelt de overgang naar de Edit mode
  const startEditing = (log: LogEntry) => {
    setEditingLog(log)
    setCurrentView('workout')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const triggerRefresh = () => {
    setRefreshTrigger(p => p + 1)
    setEditingLog(null)
    setFocusedExercise(null)
  }

  const viewExercise = (name: string) => {
    setFocusedExercise(name)
    setCurrentView('profile-codex')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const viewFriend = (name: string) => {
    setFocusedFriend(name)
    setCurrentView('friend-profile')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const applyTemplate = (logs: LogEntry[]) => {
    setPendingLogs(logs)
    triggerRefresh()
    setCurrentView('workout')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const startGuidedSession = (template: Template) => {
    setActiveTemplateSession(template)
    setCurrentView('workout')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const exitGuidedSession = () => {
    setActiveTemplateSession(null)
    setCurrentView('workout')
    triggerRefresh()
  }

  const goToDay = (date: string) => {
    setSelectedDate(date)
    setCurrentView('workout')
  }

  return {
    // State
    selectedDate, setSelectedDate,
    currentView, setCurrentView,
    refreshTrigger,
    editingLog, setEditingLog,
    pendingLogs, setPendingLogs,
    weeklyGoal, setWeeklyGoal,
    focusedExercise, setFocusedExercise,
    focusedFriend, setFocusedFriend,
    friendRequests,
    activeTemplateSession,

    // Actions
    triggerRefresh,
    applyTemplate,
    startGuidedSession,
    exitGuidedSession,
    goToDay,
    startEditing,
    viewExercise,
    viewFriend
  }
}