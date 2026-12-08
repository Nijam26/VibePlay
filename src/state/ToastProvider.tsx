import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createId } from '../lib/id'
import { IconAlert, IconCheck, IconClose, IconInfo } from '../components/Icons'

export type ToastTone = 'info' | 'success' | 'error'

interface ToastRecord {
  id: string
  tone: ToastTone
  message: string
  leaving: boolean
}

export interface ToastApi {
  notify: (message: string, tone?: ToastTone) => void
  success: (message: string) => void
  error: (message: string) => void
  dismiss: (id: string) => void
}

const ToastContext = createContext<ToastApi | null>(null)

const AUTO_DISMISS_MS: Record<ToastTone, number> = {
  info: 4200,
  success: 3400,
  error: 6500,
}

const EXIT_ANIMATION_MS = 220
const MAX_VISIBLE = 4

const TONE_ICON: Record<ToastTone, ReactNode> = {
  info: <IconInfo size={15} />,
  success: <IconCheck size={15} />,
  error: <IconAlert size={15} />,
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([])
  const timersRef = useRef(new Map<string, number[]>())

  const trackTimer = useCallback((id: string, handle: number) => {
    const existing = timersRef.current.get(id) ?? []
    timersRef.current.set(id, [...existing, handle])
  }, [])

  const clearTimers = useCallback((id: string) => {
    const handles = timersRef.current.get(id)
    if (!handles) return
    handles.forEach((handle) => window.clearTimeout(handle))
    timersRef.current.delete(id)
  }, [])

  const remove = useCallback(
    (id: string) => {
      clearTimers(id)
      setToasts((current) => current.filter((toast) => toast.id !== id))
    },
    [clearTimers],
  )

  const dismiss = useCallback(
    (id: string) => {
      setToasts((current) =>
        current.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast)),
      )
      trackTimer(id, window.setTimeout(() => remove(id), EXIT_ANIMATION_MS))
    },
    [remove, trackTimer],
  )

  const notify = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = createId('toast')
      setToasts((current) => [...current.slice(-(MAX_VISIBLE - 1)), { id, tone, message, leaving: false }])
      trackTimer(id, window.setTimeout(() => dismiss(id), AUTO_DISMISS_MS[tone]))
    },
    [dismiss, trackTimer],
  )

  // Pending timers must not fire after unmount.
  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((handles) => handles.forEach((handle) => window.clearTimeout(handle)))
      timers.clear()
    }
  }, [])

  const api = useMemo<ToastApi>(
    () => ({
      notify,
      dismiss,
      success: (message: string) => notify(message, 'success'),
      error: (message: string) => notify(message, 'error'),
    }),
    [dismiss, notify],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack" role="region" aria-label="Notifications">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast--${toast.tone}${toast.leaving ? ' toast--leaving' : ''}`}
            role={toast.tone === 'error' ? 'alert' : 'status'}
          >
            <span className="toast__icon">{TONE_ICON[toast.tone]}</span>
            <p className="toast__text">{toast.message}</p>
            <button
              type="button"
              className="toast__close"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
            >
              <IconClose size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside <ToastProvider>')
  return context
}
