import { createContext, useContext } from 'react'

export const ConfirmContext = createContext(null)
export const ToastContext = createContext(null)

export function useConfirm() {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm must be used inside FeedbackProvider')
  return ctx
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside FeedbackProvider')
  return ctx
}
