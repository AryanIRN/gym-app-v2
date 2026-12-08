'use client'
import { useState, useEffect } from 'react'
import { supabase } from '@/lib/supabase'
import { applyModePref, readModePref } from '@/lib/theme'
import type { Template } from '@/app/components/features/workout/GuidedTemplateSession'
import { todayLocal } from '@/lib/date'
import { LogEntry } from '@/app/types'
import { listIncomingRequests } from '@/lib/friends'

export function useTitanData(currentUser: string | null) {
  // --- UI STATE ---
  const [selectedDate, setSelectedDate] = useState<string>(todayLocal())
  const [currentView, setCurrentView] = useState('workout')

  // --- APP DATA ---
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0)
  const [editingLog, setEditingLog] = useState<LogEntry | null>(null)
  const [pendingLogs, setPendingLogs] = useState<LogEntry[] | null>(null)
  const [weeklyGoal, setWeeklyGoal] = useState<number>(4)
  const [focusedExercise, setFocusedExercise] = useState<string | null>(null)
  const [focusedFriend, setFocusedFriend] = useState<string | null>(null)
  const [friendRequests, setFriendRequests] = useState<number>(0)
  const [activeTemplateSession, setActiveTemplateSession] = useState<Template | null>(null)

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