import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from 'react'

export interface PanelPosition {
  x: number
  y: number
}

/** Keep at least this much of the panel inside the viewport. */
const EDGE = 8
/** How far one arrow-key press moves the panel. */
const NUDGE = 24

interface UseDraggableOptions {
  /** Only meaningful while the panel is floating. */
  enabled: boolean
  /** Restored position, or null to use the stylesheet's default corner. */
  initial: PanelPosition | null
  /** Called once per completed drag or nudge, never on every frame. */
  onCommit: (position: PanelPosition) => void
}

export interface DraggableApi {
  panelRef: RefObject<HTMLDivElement | null>
  /** Inline left/top once a position exists; undefined keeps the CSS corner. */
  style: CSSProperties | undefined
  dragging: boolean
  /** Spread onto the element the user drags. */
  handleProps: {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void
    onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void
  }
  /** Spread onto a focusable control so the panel can be moved by keyboard. */
  gripProps: {
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void
  }
}

/**
 * Lets a fixed-position panel be dragged anywhere in the viewport.
 *
 * Uses pointer events with pointer capture, so it behaves identically for mouse,
 * pen and touch, and keeps tracking if the pointer leaves the panel. The panel
 * is always clamped fully on screen — including after a window resize, and when
 * a position saved on a larger display no longer fits.
 */
export function useDraggable({ enabled, initial, onCommit }: UseDraggableOptions): DraggableApi {
  const panelRef = useRef<HTMLDivElement | null>(null)
  const [position, setPosition] = useState<PanelPosition | null>(initial)
  const [dragging, setDragging] = useState(false)
  const dragRef = useRef<{ pointerId: number; offsetX: number; offsetY: number } | null>(null)

  // Latest values for listeners that must not be re-created every frame.
  const positionRef = useRef(position)
  const onCommitRef = useRef(onCommit)
  useEffect(() => {
    positionRef.current = position
  }, [position])
  useEffect(() => {
    onCommitRef.current = onCommit
  }, [onCommit])

  const clamp = useCallback((x: number, y: number): PanelPosition => {
    const panel = panelRef.current
    const width = panel?.offsetWidth ?? 360
    const height = panel?.offsetHeight ?? 220
    const maxX = Math.max(EDGE, window.innerWidth - width - EDGE)
    const maxY = Math.max(EDGE, window.innerHeight - height - EDGE)
    return {
      x: Math.min(Math.max(EDGE, x), maxX),
      y: Math.min(Math.max(EDGE, y), maxY),
    }
  }, [])

  // Re-fit after a resize or a monitor change.
  useEffect(() => {
    if (!enabled) return
    const handleResize = () => {
      setPosition((current) => (current ? clamp(current.x, current.y) : current))
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [clamp, enabled])

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!enabled) return
      // Real controls inside the handle must stay clickable, so only start a
      // drag when the press began on the bar itself or on the grip.
      if ((event.target as HTMLElement).closest('button, a, input, select, textarea')) return

      const rect = panelRef.current?.getBoundingClientRect()
      if (!rect) return

      dragRef.current = {
        pointerId: event.pointerId,
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
      }
      setDragging(true)
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        /* capture is best-effort */
      }
    },
    [enabled],
  )

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const drag = dragRef.current
      if (!drag || drag.pointerId !== event.pointerId) return
      setPosition(clamp(event.clientX - drag.offsetX, event.clientY - drag.offsetY))
    },
    [clamp],
  )

  const endDrag = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    dragRef.current = null
    setDragging(false)
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      /* already released */
    }
    // Persist once per gesture rather than on every frame.
    if (positionRef.current) onCommitRef.current(positionRef.current)
  }, [])

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      if (!enabled) return
      const deltas: Record<string, [number, number]> = {
        ArrowLeft: [-NUDGE, 0],
        ArrowRight: [NUDGE, 0],
        ArrowUp: [0, -NUDGE],
        ArrowDown: [0, NUDGE],
      }
      const delta = deltas[event.key]
      if (!delta) return
      event.preventDefault()
      event.stopPropagation()

      // Fall back to wherever the panel currently sits, so the first nudge does
      // not teleport it to the top-left.
      const rect = panelRef.current?.getBoundingClientRect()
      const start = positionRef.current ?? { x: rect?.left ?? EDGE, y: rect?.top ?? EDGE }
      const next = clamp(start.x + delta[0], start.y + delta[1])
      setPosition(next)
      onCommitRef.current(next)
    },
    [clamp, enabled],
  )

  return {
    panelRef,
    style: position
      ? { left: position.x, top: position.y, bottom: 'auto', right: 'auto' }
      : undefined,
    dragging,
    handleProps: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
    },
    gripProps: { onKeyDown: handleKeyDown },
  }
}
