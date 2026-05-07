'use client'
import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Undo2, X } from 'lucide-react'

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
      <div className="fixed bottom-24 left-0 right-0 z-[150] flex flex-col items-center gap-2 px-4 pointer-events-none">
        <AnimatePresence>
          {toasts.map(toast => (
            <motion.div
              key={toast.id}
              initial={{ y: 30, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 30, opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', duration: 0.3 }}
              className="pointer-events-auto bg-neutral-900 border border-white/10 rounded-xl shadow-2xl backdrop-blur-md flex items-center gap-2 pl-4 pr-2 py-2 min-w-[260px] max-w-md"
            >
              <span className="flex-1 text-sm text-neutral-200">{toast.message}</span>
              {toast.onUndo && (
                <button
                  onClick={() => handleUndo(toast)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/20 border border-primary/30 text-primary text-xs font-bold hover:bg-primary/30 transition-all active:scale-95"
                >
                  <Undo2 size={12} /> Ongedaan
                </button>
              )}
              <button
                onClick={() => dismiss(toast.id)}
                className="p-1.5 text-neutral-500 hover:text-white transition-colors"
              >
                <X size={14} />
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
