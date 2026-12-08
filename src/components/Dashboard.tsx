import { useMemo, useState } from 'react'
import type { DragEvent as ReactDragEvent } from 'react'
import type { Playlist } from '../types'
import { collectItems } from '../lib/collections'
import type { CollectionId } from '../lib/collections'
import { formatTotal, pluralize } from '../lib/format'
import { useLibrary, useProgress } from '../state/LibraryProvider'
import { CollapsibleSection } from './CollapsibleSection'
import { EmptyState } from './EmptyState'
import { PlaylistCard } from './PlaylistCard'
import { IconFilm, IconList, IconMonitor, IconPlus, IconStar } from './Icons'

interface DashboardProps {
  onOpen: (playlistId: string) => void
  onCreate: () => void
  onEdit: (playlist: Playlist) => void
  onDelete: (playlist: Playlist) => void
  onTogglePin: (playlist: Playlist) => void
  onOpenCollection: (collectionId: CollectionId) => void
  onChangeCover: (playlist: Playlist) => void
}

export function Dashboard({
  onOpen,
  onCreate,
  onEdit,
  onDelete,
  onTogglePin,
  onOpenCollection,
  onChangeCover,
}: DashboardProps) {
  const { playlists, history, movePlaylist } = useLibrary()
  const { progress } = useProgress()

  /** Card being dragged, and the card it is currently hovering. */
  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)

  // Card reordering uses the same custom data type trick as the video rows, so a
  // dropped file can never be mistaken for a card being moved.
  const handleCardDragStart = (event: ReactDragEvent<HTMLElement>, id: string) => {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('application/x-vibeplay-playlist', id)
    setDragId(id)
  }

  const handleCardDragOver = (event: ReactDragEvent<HTMLElement>, id: string) => {
    if (dragId === null) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setOverId(id)
  }

  const handleCardDrop = (event: ReactDragEvent<HTMLElement>, targetId: string) => {
    event.preventDefault()
    const sourceId = event.dataTransfer.getData('application/x-vibeplay-playlist') || dragId
    setDragId(null)
    setOverId(null)
    if (!sourceId || sourceId === targetId) return
    const toIndex = playlists.findIndex((playlist) => playlist.id === targetId)
    if (toIndex >= 0) movePlaylist(sourceId, toIndex)
  }

  const handleCardDragEnd = () => {
    setDragId(null)
    setOverId(null)
  }

  const totals = useMemo(() => {
    let videos = 0
    let seconds = 0
    for (const playlist of playlists) {
      videos += playlist.videos.length
      for (const video of playlist.videos) seconds += video.durationSeconds ?? 0
    }
    return { videos, seconds }
  }, [playlists])

  /** Counts shown on the two collection stats. Nothing is stored for these. */
  const collectionCounts = useMemo(() => {
    const counts = {} as Record<CollectionId, number>
    for (const id of ['recently-added', 'favorites'] as const) {
      counts[id] = collectItems(id, playlists, progress, history).length
    }
    return counts
  }, [history, playlists, progress])

  return (
    <main className="page">
      {playlists.length === 0 ? (
        <EmptyState
          icon={<IconList size={24} />}
          title="No playlists yet"
          text="Create a playlist, add a few links, then press play."
          action={
            <button type="button" className="btn btn--gradient btn--lg" onClick={onCreate}>
              <IconPlus size={17} />
              Create your first playlist
            </button>
          }
        />
      ) : (
        <>
          <div className="stat-row">
            <div className="stat">
              <span className="stat__icon">
                <IconList size={16} />
              </span>
              <span className="stat__value">{playlists.length}</span>
              <span className="stat__label">{pluralize(playlists.length, 'playlist')}</span>
            </div>
            <div className="stat">
              <span className="stat__icon">
                <IconFilm size={16} />
              </span>
              <span className="stat__value">{totals.videos}</span>
              <span className="stat__label">{pluralize(totals.videos, 'video')}</span>
            </div>
            {totals.seconds > 0 ? (
              <div className="stat">
                <span className="stat__icon">
                  <IconMonitor size={16} />
                </span>
                <span className="stat__value">{formatTotal(totals.seconds)}</span>
                <span className="stat__label">in your library</span>
              </div>
            ) : null}

            {/* The two collections live in the stat row now instead of their own
                section, so the counts and the way in are the same element. */}
            <button
              type="button"
              className="stat stat--link"
              onClick={() => onOpenCollection('recently-added')}
            >
              <span className="stat__icon">
                <IconFilm size={16} />
              </span>
              <span className="stat__value">{collectionCounts['recently-added'] ?? 0}</span>
              <span className="stat__label">Recently added</span>
            </button>

            <button
              type="button"
              className="stat stat--link"
              onClick={() => onOpenCollection('favorites')}
            >
              <span className="stat__icon">
                <IconStar size={16} />
              </span>
              <span className="stat__value">{collectionCounts.favorites ?? 0}</span>
              <span className="stat__label">Favorites</span>
            </button>
          </div>

          <CollapsibleSection
            id="playlists"
            title="My playlists"
            trailing={
              <button type="button" className="btn btn--outline btn--sm" onClick={onCreate}>
                <IconPlus size={14} />
                New playlist
              </button>
            }
          >
            <div className="playlist-grid">
              {playlists.map((playlist) => (
                <PlaylistCard
                  key={playlist.id}
                  playlist={playlist}
                  onOpen={() => onOpen(playlist.id)}
                  onEdit={() => onEdit(playlist)}
                  onDelete={() => onDelete(playlist)}
                  onTogglePin={() => onTogglePin(playlist)}
                  onChangeCover={() => onChangeCover(playlist)}
                  dragging={dragId === playlist.id}
                  dropTarget={dragId !== null && overId === playlist.id && dragId !== playlist.id}
                  onDragStart={(event) => handleCardDragStart(event, playlist.id)}
                  onDragEnd={handleCardDragEnd}
                  onDragOver={(event) => handleCardDragOver(event, playlist.id)}
                  onDrop={(event) => handleCardDrop(event, playlist.id)}
                  onMoveBy={(delta) => {
                    const from = playlists.findIndex((item) => item.id === playlist.id)
                    if (from >= 0) movePlaylist(playlist.id, from + delta)
                  }}
                />
              ))}
            </div>
          </CollapsibleSection>
        </>
      )}
    </main>
  )
}