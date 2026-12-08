/**
 * YouTube URL parsing and metadata lookup.
 *
 * The app never talks to the YouTube Data API (that would need a key and a
 * server). We only ever need the 11-character video id, which is derivable from
 * any public YouTube URL shape. Titles come from the public oEmbed endpoint and
 * degrade gracefully when it is unreachable or CORS-blocked.
 */

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/

/** Hosts that mean "this is a YouTube link". */
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'youtube-nocookie.com',
  'youtu.be',
  'yt.be',
])

const PATH_PREFIXES = new Set(['embed', 'shorts', 'live', 'v', 'e'])

function normaliseHost(host: string): string {
  return host.toLowerCase().replace(/^(www|m|music|gaming)\./, '')
}

/** True for links that point at a playlist/album rather than a single video. */
export function isPlaylistOnlyUrl(input: string): boolean {
  const url = toUrl(input)
  if (!url) return false
  if (!YOUTUBE_HOSTS.has(normaliseHost(url.hostname))) return false
  return url.searchParams.has('list') && !url.searchParams.get('v')
}

const PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{12,60}$/

/**
 * Extracts the `list=` id from any YouTube link that carries one.
 *
 * This is what lets a pasted playlist link play: the id is handed straight to the
 * embed's `loadPlaylist`, so the whole list plays without the app ever needing to
 * know its contents. Returns null for links with no usable list id.
 */
export function parsePlaylistId(input: string): string | null {
  const url = toUrl(input)
  if (!url) return null
  if (!YOUTUBE_HOSTS.has(normaliseHost(url.hostname))) return null
  const list = url.searchParams.get('list')
  if (!list) return null
  return PLAYLIST_ID_RE.test(list) ? list : null
}

export function playlistUrl(playlistId: string): string {
  return `https://www.youtube.com/playlist?list=${playlistId}`
}

function toUrl(input: string): URL | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  try {
    return new URL(trimmed)
  } catch {
    // Bare "youtube.com/watch?v=..." without a scheme.
    try {
      return new URL(`https://${trimmed}`)
    } catch {
      return null
    }
  }
}

/**
 * Accepts a bare video id or any of the common YouTube URL shapes:
 *   watch?v=, youtu.be/, /embed/, /shorts/, /live/, /v/, music.youtube.com,
 *   m.youtube.com, youtube-nocookie.com — with or without extra query params.
 * Returns null when nothing trustworthy can be extracted.
 */
export function parseVideoId(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  if (VIDEO_ID_RE.test(trimmed)) return trimmed

  const url = toUrl(trimmed)
  if (!url) return null
  if (!YOUTUBE_HOSTS.has(normaliseHost(url.hostname))) return null

  const segments = url.pathname.split('/').filter(Boolean)

  // youtu.be/<id>
  const host = normaliseHost(url.hostname)
  if (host === 'youtu.be' || host === 'yt.be') {
    const candidate = segments[0]
    return candidate && VIDEO_ID_RE.test(candidate) ? candidate : null
  }

  // /watch?v=<id>
  const v = url.searchParams.get('v')
  if (v && VIDEO_ID_RE.test(v)) return v

  // /embed/<id>, /shorts/<id>, /live/<id>, /v/<id>
  const [prefix, candidate] = segments
  if (prefix && PATH_PREFIXES.has(prefix) && candidate && VIDEO_ID_RE.test(candidate)) {
    return candidate
  }

  // Last resort: any single segment that looks like an id (e.g. /<id>).
  const lonely = segments.find((segment) => VIDEO_ID_RE.test(segment))
  return lonely ?? null
}

export function watchUrl(youtubeId: string): string {
  return `https://www.youtube.com/watch?v=${youtubeId}`
}

export function thumbnailUrl(
  youtubeId: string,
  quality: 'mq' | 'hq' | 'sd' | 'max' = 'hq',
): string {
  const file =
    quality === 'max'
      ? 'maxresdefault'
      : quality === 'sd'
        ? 'sddefault'
        : quality === 'hq'
          ? 'hqdefault'
          : 'mqdefault'
  return `https://i.ytimg.com/vi/${youtubeId}/${file}.jpg`
}

/**
 * The 320x180 thumbnail is the only size YouTube always generates for every
 * video, so it is the safe fallback when a "nicer" size is missing.
 */
export function fallbackThumbnailUrl(youtubeId: string): string {
  return thumbnailUrl(youtubeId, 'mq')
}

/** maxresdefault.jpg returns a 120x90 grey placeholder (not a 404) when absent. */
export const PLACEHOLDER_THUMB_WIDTH = 120

export interface OEmbedResult {
  title: string
  authorName: string | null
}

interface OEmbedPayload {
  title?: unknown
  author_name?: unknown
}

/**
 * Looks up a video title via YouTube's public oEmbed endpoint.
 * Returns null on network failure, CORS rejection, or timeout — callers must
 * treat the title as optional, never block on it.
 */
export async function fetchOEmbed(
  youtubeId: string,
  timeoutMs = 7000,
): Promise<OEmbedResult | null> {
  const endpoint =
    'https://www.youtube.com/oembed?format=json&url=' +
    encodeURIComponent(watchUrl(youtubeId))

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(endpoint, { signal: controller.signal })
    if (!response.ok) return null
    const payload = (await response.json()) as OEmbedPayload
    const title = typeof payload.title === 'string' ? payload.title.trim() : ''
    if (!title) return null
    const author = typeof payload.author_name === 'string' ? payload.author_name.trim() : ''
    return { title, authorName: author || null }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
