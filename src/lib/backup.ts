/**
 * Export and import of the whole application state as a JSON file.
 *
 * The file is a small envelope so a future format change can be detected.
 * Import accepts either the envelope or a bare library object, and every part is
 * run back through the storage sanitisers, so a hand-edited or truncated file
 * degrades instead of crashing.
 */

import type { HistoryMap, Library, NotesMap } from '../types'
import {
  LIBRARY_VERSION,
  sanitizeHistory,
  sanitizeLibrary,
  sanitizeNotes,
  sanitizePreferences,
} from './storage'
import type { Preferences } from './storage'

export const BACKUP_FORMAT = 'vibeplay'
/** Exports made before the rename still carry this format string. */
const LEGACY_BACKUP_FORMAT = 'loop-playlists'
/** Highest backup envelope version this build understands. */
export const BACKUP_VERSION = LIBRARY_VERSION

/** Everything the app persists, in one object. */
export interface BackupSnapshot {
  library: Library
  settings: Preferences
  notes: NotesMap
  history: HistoryMap
}

export interface BackupFile {
  format: string
  version: number
  exportedAt: string
  library: Library
  settings: Preferences
  notes: NotesMap
  history: HistoryMap
}

/** Everything parsed out of a file. The extras are optional: older exports omit them. */
export interface ParsedBackup {
  library: Library
  settings: Preferences | null
  notes: NotesMap | null
  history: HistoryMap | null
}

export function buildBackup(snapshot: BackupSnapshot): BackupFile {
  return {
    format: BACKUP_FORMAT,
    version: LIBRARY_VERSION,
    exportedAt: new Date().toISOString(),
    library: snapshot.library,
    settings: snapshot.settings,
    notes: snapshot.notes,
    history: snapshot.history,
  }
}

export function serializeBackup(snapshot: BackupSnapshot): string {
  return JSON.stringify(buildBackup(snapshot), null, 2)
}

export interface BackupSummary {
  playlists: number
  videos: number
  localVideos: number
  notes: number
  bookmarks: number
  historyEntries: number
  includesSettings: boolean
}

export function summarize(data: ParsedBackup): BackupSummary {
  let videos = 0
  let localVideos = 0
  for (const playlist of data.library.playlists) {
    videos += playlist.videos.length
    for (const video of playlist.videos) if (video.kind === 'local') localVideos += 1
  }

  const notes = data.notes ? Object.values(data.notes) : []
  return {
    playlists: data.library.playlists.length,
    videos,
    localVideos,
    notes: notes.filter((entry) => entry.note.trim().length > 0).length,
    bookmarks: notes.reduce((sum, entry) => sum + entry.bookmarks.length, 0),
    historyEntries: data.history ? Object.keys(data.history).length : 0,
    includesSettings: data.settings !== null,
  }
}

export type ParseResult = { ok: true; data: ParsedBackup } | { ok: false; error: string }

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function hasKeys(value: unknown): boolean {
  const record = asRecord(value)
  return record !== null && Object.keys(record).length > 0
}

/** Tolerant of both the backup envelope and a bare library object. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text) as unknown
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' }
  }

  const envelope = asRecord(raw)
  const isWrapped = envelope !== null && 'library' in envelope
  let libraryPayload: unknown = raw
  let settings: Preferences | null = null
  let notes: NotesMap | null = null
  let history: HistoryMap | null = null

  if (envelope && isWrapped) {
    // Reject a file we can prove is not ours, rather than importing junk that
    // happens to contain a "library" key.
    if (
      typeof envelope.format === 'string' &&
      envelope.format !== BACKUP_FORMAT &&
      envelope.format !== LEGACY_BACKUP_FORMAT
    ) {
      return { ok: false, error: 'That file was not exported by VibePlay.' }
    }

    // A newer format may carry fields this build would silently drop, which on a
    // Replace import would look like data loss. Refuse it and say why.
    if (
      typeof envelope.version === 'number' &&
      Number.isFinite(envelope.version) &&
      envelope.version > BACKUP_VERSION
    ) {
      return {
        ok: false,
        error: `That backup uses format v${envelope.version}, but this build only understands v${BACKUP_VERSION}. Update VibePlay before importing it.`,
      }
    }

    libraryPayload = envelope.library
    if (hasKeys(envelope.settings)) settings = sanitizePreferences(envelope.settings)
    if (hasKeys(envelope.notes)) notes = sanitizeNotes(envelope.notes)
    if (hasKeys(envelope.history)) history = sanitizeHistory(envelope.history)
  }

  const library = sanitizeLibrary(libraryPayload)
  if (library.playlists.length === 0) {
    return { ok: false, error: 'No playlists were found in that file.' }
  }

  return { ok: true, data: { library, settings, notes, history } }
}

/** Triggers a download of the whole app state as a .json file. */
export function downloadBackup(snapshot: BackupSnapshot): void {
  const blob = new Blob([serializeBackup(snapshot)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `vibeplay-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Give the download a moment to start before releasing the URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Adds playlists from `incoming` that are not already present, matched by id.
 * Re-importing the same file therefore adds nothing.
 */
export function mergeLibraries(
  current: Library,
  incoming: Library,
): { library: Library; added: number; skipped: number } {
  const existing = new Set(current.playlists.map((playlist) => playlist.id))
  const fresh = incoming.playlists.filter((playlist) => !existing.has(playlist.id))
  return {
    library:
      fresh.length === 0
        ? current
        : { version: LIBRARY_VERSION, playlists: [...fresh, ...current.playlists] },
    added: fresh.length,
    skipped: incoming.playlists.length - fresh.length,
  }
}