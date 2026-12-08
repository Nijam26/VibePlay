import { useCallback, useEffect, useState } from 'react'

export type Route =
  | { name: 'dashboard' }
  | { name: 'settings' }
  | { name: 'stats' }
  | { name: 'collection'; collectionId: string }
  | { name: 'playlist'; playlistId: string }

function parseHash(hash: string): Route {
  const segments = hash.replace(/^#\/?/, '').split('/').filter(Boolean)
  if (segments[0] === 'settings') return { name: 'settings' }
  if (segments[0] === 'stats') return { name: 'stats' }
  if (segments[0] === 'c' && segments[1]) {
    return { name: 'collection', collectionId: decodeURIComponent(segments[1]) }
  }
  if (segments[0] === 'p' && segments[1]) {
    return { name: 'playlist', playlistId: decodeURIComponent(segments[1]) }
  }
  return { name: 'dashboard' }
}

function toHash(route: Route): string {
  if (route.name === 'settings') return '#/settings'
  if (route.name === 'stats') return '#/stats'
  if (route.name === 'collection') return `#/c/${encodeURIComponent(route.collectionId)}`
  return route.name === 'playlist' ? `#/p/${encodeURIComponent(route.playlistId)}` : '#/'
}

/**
 * Minimal hash router. A full router dependency is not worth it for two views,
 * and hash routing keeps deep links working when the app is served from a
 * static folder or opened directly from the filesystem.
 */
export function useHashRoute() {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))

  useEffect(() => {
    const handleChange = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', handleChange)
    return () => window.removeEventListener('hashchange', handleChange)
  }, [])

  const navigate = useCallback((next: Route) => {
    const hash = toHash(next)
    if (window.location.hash === hash) return
    window.history.pushState(null, '', hash)
    // pushState does not fire hashchange, so update state ourselves.
    setRoute(parseHash(hash))
  }, [])

  return { route, navigate }
}
