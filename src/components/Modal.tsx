import { useCallback, useEffect, useId, useRef } from 'react'
import type { MouseEvent as ReactMouseEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconClose } from './Icons'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'textarea:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

export interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'wide'
  /** Set false for destructive flows that must be resolved explicitly. */
  closeOnBackdrop?: boolean
  /** Applied to the footer row, e.g. "modal__foot--split". */
  footerClassName?: string
}

/**
 * A custom in-app modal. Deliberately never uses window.confirm/alert — this
 * renders real DOM inside a portal so it can be styled, animated, and made
 * accessible (role=dialog, focus trap, Esc, scroll lock, focus restore).
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  closeOnBackdrop = true,
  footerClassName,
}: ModalProps) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const pointerDownOnBackdrop = useRef(false)
  const titleId = useId()
  const descId = useId()

  // Focus management + background scroll lock, scoped to the open lifetime.
  useEffect(() => {
    if (!open) return

    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const frame = requestAnimationFrame(() => {
      const card = cardRef.current
      if (!card) return
      // Prefer an explicitly marked control over "first focusable in the DOM",
      // which would otherwise be the close button.
      const preferred = card.querySelector<HTMLElement>('[data-autofocus]')
      const first = preferred ?? card.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
      const target = first ?? card
      target.focus()
      if (target instanceof HTMLInputElement && target.type === 'text') target.select()
    })

    return () => {
      cancelAnimationFrame(frame)
      document.body.style.overflow = previousOverflow
      restoreFocusRef.current?.focus?.()
    }
  }, [open])

  // Esc to dismiss, Tab cycles inside the dialog.
  useEffect(() => {
    if (!open) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
        return
      }
      if (event.key !== 'Tab') return

      const card = cardRef.current
      if (!card) return
      const focusable = Array.from(
        card.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((element) => element.offsetParent !== null || element === document.activeElement)

      if (focusable.length === 0) {
        event.preventDefault()
        card.focus()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement

      if (event.shiftKey && (active === first || active === card)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown, true)
    return () => document.removeEventListener('keydown', handleKeyDown, true)
  }, [open, onClose])

  const handleBackdropPointerDown = useCallback((event: ReactMouseEvent<HTMLDivElement>) => {
    pointerDownOnBackdrop.current = event.target === event.currentTarget
  }, [])

  const handleBackdropClick = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      if (!closeOnBackdrop) return
      // Only dismiss when the gesture both started and ended on the backdrop.
      if (event.target === event.currentTarget && pointerDownOnBackdrop.current) {
        onClose()
      }
      pointerDownOnBackdrop.current = false
    },
    [closeOnBackdrop, onClose],
  )

  if (!open) return null

  const sizeClass = size === 'wide' ? ' modal--wide' : size === 'sm' ? ' modal--sm' : ''

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={handleBackdropPointerDown}
      onClick={handleBackdropClick}
    >
      <div
        ref={cardRef}
        className={`modal${sizeClass}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
      >
        <div className="modal__head">
          <div>
            <h2 className="modal__title" id={titleId}>
              {title}
            </h2>
            {description ? (
              <p className="modal__sub" id={descId}>
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            className="btn btn--icon modal__close"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <IconClose size={17} />
          </button>
        </div>

        <div className="modal__body">{children}</div>

        {footer ? <div className={footerClassName ?? 'modal__foot'}>{footer}</div> : null}
      </div>
    </div>,
    document.body,
  )
}
