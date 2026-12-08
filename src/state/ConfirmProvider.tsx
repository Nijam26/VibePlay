import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Modal } from '../components/Modal'
import { IconAlert, IconInfo } from '../components/Icons'

export interface ConfirmOptions {
  title: string
  description?: string
  /** Optional emphasised line, e.g. the name of the thing being deleted. */
  detail?: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'neutral'
}

export type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

interface PendingConfirm extends ConfirmOptions {
  resolve: (value: boolean) => void
}

/**
 * Promise-based confirmation dialogs backed by our own styled modal, so no
 * destructive action ever relies on window.confirm().
 *
 *   const confirm = useConfirm()
 *   if (!(await confirm({ title: 'Delete playlist?', tone: 'danger' }))) return
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null)
  const pendingRef = useRef<PendingConfirm | null>(null)

  const confirm = useCallback<ConfirmFn>((options) => {
    return new Promise<boolean>((resolve) => {
      const next: PendingConfirm = { ...options, resolve }
      pendingRef.current = next
      setPending(next)
    })
  }, [])

  const settle = useCallback((value: boolean) => {
    const current = pendingRef.current
    pendingRef.current = null
    setPending(null)
    current?.resolve(value)
  }, [])

  // Never leave a caller awaiting a promise that can no longer be resolved.
  useEffect(() => {
    return () => {
      const current = pendingRef.current
      pendingRef.current = null
      current?.resolve(false)
    }
  }, [])

  const handleCancel = useCallback(() => settle(false), [settle])
  const handleConfirm = useCallback(() => settle(true), [settle])

  const value = useMemo(() => confirm, [confirm])

  const tone = pending?.tone ?? 'danger'
  const isDanger = tone === 'danger'

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <Modal
        open={pending !== null}
        onClose={handleCancel}
        title={pending?.title ?? ''}
        size="sm"
        closeOnBackdrop={false}
        footerClassName="modal__foot"
        footer={
          <>
            <button type="button" className="btn btn--outline" onClick={handleCancel}>
              {pending?.cancelLabel ?? 'Cancel'}
            </button>
            <button
              type="button"
              className={isDanger ? 'btn btn--danger' : 'btn btn--primary'}
              onClick={handleConfirm}
            >
              {pending?.confirmLabel ?? (isDanger ? 'Delete' : 'Confirm')}
            </button>
          </>
        }
      >
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          <span className={`confirm-icon${isDanger ? '' : ' confirm-icon--neutral'}`}>
            {isDanger ? <IconAlert size={21} /> : <IconInfo size={21} />}
          </span>
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {pending?.description ? (
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                {pending.description}
              </p>
            ) : null}
            {pending?.detail ? (
              <p className="confirm-detail truncate">
                <strong className="truncate">{pending.detail}</strong>
              </p>
            ) : null}
          </div>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): ConfirmFn {
  const context = useContext(ConfirmContext)
  if (!context) throw new Error('useConfirm must be used inside <ConfirmProvider>')
  return context
}
