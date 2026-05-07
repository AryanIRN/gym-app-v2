'use client'
import { createContext, useCallback, useContext, useState, ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface ConfirmOptions {
  title: string
  message?: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null)
  const [resolver, setResolver] = useState<((v: boolean) => void) | null>(null)

  const confirm = useCallback<ConfirmFn>((options) => {
    setOpts(options)
    return new Promise<boolean>((resolve) => setResolver(() => resolve))
  }, [])

  const close = (result: boolean) => {
    resolver?.(result)
    setResolver(null)
    setOpts(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AnimatePresence>
        {opts && (
          <motion.div
            key="confirm-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={() => close(false)}
          >
            <motion.div
              key="confirm-card"
              initial={{ scale: 0.95, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 12 }}
              transition={{ type: 'spring', duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-surface border border-white/10 rounded-2xl p-6 shadow-2xl"
            >
              <h3 className="text-base font-bold text-white mb-1">{opts.title}</h3>
              {opts.message && <p className="text-sm text-neutral-400 mb-5 leading-relaxed">{opts.message}</p>}
              <div className="flex gap-2">
                <button
                  onClick={() => close(false)}
                  className="flex-1 py-3 rounded-xl bg-white/5 border border-white/5 text-neutral-300 text-sm font-semibold hover:bg-white/10 transition-all active:scale-95"
                >
                  {opts.cancelLabel || 'Annuleer'}
                </button>
                <button
                  onClick={() => close(true)}
                  className={`flex-1 py-3 rounded-xl text-white text-sm font-semibold transition-all active:scale-95 ${
                    opts.destructive
                      ? 'bg-red-500/90 hover:bg-red-500 shadow-lg shadow-red-500/20'
                      : 'bg-primary hover:bg-accent shadow-lg shadow-primary/20'
                  }`}
                >
                  {opts.confirmLabel || 'OK'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </ConfirmContext.Provider>
  )
}

/** Promise-based confirm — replaces window.confirm() */
export function useConfirm() {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm must be used within ConfirmProvider')
  return ctx
}
