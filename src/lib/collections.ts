import type { HistoryMap, Playlist, ProgressMap, Video } from '../types'
import { progressKey } from './video'

export type CollectionId =
  | 'recently-added'
  | 'never-played'
  | 'in-progress'
  | 'favorites'
  | 'recently-played'

export interface CollectionDef {
  id: CollectionId
  title: string
  description: string
}

/** One video with the context needed to render and open it. */
export interface LibraryItem {
  video: Video
  playlistId: string
  playlistTitle: string
  /** 0-100, only for in-progress items. */
  percent?: number
}

export const COLLECTIONS: CollectionDef[] = [
  {
    id: 'recently-added',
    title: 'Recently added',
    description: 'Newest first, across every playlist.',
  },
  {
    id: 'never-played',
    title: 'Never played',
    description: 'Saved but not started yet.',
  },
  {
    id: 'in-progress',
    title: 'In progress',
    description: 'Started and not finished.',
  },
  {
    id: 'favorites',
    title: 'Favorites',
    description: 'Everything you starred.',
  },
  {
    id: 'recently-played',
    title: 'Recently played',
    description: 'From your local play history.',
  },
]

/**
 * The two collections surfaced on the dashboard, as stat cards rather than their
 * own section. The other views still exist and their pages still resolve.
 */
export const DASHBOARD_COLLECTION_IDS = ['recently-added', 'favorites'] as const

const LIMIT = 200
/** Same window Continue Watching uses: below 3% is incidental, above 95% is done. */
const PROGRESS_FLOOR = 3
const PROGRESS_CEILING = 95

function allItems(playlists: Playlist[]): LibraryItem[] {
  const items: LibraryItem[] = []
  for (const playlist of playlists) {
    for (const video of playlist.videos) {
      items.push({ video, playlistId: playlist.id, playlistTitle: playlist.title })
    }
  }
  return items
}

/**
 * Builds a virtual collection from local data only.
 *
 * These are derived on demand and never written back, so a collection can never
 * duplicate or modify the playlists it reads from.
 */
export function collectItems(
  id: CollectionId,
  playlists: Playlist[],
  progress: ProgressMap,
  history: HistoryMap,
): LibraryItem[] {
  if (id === 'recently-added') {
    return allItems(playlists)
      .sort((a, b) => b.video.addedAt - a.video.addedAt)
      .slice(0, LIMIT)
  }

  if (id === 'favorites') {
    return allItems(playlists)
      .filter((item) => item.video.isFavorite)
      .sort((a, b) => b.video.addedAt - a.video.addedAt)
      .slice(0, LIMIT)
  }

  if (id === 'never-played') {
    return allItems(playlists)
      .filter((item) => {
        const key = progressKey(item.video)
        return history[key] === undefined && progress[key] === undefined
      })
      .sort((a, b) => b.video.addedAt - a.video.addedAt)
      .slice(0, LIMIT)
  }

  if (id === 'in-progress') {
    const items: LibraryItem[] = []
    for (const item of allItems(playlists)) {
      const entry = progress[progressKey(item.video)]
      if (!entry) continue
      const total = item.video.durationSeconds ?? entry.duration
      if (total <= 0) continue
      const percent = (entry.seconds / total) * 100
      if (percent < PROGRESS_FLOOR || percent >= PROGRESS_CEILING) continue
      items.push({ ...item, percent })
    }
    return items.sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0)).slice(0, LIMIT)
  }

  // Recently played: order comes from history, not from the playlists.
  const byKey = new Map<string, LibraryItem>()
  for (const item of allItems(playlists)) byKey.set(progressKey(item.video), item)

  const played: Array<LibraryItem & { lastPlayedAt: number }> = []
  for (const entry of Object.values(history)) {
    const item = byKey.get(entry.videoKey)
    if (!item) continue
    played.push({ ...item, lastPlayedAt: entry.lastPlayedAt })
  }
  return played
    .sort((a, b) => b.lastPlayedAt - a.lastPlayedAt)
    .slice(0, LIMIT)
}

export function collectionById(id: string): CollectionDef | null {
  return COLLECTIONS.find((collection) => collection.id === id) ?? null
}