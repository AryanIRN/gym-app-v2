'use client'
import { createContext, useCallback, useContext, useState, ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useBackHandler } from '@/app/hooks/useBackHandler'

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

  useBackHandler(opts !== null, () => close(false))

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
            className="dialog-backdrop"
            onClick={() => close(false)}
          >
            <motion.div
              key="confirm-card"
              initial={{ scale: 0.95, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 12 }}
              transition={{ type: 'spring', duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className="dialog"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-title"
            >
              <h3 id="confirm-title" className="h2">{opts.title}</h3>
              {opts.message && <p className="sub" style={{ marginTop: 6 }}>{opts.message}</p>}
              <div style={{ display: 'flex', gap: 'var(--s-2)', marginTop: 'var(--s-5)' }}>
                <button className="btn btn-ghost" style={{ flex: 1 }} onClick={() => close(false)}>
                  {opts.cancelLabel || 'Annuleer'}
                </button>
                <button
                  autoFocus
                  className={'btn ' + (opts.destructive ? 'btn-destructive' : 'btn-primary')}
                  style={{ flex: 1 }}
                  onClick={() => close(true)}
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
