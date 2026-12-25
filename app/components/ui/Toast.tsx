'use client'
import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Icon } from '@/app/components/ui/titan'

interface Toast {
  id: string
  message: string
  duration: number
  onUndo?: () => void | Promise<void>
}

interface ToastInput {
  message: string
  duration?: number
  onUndo?: () => void | Promise<void>
}

type ShowFn = (toast: ToastInput) => void

const ToastContext = createContext<ShowFn | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const timeouts = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const dismiss = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id))
    const handle = timeouts.current.get(id)
    if (handle) {
      clearTimeout(handle)
      timeouts.current.delete(id)
    }
  }, [])

  const show = useCallback<ShowFn>((input) => {
    const id = Math.random().toString(36).substring(2, 11)
    const duration = input.duration ?? 5000
    setToasts(prev => [...prev, { id, message: input.message, duration, onUndo: input.onUndo }])
    const handle = setTimeout(() => dismiss(id), duration)
    timeouts.current.set(id, handle)
  }, [dismiss])

  useEffect(() => {
    const map = timeouts.current
    return () => { map.forEach(clearTimeout); map.clear() }
  }, [])

  const handleUndo = async (toast: Toast) => {
    if (toast.onUndo) await toast.onUndo()
    dismiss(toast.id)
  }

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        className="flex flex-col items-center gap-2 px-4 pointer-events-none"
        style={{ position: 'fixed', bottom: 110, left: 0, right: 0, zIndex: 300 }}
      >
        <AnimatePresence>
          {toasts.map(toast => (
            <motion.div
              key={toast.id}
              initial={{ y: 20, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 20, opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', duration: 0.3 }}
              className="pointer-events-auto flex items-center gap-2"
              style={{
                background: 'var(--surface-3)', color: 'var(--text)',
                border: '1px solid var(--line-strong)', borderRadius: 999,
                padding: '8px 10px 8px 18px', fontSize: 14, fontWeight: 600,
                boxShadow: '0 8px 30px rgba(0,0,0,.4)', maxWidth: '90vw',
              }}
            >
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{toast.message}</span>
              {toast.onUndo && (
                <button
                  onClick={() => handleUndo(toast)}
                  className="chip"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)', border: '1px solid var(--accent-line)', padding: '6px 12px' }}
                >
                  <Icon name="undo" size={12} /> Ongedaan
                </button>
              )}
              <button
                onClick={() => dismiss(toast.id)}
                aria-label="Melding sluiten" className="icon-btn"
                style={{ width: 30, height: 30, background: 'transparent', border: 'none', color: 'var(--text-3)' }}
              >
                <Icon name="x" size={15} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
