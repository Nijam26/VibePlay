import { useCallback, useEffect, useRef, useState } from 'react'
import type { DragEvent } from 'react'

interface UseFileDropOptions {
  onFiles: (files: File[]) => void
  /** Set false to ignore drops entirely, e.g. while a dialog is busy. */
  enabled?: boolean
}

export interface FileDropHandlers {
  onDragEnter: (event: DragEvent<HTMLElement>) => void
  onDragOver: (event: DragEvent<HTMLElement>) => void
  onDragLeave: (event: DragEvent<HTMLElement>) => void
  onDrop: (event: DragEvent<HTMLElement>) => void
}

/** Only react to drags that actually carry files, never to dragged text or links. */
function hasFilePayload(event: DragEvent<HTMLElement>): boolean {
  const types = event.dataTransfer?.types
  return types ? Array.from(types).includes('Files') : false
}

/**
 * Turns any element into a file drop target.
 *
 * Uses a depth counter because dragenter/dragleave also fire for every child
 * element the pointer crosses, which would otherwise flicker the highlight off.
 */
export function useFileDrop({ onFiles, enabled = true }: UseFileDropOptions): {
  isDragging: boolean
  handlers: FileDropHandlers
} {
  const [isDragging, setIsDragging] = useState(false)
  const depthRef = useRef(0)
  const onFilesRef = useRef(onFiles)

  useEffect(() => {
    onFilesRef.current = onFiles
  }, [onFiles])

  const reset = useCallback(() => {
    depthRef.current = 0
    setIsDragging(false)
  }, [])

  // A drag released outside the zone must not leave the highlight stuck on.
  useEffect(() => {
    if (!isDragging) return
    window.addEventListener('dragend', reset)
    window.addEventListener('drop', reset)
    return () => {
      window.removeEventListener('dragend', reset)
      window.removeEventListener('drop', reset)
    }
  }, [isDragging, reset])

  const onDragEnter = useCallback(
    (event: DragEvent<HTMLElement>) => {
      if (!enabled || !hasFilePayload(event)) return
      event.preventDefault()
      depthRef.current += 1
      setIsDragging(true)
    },
    [enabled],
  )

  const onDragOver = useCallback(
    (event: DragEvent<HTMLElement>) => {
      if (!enabled || !hasFilePayload(event)) return
      // Required, or the browser refuses the drop and opens the file instead.
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
    },
    [enabled],
  )

  const onDragLeave = useCallback(
    (event: DragEvent<HTMLElement>) => {
      if (!enabled || !hasFilePayload(event)) return
      depthRef.current = Math.max(0, depthRef.current - 1)
      if (depthRef.current === 0) setIsDragging(false)
    },
    [enabled],
  )

  const onDrop = useCallback(
    (event: DragEvent<HTMLElement>) => {
      if (!enabled || !hasFilePayload(event)) return
      event.preventDefault()
      reset()
      const files = Array.from(event.dataTransfer?.files ?? [])
      if (files.length > 0) onFilesRef.current(files)
    },
    [enabled, reset],
  )

  return {
    isDragging: enabled && isDragging,
    handlers: { onDragEnter, onDragOver, onDragLeave, onDrop },
  }
}
