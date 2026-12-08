import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { IconDots } from './Icons'

export interface DropdownMenuItem {
  label: string
  icon?: ReactNode
  onSelect: () => void
  tone?: 'default' | 'danger'
  /** Shown but not selectable, with the reason in its tooltip. */
  disabled?: boolean
  /** Extra explanation on hover, e.g. why an option is unavailable. */
  title?: string
}

interface DropdownMenuProps {
  /** Accessible name for the trigger, e.g. "Actions for Road trip". */
  label: string
  items: DropdownMenuItem[]
  icon?: ReactNode
  /** Custom trigger content, e.g. a text label. Falls back to `icon`. */
  triggerContent?: ReactNode
  triggerClassName?: string
}

/**
 * Small accessible dropdown: outside-click dismissal, Escape to close with focus
 * returned to the trigger, and Up/Down arrow navigation between items.
 */
export function DropdownMenu({
  label,
  items,
  icon,
  triggerContent,
  triggerClassName = 'btn btn--icon btn--sm',
}: DropdownMenuProps) {
  const [open, setOpen] = useState(false)
  /** Flipped when the menu would not fit below the trigger (e.g. the transport bar). */
  const [placement, setPlacement] = useState<'below' | 'above'>('below')
  const anchorRef = useRef<HTMLDivElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: PointerEvent) => {
      if (!anchorRef.current?.contains(event.target as Node)) setOpen(false)
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        close(true)
        return
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return

      const focusable = Array.from(
        menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
      )
      if (focusable.length === 0) return

      event.preventDefault()
      const activeIndex = focusable.indexOf(document.activeElement as HTMLElement)
      const delta = event.key === 'ArrowDown' ? 1 : -1
      const nextIndex =
        activeIndex === -1
          ? 0
          : (activeIndex + delta + focusable.length) % focusable.length
      focusable[nextIndex].focus()
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [close, open])

  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()

      // Measure after the menu exists, then flip above the trigger if there is
      // not enough room below it. The speed menu sits in the transport bar, so
      // hanging it downwards used to push it off the bottom of the player.
      const rect = anchorRef.current?.getBoundingClientRect()
      const menuHeight = menuRef.current?.offsetHeight ?? 0
      if (!rect || menuHeight === 0) return
      const spaceBelow = window.innerHeight - rect.bottom
      const spaceAbove = rect.top
      setPlacement(spaceBelow >= menuHeight + 12 || spaceAbove < spaceBelow ? 'below' : 'above')
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  return (
    <div className="menu-anchor" ref={anchorRef}>
      <button
        ref={triggerRef}
        type="button"
        className={triggerClassName}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setOpen((value) => !value)
        }}
      >
        {triggerContent ?? icon ?? <IconDots size={16} />}
      </button>

      {open ? (
        <div
          className={`menu${placement === 'above' ? ' menu--above' : ''}`}
          role="menu"
          aria-label={label}
          ref={menuRef}
          onClick={(event) => event.stopPropagation()}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              aria-disabled={item.disabled || undefined}
              title={item.title}
              className={`menu__item${item.tone === 'danger' ? ' menu__item--danger' : ''}${
                item.disabled ? ' is-disabled' : ''
              }`}
              onClick={(event) => {
                event.preventDefault()
                event.stopPropagation()
                if (item.disabled) return
                setOpen(false)
                item.onSelect()
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
