'use client'
import { ReactNode } from 'react'
import { ConfirmProvider } from '@/app/components/ui/ConfirmDialog'
import { ToastProvider } from '@/app/components/ui/Toast'

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <ConfirmProvider>
      <ToastProvider>{children}</ToastProvider>
    </ConfirmProvider>
  )
}
