import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { searchLibrary } from '../lib/search'
import { useLibrary } from '../state/LibraryProvider'
import { IconFilm, IconList, IconMonitor, IconPlus, IconSearch, IconSettings, IconStar } from './Icons'

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  onGoHome: () => void
  onCreatePlaylist: () => void
  onOpenPlaylist: (playlistId: string) => void
  onOpenVideo: (playlistId: string, videoId: string) => void
  onOpenSettings: () => void
  onOpenStats: () => void
  onOpenFavorites: () => void
  /** Only available while a playlist is open. */
  onAddVideos: (() => void) | null
}

interface PaletteItem {
  key: string
  group: string
  label: string
  hint?: string
  icon: ReactNode
  run: () => void
}

/**
 * One surface for both global search (spec §5) and the command palette: typing
 * searches local content, and an empty query offers the actions.
 *
 * Keyboard model: the input keeps focus, ↑/↓ move, Enter runs, Escape closes.
 */
export function CommandPalette({
  open,
  onClose,
  onGoHome,
  onCreatePlaylist,
  onOpenPlaylist,
  onOpenVideo,
  onOpenSettings,
  onOpenStats,
  onOpenFavorites,
  onAddVideos,
}: CommandPaletteProps) {
  const { playlists } = useLibrary()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const items = useMemo<PaletteItem[]>(() => {
    const needle = query.trim()

    if (needle.length === 0) {
      const actions: PaletteItem[] = [
        {
          key: 'home',
          group: 'Actions',
          label: 'Go to Home',
          icon: <IconList size={15} />,
          run: onGoHome,
        },
        {
          key: 'create',
          group: 'Actions',
          label: 'Create a playlist',
          icon: <IconPlus size={15} />,
          run: onCreatePlaylist,
        },
        {
          key: 'favorites',
          group: 'Actions',
          label: 'Open Favorites',
          icon: <IconStar size={15} />,
          run: onOpenFavorites,
        },
        {
          key: 'stats',
          group: 'Actions',
          label: 'Open Recently Played and statistics',
          icon: <IconMonitor size={15} />,
          run: onOpenStats,
        },
        {
          key: 'settings',
          group: 'Actions',
          label: 'Open Settings',
          icon: <IconSettings size={15} />,
          run: onOpenSettings,
        },
      ]
      if (onAddVideos) {
        actions.push({
          key: 'add-videos',
          group: 'Actions',
          label: 'Add videos to this playlist',
          icon: <IconPlus size={15} />,
          run: onAddVideos,
        })
      }
      return actions
    }

    const { videos, playlists: playlistHits } = searchLibrary(playlists, needle)
    const out: PaletteItem[] = []

    for (const hit of playlistHits) {
      out.push({
        key: `playlist-${hit.playlist.id}`,
        group: 'Playlists',
        label: hit.playlist.title,
        hint:
          hit.playlist.videos.length === 1
            ? '1 video'
            : `${hit.playlist.videos.length} videos`,
        icon: <IconList size={15} />,
        run: () => onOpenPlaylist(hit.playlist.id),
      })
    }

    for (const hit of videos) {
      out.push({
        key: `video-${hit.video.id}`,
        group: 'Videos',
        label: hit.video.title,
        hint: hit.playlistTitle,
        icon: <IconFilm size={15} />,
        run: () => onOpenVideo(hit.playlistId, hit.video.id),
      })
    }

    return out
  }, [onAddVideos, onCreatePlaylist, onGoHome, onOpenFavorites, onOpenPlaylist, onOpenSettings, onOpenStats, onOpenVideo, playlists, query])

  // Reset whenever the result set changes underneath the selection.
  useEffect(() => {
    setActiveIndex(0)
  }, [query, open])

  useEffect(() => {
    if (!open) return
    setQuery('')
    const frame = requestAnimationFrame(() => inputRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [open])

  const runItem = useCallback(
    (item: PaletteItem | undefined) => {
      if (!item) return
      onClose()
      item.run()
    },
    [onClose],
  )

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
        return
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        if (items.length === 0) return
        event.preventDefault()
        const delta = event.key === 'ArrowDown' ? 1 : -1
        setActiveIndex((current) => (current + delta + items.length) % items.length)
        return
      }
      if (event.key === 'Enter') {
        event.preventDefault()
        runItem(items[activeIndex])
      }
    },
    [activeIndex, items, onClose, runItem],
  )

  if (!open) return null

  // Flatten so the active highlight can be tracked across group boundaries.
  let cursor = -1

  return createPortal(
    <div
      className="palette-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label="Search and commands"
        onKeyDown={handleKeyDown}
      >
        <div className="palette__input-row">
          <IconSearch size={16} />
          <input
            ref={inputRef}
            className="palette__input"
            type="text"
            value={query}
            placeholder="Search playlists and videos…"
            spellCheck={false}
            autoComplete="off"
            aria-label="Search playlists and videos"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        <div className="palette__list" role="listbox" aria-label="Results">
          {items.length === 0 ? (
            <p className="palette__empty">
              No playlists or videos match “{query.trim()}”.
            </p>
          ) : (
            items.map((item) => {
              cursor += 1
              const index = cursor
              const isActive = index === activeIndex
              const showGroup = index === 0 || items[index - 1].group !== item.group

              return (
                <div key={item.key}>
                  {showGroup ? <p className="palette__group">{item.group}</p> : null}
                  <button
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    className={`palette__item${isActive ? ' is-active' : ''}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => runItem(item)}
                  >
                    <span className="palette__item-icon">{item.icon}</span>
                    <span className="palette__item-body">
                      <span className="palette__item-label truncate">{item.label}</span>
                      {item.hint ? (
                        <span className="palette__item-hint truncate">{item.hint}</span>
                      ) : null}
                    </span>
                  </button>
                </div>
              )
            })
          )}
        </div>

        <div className="palette__foot">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> to move
          </span>
          <span>
            <kbd>Enter</kbd> to open
          </span>
          <span>
            <kbd>Esc</kbd> to close
          </span>
        </div>
      </div>
    </div>,
    document.body,
  )
}