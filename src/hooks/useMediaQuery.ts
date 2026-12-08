import { useEffect, useState } from 'react'

/**
 * Tracks a media query, so layout decisions that CSS cannot make alone (such as
 * whether a panel should be draggable at all) can follow the viewport.
 *
 * Initialised synchronously, so the first render already has the right answer —
 * a flash of the wrong mode is worse than reading `matchMedia` once.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia(query).matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const list = window.matchMedia(query)
    const handleChange = () => setMatches(list.matches)
    handleChange()
    list.addEventListener('change', handleChange)
    return () => list.removeEventListener('change', handleChange)
  }, [query])

  return matches
}