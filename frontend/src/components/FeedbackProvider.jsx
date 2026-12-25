import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { ConfirmContext, ToastContext } from './feedback'

let nextToastId = 1

function ToastItem({ item, onDismiss }) {
  const ref = useRef(null)
  const timerRef = useRef(null)
  const focusedRef = useRef(false)

  const clearTimer = useCallback(() => {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const scheduleDismiss = useCallback(() => {
    clearTimer()
    if (!item.duration || item.duration <= 0 || focusedRef.current) return
    timerRef.current = window.setTimeout(() => onDismiss(item.id, false), item.duration)
  }, [clearTimer, item.duration, item.id, onDismiss])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    try { el.showPopover?.() } catch { /* Older browser or already open */ }
    scheduleDismiss()
    return () => {
      clearTimer()
      try { el.hidePopover?.() } catch { /* Ignore */ }
    }
  }, [clearTimer, scheduleDismiss])

  return <div
    ref={ref}
    popover="manual"
    className={`toast-item toast-${item.tone}`}
    onMouseEnter={clearTimer}
    onMouseLeave={scheduleDismiss}
    onFocus={() => { focusedRef.current = true; clearTimer() }}
    onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        focusedRef.current = false
        scheduleDismiss()
      }
    }}
  >
    <span className="toast-text">{item.message}</span>
    <button
      type="button"
      className="toast-close"
      aria-label="Đóng thông báo"
      onClick={() => onDismiss(item.id, true)}
    >
      ×
    </button>
  </div>
}

export function FeedbackProvider({ children }) {
  const titleId = useId()
  const dialogRef = useRef(null)
  const resolverRef = useRef(null)
  const liveRef = useRef(null)
  const lastLiveRef = useRef('')
  const prevFocusRef = useRef(null)

  const [dialogState, setDialogState] = useState(null)
  const [toasts, setToasts] = useState([])

  const confirm = useCallback((options) => {
    const normalized = typeof options === 'string'
      ? { title: 'Xác nhận thao tác', message: options }
      : options
    return new Promise((resolve) => {
      if (resolverRef.current) resolverRef.current(false)
      resolverRef.current = resolve
      setDialogState({
        title: normalized.title || 'Xác nhận thao tác',
        message: normalized.message || '',
        confirmLabel: normalized.confirmLabel || 'Xác nhận',
        cancelLabel: normalized.cancelLabel || 'Hủy',
        danger: Boolean(normalized.danger),
      })
    })
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialogState || !dialog) return
    if (!dialog.open) dialog.showModal()
  }, [dialogState])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const onClose = () => {
      const confirmed = dialog.returnValue === 'confirm'
      dialog.returnValue = ''
      const resolve = resolverRef.current
      resolverRef.current = null
      setDialogState(null)
      resolve?.(confirmed)
    }

    dialog.addEventListener('close', onClose)

    // Safari fallback for closedby="any" light dismiss.
    let cleanupOutside = null
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false
      const outside = (e) => {
        const r = dialog.getBoundingClientRect()
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
      }
      const onDown = (e) => { pressedOutside = outside(e) }
      const onUp = (e) => { if (pressedOutside && outside(e) && dialog.open) dialog.close() }
      dialog.addEventListener('pointerdown', onDown)
      dialog.addEventListener('pointerup', onUp)
      cleanupOutside = () => {
        dialog.removeEventListener('pointerdown', onDown)
        dialog.removeEventListener('pointerup', onUp)
      }
    }

    return () => {
      dialog.removeEventListener('close', onClose)
      cleanupOutside?.()
    }
  }, [])

  const announce = useCallback((message) => {
    if (typeof document.ariaNotify === 'function') {
      document.ariaNotify(message)
      return
    }
    const region = liveRef.current
    if (!region) return
    let text = message
    if (text === lastLiveRef.current) text += '\u00A0'
    lastLiveRef.current = text
    region.textContent = text
  }, [])

  const dismissToast = useCallback((id, manual) => {
    setToasts((prev) => {
      const next = prev.filter((item) => item.id !== id)
      if (manual) {
        window.requestAnimationFrame(() => {
          const btn = document.querySelector('.toast-region .toast-close')
          if (btn instanceof HTMLElement) btn.focus()
          else if (prevFocusRef.current instanceof HTMLElement && prevFocusRef.current.isConnected) {
            prevFocusRef.current.focus()
          }
        })
      }
      return next
    })
  }, [])

  const toast = useCallback((message, { tone = 'success', duration = 4500 } = {}) => {
    if (!message) return
    // Do not surface background toasts while a modal dialog is open.
    if (document.querySelector('dialog:modal')) return
    if (document.activeElement instanceof HTMLElement) prevFocusRef.current = document.activeElement
    const id = nextToastId++
    setToasts((prev) => [...prev.slice(-3), { id, message, tone, duration }])
    announce(message)
  }, [announce])

  return <ConfirmContext.Provider value={confirm}>
    <ToastContext.Provider value={toast}>
      {children}
      <dialog
        ref={dialogRef}
        className="confirm-dialog"
        closedby="any"
        aria-labelledby={titleId}
      >
        {dialogState && <form method="dialog" className="confirm-form">
          <h1 id={titleId}>{dialogState.title}</h1>
          <p>{dialogState.message}</p>
          <div className="confirm-actions">
            <button type="submit" value="cancel" className="button light-button" autoFocus>
              {dialogState.cancelLabel}
            </button>
            <button
              type="submit"
              value="confirm"
              className={`button ${dialogState.danger ? 'danger-button' : 'main-button'}`}
            >
              {dialogState.confirmLabel}
            </button>
          </div>
        </form>}
      </dialog>
      <div className="toast-region" role="region" aria-label="Thông báo">
        <p className="sr-only">Thông báo hệ thống</p>
        <div ref={liveRef} className="sr-only" aria-live="polite" />
        {toasts.map((item) => <ToastItem key={item.id} item={item} onDismiss={dismissToast} />)}
      </div>
    </ToastContext.Provider>
  </ConfirmContext.Provider>
}
