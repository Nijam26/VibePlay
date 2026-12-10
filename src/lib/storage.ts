/**
 * localStorage persistence.
 *
 * Everything read back from storage is treated as untrusted: a user can edit it
 * by hand, and an older version of the app may have written it. Every value is
 * therefore run through a sanitiser that drops anything malformed rather than
 * letting a bad shape crash the UI.
 */

import { normalizeHex } from './color'
import type {
  Bookmark,
  HistoryEntry,
  HistoryMap,
  Library,
  NotesMap,
  Playlist,
  PlaylistItem,
  ProgressEntry,
  ProgressMap,
  RepeatMode,
  Video,
  VideoNotes,
} from '../types'

const ROOT = 'vibeplay'

/** Namespace used before the app was renamed. Migrated on first load. */
const LEGACY_ROOT = 'loop.playlists'

export const STORAGE_KEYS = {
  library: `${ROOT}.library.v1`,
  progress: `${ROOT}.progress.v1`,
  preferences: `${ROOT}.prefs.v1`,
  history: `${ROOT}.history.v1`,
  notes: `${ROOT}.notes.v1`,
} as const

const LEGACY_KEYS = {
  library: `${LEGACY_ROOT}.library.v1`,
  progress: `${LEGACY_ROOT}.progress.v1`,
  preferences: `${LEGACY_ROOT}.prefs.v1`,
  history: `${LEGACY_ROOT}.history.v1`,
  notes: `${LEGACY_ROOT}.notes.v1`,
} as const

/**
 * Copies any data written under the pre-rename namespace to the current one.
 *
 * Renaming a storage namespace naively would orphan an existing library and the
 * app would look empty, so this runs once at startup before anything reads
 * storage. Legacy keys are left untouched as a safety net.
 */
export function migrateLegacyStorage(): void {
  const pairs = [
    [LEGACY_KEYS.library, STORAGE_KEYS.library],
    [LEGACY_KEYS.progress, STORAGE_KEYS.progress],
    [LEGACY_KEYS.preferences, STORAGE_KEYS.preferences],
    [LEGACY_KEYS.history, STORAGE_KEYS.history],
    [LEGACY_KEYS.notes, STORAGE_KEYS.notes],
  ] as const

  for (const [legacy, current] of pairs) {
    try {
      if (window.localStorage.getItem(current) !== null) continue
      const previous = window.localStorage.getItem(legacy)
      if (previous !== null) window.localStorage.setItem(current, previous)
    } catch {
      /* storage unavailable — nothing to migrate */
    }
  }
}

export const LIBRARY_VERSION = 1

/* ------------------------------ preferences ------------------------------ */

export type ThemeName = 'dark' | 'amoled' | 'midnight' | 'slate' | 'light'

const THEME_NAMES: readonly ThemeName[] = ['dark', 'amoled', 'midnight', 'slate', 'light']

function isThemeName(value: unknown): value is ThemeName {
  return typeof value === 'string' && (THEME_NAMES as readonly string[]).includes(value)
}
export type AccentName = 'purple' | 'blue' | 'green' | 'amber'
export type DensityName = 'comfortable' | 'compact'

/** Dashboard sections that can be collapsed by the user. */
export type SectionId = 'collections' | 'playlists'

export const SECTION_IDS: readonly SectionId[] = ['collections', 'playlists']

function isSectionId(value: unknown): value is SectionId {
  return typeof value === 'string' && (SECTION_IDS as readonly string[]).includes(value)
}

/** Accepts only a real hex colour, normalised to #rrggbb. */
function sanitizeColor(value: unknown): string | null {
  if (typeof value !== 'string') return null
  return normalizeHex(value)
}

export interface Preferences {
  repeat: RepeatMode
  shuffle: boolean
  /** Playlist queue hidden in the player view, to reclaim the space. */
  sidebarCollapsed: boolean
  /** Where the floating player was last dragged, in viewport pixels. */
  miniPlayerPosition: { x: number; y: number } | null
  /** Advance to the next video when one finishes. */
  autoplayNext: boolean
  /** Resume videos where you left off, and record progress at all. */
  rememberPosition: boolean
  theme: ThemeName
  accent: AccentName
  density: DensityName
  /** Custom accent colour, overriding the preset. Null uses the preset. */
  customAccent: string | null
  /** Custom background colour, overriding the theme's base. Null uses the theme. */
  customBase: string | null
  /**
   * YouTube Data API key for in-app search. Supplied by the user and kept in
   * localStorage rather than the bundle, so it is never shipped to anyone else.
   */
  youtubeApiKey: string | null
  /** Dashboard sections the user has collapsed. Everything else is expanded. */
  collapsedSections: SectionId[]
}

export const DEFAULT_PREFERENCES: Preferences = {
  repeat: 'off',
  shuffle: false,
  sidebarCollapsed: false,
  miniPlayerPosition: null,
  autoplayNext: true,
  rememberPosition: true,
  theme: 'dark',
  accent: 'purple',
  density: 'comfortable',
  customAccent: null,
  customBase: null,
  youtubeApiKey: null,
  collapsedSections: [],
}

function sanitizePosition(raw: unknown): { x: number; y: number } | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  const x = asPositionValue(record.x)
  const y = asPositionValue(record.y)
  if (x === null || y === null) return null
  return { x, y }
}

function asPositionValue(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  // Reject absurd values from a hand-edited or corrupt file.
  if (value < -10_000 || value > 40_000) return null
  return value
}

export function sanitizePreferences(raw: unknown): Preferences {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PREFERENCES }
  const record = raw as Record<string, unknown>
  const repeat = record.repeat
  const theme = record.theme
  const accent = record.accent
  const density = record.density

  return {
    repeat: repeat === 'all' || repeat === 'one' ? repeat : 'off',
    shuffle: record.shuffle === true,
    sidebarCollapsed: record.sidebarCollapsed === true,
    miniPlayerPosition: sanitizePosition(record.miniPlayerPosition),
    // Anything missing or invalid falls back to the safe default rather than
    // guessing — imported or hand-edited settings must never crash the UI.
    autoplayNext: record.autoplayNext !== false,
    rememberPosition: record.rememberPosition !== false,
    theme: isThemeName(theme) ? theme : 'dark',
    accent:
      accent === 'blue' || accent === 'green' || accent === 'amber' ? accent : 'purple',
    density: density === 'compact' ? 'compact' : 'comfortable',
    // A malformed colour falls back to the preset rather than blanking the UI.
    customAccent: sanitizeColor(record.customAccent),
    customBase: sanitizeColor(record.customBase),
    // API keys are long base64-ish tokens; trim and cap rather than validate.
    youtubeApiKey: asString(record.youtubeApiKey).trim().slice(0, 200) || null,
    collapsedSections: Array.isArray(record.collapsedSections)
      ? Array.from(new Set(record.collapsedSections.filter(isSectionId)))
      : [],
  }
}

export function loadPreferences(): Preferences {
  return sanitizePreferences(readJson(STORAGE_KEYS.preferences))
}

/**
 * Merges a patch onto the stored preferences.
 *
 * Preferences are written from more than one place (playback owns repeat and
 * shuffle, the player view owns the sidebar flag). Writing whole objects would
 * make each writer clobber the other's fields, so writes are always partial.
 */
export function savePreferences(patch: Partial<Preferences>): boolean {
  const merged = { ...loadPreferences(), ...patch }
  return writeJson(STORAGE_KEYS.preferences, merged)
}

/* ------------------------------- primitives ------------------------------- */

const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/
/** YouTube playlist ids are longer than video ids and always a `list=` value. */
const PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{12,60}$/
/** Local videos are keyed for progress by their own `vid_<uuid>` id. */
const LOCAL_PROGRESS_KEY_RE = /^vid_[A-Za-z0-9_-]{1,64}$/

/**
 * Progress is keyed by YouTube id, by a local video's own id, or by a prefixed
 * YouTube playlist id (`ytpl:<list>`), which can never look like a video id.
 */
const PLAYLIST_PROGRESS_KEY_RE = /^ytpl:[A-Za-z0-9_-]{12,60}$/

export function isProgressKey(key: string): boolean {
  return (
    YOUTUBE_ID_RE.test(key) ||
    LOCAL_PROGRESS_KEY_RE.test(key) ||
    PLAYLIST_PROGRESS_KEY_RE.test(key)
  )
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function asTimestamp(value: unknown, fallback: number): number {
  const n = asFiniteNumber(value)
  return n !== null && n > 0 ? n : fallback
}

function asId(value: unknown, prefix: string): string | null {
  const s = asString(value).trim()
  return s.length > 0 ? s : `${prefix}_${Math.random().toString(36).slice(2, 11)}`
}

/* ------------------------------- sanitisers ------------------------------- */

function sanitizeVideo(raw: unknown): Video | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>

  const id = asId(record.id, 'vid')
  if (!id) return null

  const common = {
    id,
    title: asString(record.title).trim() || 'Untitled video',
    durationSeconds: asFiniteNumber(record.durationSeconds),
    addedAt: asTimestamp(record.addedAt, Date.now()),
    isFavorite: record.isFavorite === true,
  }

  // A direct media link. Only http(s) survives, for the same reason covers do.
  if (record.kind === 'url') {
    const url = sanitizeImageUrl(record.url)
    if (!url) return null
    return { ...common, kind: 'url', url }
  }

  // Anything written before local videos existed has no `kind` and is YouTube.
  if (record.kind === 'local') {
    const fileName = asString(record.fileName).trim()
    if (!fileName) return null
    return {
      ...common,
      kind: 'local',
      fileName,
      sizeBytes: asFiniteNumber(record.sizeBytes) ?? 0,
      mimeType: asString(record.mimeType).trim() || 'video/*',
    }
  }

  const playlistId = asString(record.youtubePlaylistId).trim()
  if (PLAYLIST_ID_RE.test(playlistId)) {
    // Items are the embed's own report of the list order; ids are validated and
    // duplicates dropped so a hand-edited file cannot produce a broken row list.
    const rawItems = Array.isArray(record.items) ? record.items : []
    const seen = new Set<string>()
    const items: PlaylistItem[] = []
    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object') continue
      const item = raw as Record<string, unknown>
      const videoId = asString(item.videoId).trim()
      if (!YOUTUBE_ID_RE.test(videoId) || seen.has(videoId)) continue
      seen.add(videoId)
      const title = asString(item.title).trim()
      items.push({ videoId, title: title || null })
    }
    return { ...common, kind: 'youtube-playlist', youtubePlaylistId: playlistId, items }
  }

  const youtubeId = asString(record.youtubeId).trim()
  if (!YOUTUBE_ID_RE.test(youtubeId)) return null

  const channel = asString(record.channelTitle).trim()

  return {
    ...common,
    kind: 'youtube',
    youtubeId,
    channelTitle: channel || null,
  }
}

/**
 * Accepts only real web URLs for a cover image.
 *
 * A `javascript:` or `data:` URL here would be rendered as an `<img src>`, so
 * anything that is not plain http(s) is dropped rather than stored.
 */
function sanitizeImageUrl(raw: unknown): string | null {
  const value = asString(raw).trim()
  if (!value) return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.toString().slice(0, 2048)
  } catch {
    return null
  }
}

function sanitizePlaylist(raw: unknown): Playlist | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>

  const id = asId(record.id, 'pl')
  if (!id) return null

  const rawVideos = Array.isArray(record.videos) ? record.videos : []
  const videos = rawVideos
    .map(sanitizeVideo)
    .filter((video): video is Video => video !== null)

  const createdAt = asTimestamp(record.createdAt, Date.now())

  return {
    id,
    title: asString(record.title).trim() || 'Untitled playlist',
    description: asString(record.description).trim(),
    videos,
    lastPlayedVideoId: asString(record.lastPlayedVideoId).trim() || null,
    isPinned: record.isPinned === true,
    coverVideoId: asString(record.coverVideoId).trim() || null,
    customCoverUrl: sanitizeImageUrl(record.customCoverUrl),
    createdAt,
    updatedAt: asTimestamp(record.updatedAt, createdAt),
  }
}

export function sanitizeLibrary(raw: unknown): Library {
  if (!raw || typeof raw !== 'object') return { version: LIBRARY_VERSION, playlists: [] }
  const record = raw as Record<string, unknown>

  // Tolerate a bare array, in case storage was hand-edited.
  const rawPlaylists = Array.isArray(raw)
    ? (raw as unknown[])
    : Array.isArray(record.playlists)
      ? (record.playlists as unknown[])
      : []

  const playlists = rawPlaylists
    .map(sanitizePlaylist)
    .filter((playlist): playlist is Playlist => playlist !== null)

  return { version: LIBRARY_VERSION, playlists }
}

function sanitizeProgressEntry(raw: unknown): ProgressEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>

  const seconds = asFiniteNumber(record.seconds)
  if (seconds === null || seconds < 0) return null

  return {
    seconds,
    duration: asFiniteNumber(record.duration) ?? 0,
    updatedAt: asTimestamp(record.updatedAt, Date.now()),
  }
}

export function sanitizeProgress(raw: unknown): ProgressMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: ProgressMap = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isProgressKey(key)) continue
    const entry = sanitizeProgressEntry(value)
    if (entry) out[key] = entry
  }
  return out
}

/* --------------------------------- access --------------------------------- */

/** localStorage throws in private mode / when disabled — never let it bubble. */
export function isStorageAvailable(): boolean {
  try {
    const probe = `${ROOT}.__probe`
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
    return true
  } catch {
    return false
  }
}

export function readJson(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return null
    return JSON.parse(raw) as unknown
  } catch {
    return null
  }
}

/** Returns false when the write failed (quota, disabled storage, private mode). */
export function writeJson(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

/** Wipes every key this app owns. The caller must confirm first. */
export function clearAllData(): void {
  removeKey(STORAGE_KEYS.library)
  removeKey(STORAGE_KEYS.progress)
  removeKey(STORAGE_KEYS.preferences)
  removeKey(STORAGE_KEYS.history)
  removeKey(STORAGE_KEYS.notes)
}

/* --------------------------- notes and bookmarks --------------------------- */

const MAX_NOTE_LENGTH = 4000
const MAX_BOOKMARKS = 200

function sanitizeBookmark(raw: unknown): Bookmark | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>

  const id = asString(record.id).trim()
  const seconds = asFiniteNumber(record.seconds)
  if (!id || seconds === null || seconds < 0) return null

  return {
    id,
    seconds: Math.round(seconds),
    label: asString(record.label).trim().slice(0, 120),
    createdAt: asTimestamp(record.createdAt, Date.now()),
  }
}

export function sanitizeNotes(raw: unknown): NotesMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: NotesMap = {}

  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isProgressKey(key)) continue
    if (!value || typeof value !== 'object') continue

    const record = value as Record<string, unknown>
    const note = asString(record.note).slice(0, MAX_NOTE_LENGTH)
    const rawBookmarks = Array.isArray(record.bookmarks) ? record.bookmarks : []
    const bookmarks = rawBookmarks
      .map(sanitizeBookmark)
      .filter((bookmark): bookmark is Bookmark => bookmark !== null)
      .slice(0, MAX_BOOKMARKS)

    // Drop empty records rather than accumulating keys with nothing in them.
    if (note.trim().length === 0 && bookmarks.length === 0) continue

    const entry: VideoNotes = {
      videoKey: key,
      note,
      bookmarks,
      updatedAt: asTimestamp(record.updatedAt, Date.now()),
    }
    out[key] = entry
  }

  return out
}

export function loadNotes(): NotesMap {
  return sanitizeNotes(readJson(STORAGE_KEYS.notes))
}

export function saveNotes(notes: NotesMap): boolean {
  return writeJson(STORAGE_KEYS.notes, notes)
}

/* -------------------------------- history -------------------------------- */

function sanitizeHistoryEntry(raw: unknown, key: string): HistoryEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>

  const playCount = asFiniteNumber(record.playCount)
  const watchedSeconds = asFiniteNumber(record.watchedSeconds)
  if (playCount === null || watchedSeconds === null) return null

  return {
    videoKey: key,
    playlistId: asString(record.playlistId),
    videoId: asString(record.videoId),
    title: asString(record.title).trim() || 'Untitled video',
    playCount: Math.max(0, Math.round(playCount)),
    watchedSeconds: Math.max(0, Math.round(watchedSeconds)),
    lastPlayedAt: asTimestamp(record.lastPlayedAt, Date.now()),
  }
}

export function sanitizeHistory(raw: unknown): HistoryMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: HistoryMap = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isProgressKey(key)) continue
    const entry = sanitizeHistoryEntry(value, key)
    if (entry) out[key] = entry
  }
  return out
}

export function loadHistory(): HistoryMap {
  return sanitizeHistory(readJson(STORAGE_KEYS.history))
}

export function saveHistory(history: HistoryMap): boolean {
  return writeJson(STORAGE_KEYS.history, history)
}

export function loadLibrary(): Library {
  return sanitizeLibrary(readJson(STORAGE_KEYS.library))
}

export function saveLibrary(library: Library): boolean {
  return writeJson(STORAGE_KEYS.library, library)
}

export function loadProgress(): ProgressMap {
  return sanitizeProgress(readJson(STORAGE_KEYS.progress))
}

export function saveProgress(progress: ProgressMap): boolean {
  return writeJson(STORAGE_KEYS.progress, progress)
}
