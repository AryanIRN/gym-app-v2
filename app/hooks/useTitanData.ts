'use client'
import { useState, useEffect } from 'react'
import { todayLocal } from '@/lib/date'

export function useTitanData(currentUser: string | null, supabase: any) {
  // --- UI STATE ---
  const [selectedDate, setSelectedDate] = useState<string>(todayLocal())
  const [currentView, setCurrentView] = useState('workout')

  // --- APP DATA ---
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0)
  const [editingLog, setEditingLog] = useState<any>(null)
  const [pendingLogs, setPendingLogs] = useState<any[] | null>(null)
  const [weeklyGoal, setWeeklyGoal] = useState<number>(4)
  const [focusedExercise, setFocusedExercise] = useState<string | null>(null)
  const [activeTemplateSession, setActiveTemplateSession] = useState<any | null>(null)

  // --- 1. THEME LOADER ---
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('titan_theme') || 'titan'
      const savedMode = localStorage.getItem('titan_mode') || 'dark'
      document.documentElement.setAttribute('data-theme', savedTheme)
      document.documentElement.setAttribute('data-mode', savedMode)
    }
  }, [])

  // --- 2. FETCH WEEKLY GOAL ---
  useEffect(() => {
    const fetchUserStats = async () => {
        if (!currentUser) return
        const { data } = await supabase.from('user_bio').select('weekly_goal').eq('username', currentUser).single()
        if (data?.weekly_goal) setWeeklyGoal(data.weekly_goal)
    }
    fetchUserStats()
  }, [currentUser, supabase])

  // --- ACTIONS ---

  // Regelt de overgang naar de Edit mode
  const startEditing = (log: any) => {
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

  const applyTemplate = (logs: any[]) => {
    setPendingLogs(logs)
    triggerRefresh()
    setCurrentView('workout')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const startGuidedSession = (template: any) => {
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
    activeTemplateSession,

    // Actions
    triggerRefresh,
    applyTemplate,
    startGuidedSession,
    exitGuidedSession,
    goToDay,
    startEditing,
    viewExercise
  }
}