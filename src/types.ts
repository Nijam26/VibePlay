/**
 * Core domain types. Everything in the app is derived from these shapes, and
 * everything persisted to localStorage is validated back into them on load.
 */

export type VideoKind = 'youtube' | 'youtube-playlist' | 'url' | 'local'

/**
 * `off` stops at the end of a playlist, `all` loops back to the first video,
 * `one` replays the current video.
 */
export type RepeatMode = 'off' | 'all' | 'one'

interface VideoCommon {
  /** Stable local id. Also the progress key for local videos. */
  id: string
  title: string
  /** Seconds. Null until playback has revealed the real duration. */
  durationSeconds: number | null
  addedAt: number
  isFavorite: boolean
}

export interface YouTubeVideo extends VideoCommon {
  kind: 'youtube'
  /** The 11-character YouTube video id. Also the progress key. */
  youtubeId: string
  channelTitle: string | null
}

/** One entry inside a YouTube playlist, once the embed has revealed its list. */
export interface PlaylistItem {
  videoId: string
  /** Fetched lazily via oEmbed; null until it arrives. */
  title: string | null
}

/**
 * A whole YouTube playlist, played through the embed.
 *
 * The list is read from the embed itself (`getPlaylist()`), which is the only
 * way a browser can learn a playlist's contents without an API key. `items` is
 * empty until a playlist has been loaded at least once.
 */
export interface YouTubePlaylistVideo extends VideoCommon {
  kind: 'youtube-playlist'
  /** The `list=` id, e.g. "PL...". Also the progress key. */
  youtubePlaylistId: string
  /** Videos in playlist order, as reported by the embed. */
  items: PlaylistItem[]
}

/**
 * A direct link to a video file on the web, e.g. `https://host/clip.mp4`.
 *
 * The browser streams it in the native <video> element, exactly like a local
 * file. Only a direct file works: a page URL from Facebook, Instagram or TikTok
 * embeds a player rather than serving a file, and cannot be played this way.
 */
export interface UrlVideo extends VideoCommon {
  kind: 'url'
  /** The media file URL. Also used for the row's host label. */
  url: string
}

/**
 * A video file from this computer.
 *
 * Only metadata is persisted — a File cannot be stored in localStorage. The
 * file itself lives in the in-memory registry in `lib/localMedia.ts` for the
 * lifetime of the tab, so after a reload these entries ask to be reconnected.
 */
export interface LocalVideo extends VideoCommon {
  kind: 'local'
  /** Original file name; used to match the file again when reconnecting. */
  fileName: string
  sizeBytes: number
  mimeType: string
}

export type Video = YouTubeVideo | YouTubePlaylistVideo | UrlVideo | LocalVideo

export interface Playlist {
  id: string
  title: string
  description: string
  videos: Video[]
  /** Last video selected in this playlist, so reopening resumes where you were. */
  lastPlayedVideoId: string | null
  isPinned: boolean
  /** Video whose thumbnail is used as the cover. Null means the first video. */
  coverVideoId: string | null
  /** Custom cover image URL. Takes precedence over coverVideoId when set. */
  customCoverUrl: string | null
  createdAt: number
  updatedAt: number
}

export interface Library {
  version: number
  playlists: Playlist[]
}

/** Playback position, keyed by YouTube id or by a local video's own id. */
export interface ProgressEntry {
  seconds: number
  duration: number
  updatedAt: number
}

export type ProgressMap = Record<string, ProgressEntry>

/**
 * One row of locally recorded watch history, keyed by progress key so the same
 * YouTube video aggregates across playlists.
 *
 * `watchedSeconds` is time the app actually observed the player's clock advance.
 * It is not YouTube's own watch time and must never be presented as such.
 */
export interface HistoryEntry {
  videoKey: string
  playlistId: string
  videoId: string
  title: string
  playCount: number
  watchedSeconds: number
  lastPlayedAt: number
}

export type HistoryMap = Record<string, HistoryEntry>

/** A saved timestamp within one video. */
export interface Bookmark {
  id: string
  /** Seconds into the video. */
  seconds: number
  label: string
  createdAt: number
}

/** Notes and bookmarks for one video, keyed by progress key so they follow it. */
export interface VideoNotes {
  videoKey: string
  note: string
  bookmarks: Bookmark[]
  updatedAt: number
}

export type NotesMap = Record<string, VideoNotes>

/** Outcome of trying to resolve one pasted line into a YouTube video. */
export type ResolveStatus = 'ok' | 'duplicate' | 'invalid'
