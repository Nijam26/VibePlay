import type { Playlist, Video } from '../types'

export interface VideoHit {
  type: 'video'
  playlistId: string
  playlistTitle: string
  video: Video
  score: number
}

export interface PlaylistHit {
  type: 'playlist'
  playlist: Playlist
  score: number
}

export interface SearchResults {
  videos: VideoHit[]
  playlists: PlaylistHit[]
}

const EMPTY: SearchResults = { videos: [], playlists: [] }

/** Reward a prefix match over a match buried in the middle of a field. */
function fieldScore(text: string | null | undefined, needle: string, weight: number): number {
  if (!text) return 0
  const haystack = text.toLowerCase()
  if (!haystack.includes(needle)) return 0
  return haystack.startsWith(needle) ? weight * 2 : weight
}

/**
 * Searches local content only — playlist names and descriptions, video titles
 * and channel names. Never touches the network.
 *
 * Matching is a case-insensitive substring test with weighted scoring, which is
 * fast enough to run on every keystroke without debouncing and is predictable in
 * a way fuzzy matching is not.
 */
export function searchLibrary(
  playlists: Playlist[],
  rawQuery: string,
  limit = 24,
): SearchResults {
  const needle = rawQuery.trim().toLowerCase()
  if (needle.length === 0) return EMPTY

  const videos: VideoHit[] = []
  const playlistHits: PlaylistHit[] = []

  for (const playlist of playlists) {
    const playlistScore =
      fieldScore(playlist.title, needle, 8) + fieldScore(playlist.description, needle, 2)
    if (playlistScore > 0) {
      playlistHits.push({ type: 'playlist', playlist, score: playlistScore })
    }

    for (const video of playlist.videos) {
      const score =
        fieldScore(video.title, needle, 10) +
        (video.kind === 'youtube' ? fieldScore(video.channelTitle, needle, 4) : 0)
      if (score > 0) {
        videos.push({
          type: 'video',
          playlistId: playlist.id,
          playlistTitle: playlist.title,
          video,
          score,
        })
      }
    }
  }

  videos.sort((a, b) => b.score - a.score || a.video.title.localeCompare(b.video.title))
  playlistHits.sort(
    (a, b) => b.score - a.score || a.playlist.title.localeCompare(b.playlist.title),
  )

  return {
    videos: videos.slice(0, limit),
    playlists: playlistHits.slice(0, Math.max(6, Math.floor(limit / 3))),
  }
}