/**
 * Session-only registry of local video files.
 *
 * A `File` cannot be serialised into localStorage, so local videos only persist
 * their metadata. The actual file lives here, in memory, for the lifetime of the
 * tab: the playlist keeps listing the video after a reload, but asks you to
 * reconnect the file before it can play.
 */

import type { LocalVideo } from '../types'
import { createId } from './id'
import { titleFromFileName } from './video'

interface Attachment {
  file: File
  url: string
}

const attachments = new Map<string, Attachment>()
const listeners = new Set<() => void>()
let revision = 0

function emit(): void {
  revision += 1
  for (const listener of listeners) listener()
}

/* ------------------------------ subscription ------------------------------ */

/** Lets React re-render when a file is attached or dropped. */
export function subscribeLocalMedia(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getLocalMediaRevision(): number {
  return revision
}

/* --------------------------------- access --------------------------------- */

export function localUrlFor(videoId: string): string | null {
  return attachments.get(videoId)?.url ?? null
}

export function hasLocalFile(videoId: string): boolean {
  return attachments.has(videoId)
}

/** Creates an object URL for the file and registers it. Returns the URL. */
export function attachLocalFile(videoId: string, file: File): string {
  detachLocalFile(videoId)
  const url = URL.createObjectURL(file)
  attachments.set(videoId, { file, url })
  emit()
  return url
}

export function detachLocalFile(videoId: string): void {
  const existing = attachments.get(videoId)
  if (!existing) return
  URL.revokeObjectURL(existing.url)
  attachments.delete(videoId)
  emit()
}

/** Releases every object URL. Object URLs are leaked for the tab's lifetime otherwise. */
export function detachAllLocalFiles(): void {
  for (const attachment of attachments.values()) URL.revokeObjectURL(attachment.url)
  attachments.clear()
  emit()
}

/* -------------------------------- matching -------------------------------- */

/**
 * Whether a picked file is the same file a local video was created from.
 * Some platforms report size 0, so size is only enforced when it is known.
 */
export function fileMatchesVideo(
  file: File,
  video: { fileName: string; sizeBytes: number },
): boolean {
  if (file.name !== video.fileName) return false
  return video.sizeBytes === 0 || file.size === video.sizeBytes
}

/* ---------------------------- creating entries ---------------------------- */

const VIDEO_EXTENSIONS = new Set([
  'mp4',
  'm4v',
  'webm',
  'mkv',
  'mov',
  'avi',
  'ogv',
  'ogg',
  'flv',
  'wmv',
  'mpg',
  'mpeg',
  '3gp',
  'ts',
  'm2ts',
])

/**
 * Browsers often report an empty MIME type for containers they do not play
 * natively (mkv, avi), so the extension is the more reliable signal for whether
 * a dropped file is worth accepting.
 */
export function isLikelyVideoFile(file: File): boolean {
  if (file.type.startsWith('video/')) return true
  const match = /\.([a-z0-9]+)$/i.exec(file.name)
  return match ? VIDEO_EXTENSIONS.has(match[1].toLowerCase()) : false
}

const EXTENSION_MIME: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  ogv: 'video/ogg',
  ogg: 'video/ogg',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
  avi: 'video/x-msvideo',
  flv: 'video/x-flv',
  wmv: 'video/x-ms-wmv',
}

let probe: HTMLVideoElement | null = null

/**
 * Whether this browser can actually decode the file.
 *
 * `isLikelyVideoFile` only says "this looks like a video"; a `.mkv` or `.avi` is
 * a video the browser may still refuse, which shows up as the player doing
 * nothing. Asking the engine directly lets the dialog warn before that happens.
 * Returns true when the browser expresses no opinion, so nothing is blocked on a
 * guess.
 */
export function canPlayLocalFile(file: File): boolean {
  if (typeof document === 'undefined') return true
  probe ??= document.createElement('video')
  const match = /\.([a-z0-9]+)$/i.exec(file.name)
  const type = file.type || (match ? (EXTENSION_MIME[match[1].toLowerCase()] ?? '') : '')
  if (!type) return true
  const verdict = probe.canPlayType(type)
  // "" means unsupported; "maybe" is honoured because it often plays anyway.
  return verdict !== ''
}

export interface PendingLocalVideo {
  video: LocalVideo
  file: File
}

/** Builds the library records for a set of files, without attaching them yet. */
export function buildLocalVideos(
  files: File[],
  addedAtBase = Date.now(),
): PendingLocalVideo[] {
  return files.map((file, index) => ({
    video: {
      id: createId('vid'),
      kind: 'local',
      title: titleFromFileName(file.name),
      fileName: file.name,
      sizeBytes: file.size,
      mimeType: file.type || 'video/*',
      durationSeconds: null,
      addedAt: addedAtBase + index,
      isFavorite: false,
    },
    file,
  }))
}

/** Links the built records to their files for this session. */
export function attachLocalVideos(pending: PendingLocalVideo[]): void {
  for (const entry of pending) attachLocalFile(entry.video.id, entry.file)
}
