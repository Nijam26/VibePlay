import type {
  LocalVideo,
  RepeatMode,
  Video,
  YouTubePlaylistVideo,
  YouTubeVideo,
} from '../types'

/** Button text for each repeat mode. `title` describes what a click does next. */
export const REPEAT_LABELS: Record<RepeatMode, { label: string; title: string }> = {
  off: { label: 'Repeat is off', title: 'Repeat off — click to repeat the whole playlist' },
  all: { label: 'Repeating the whole playlist', title: 'Repeat all — click to repeat one video' },
  one: { label: 'Repeating this video', title: 'Repeat one — click to turn repeat off' },
}

/** off -> all -> one -> off */
export function nextRepeatMode(mode: RepeatMode): RepeatMode {
  if (mode === 'off') return 'all'
  if (mode === 'all') return 'one'
  return 'off'
}

/**
 * Key used for saved playback progress.
 *
 * YouTube videos are keyed by their YouTube id, so the same video shares one
 * position across every playlist it appears in. Local videos have no such
 * global identity, so they use their own local id.
 */
export function progressKey(video: Video): string {
  if (video.kind === 'youtube') return video.youtubeId
  // Prefixed so a playlist id can never collide with a video id.
  if (video.kind === 'youtube-playlist') return `ytpl:${video.youtubePlaylistId}`
  // A remote file and a local file both use their own id: there is no global
  // identity for either, and the id is what the sanitiser already validates.
  return video.id
}

export function isYouTube(video: Video): video is YouTubeVideo {
  return video.kind === 'youtube'
}

export function isYouTubePlaylist(video: Video): video is YouTubePlaylistVideo {
  return video.kind === 'youtube-playlist'
}

/** True for both YouTube shapes — a video or a whole playlist. */
export function isYouTubeFamily(video: Video): video is YouTubeVideo | YouTubePlaylistVideo {
  return video.kind === 'youtube' || video.kind === 'youtube-playlist'
}

export function isLocal(video: Video): video is LocalVideo {
  return video.kind === 'local'
}

/** True for anything played by the native <video> element. */
export function usesNativeVideo(video: Video): boolean {
  return video.kind === 'local' || video.kind === 'url'
}

/** "https://cdn.example.com/a/b.mp4" -> "cdn.example.com" */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** Human-readable byte size, e.g. "1.4 GB". */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return ''
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** exponent
  const digits = value >= 100 || exponent === 0 ? 0 : 1
  return `${value.toFixed(digits)} ${units[exponent]}`
}

/** "Lecture 04.mp4" -> "Lecture 04" */
export function titleFromFileName(fileName: string): string {
  const withoutExtension = fileName.replace(/\.[^./\\]+$/, '')
  const cleaned = withoutExtension.replace(/[._]+/g, ' ').replace(/\s+/g, ' ').trim()
  return cleaned || fileName
}
