/**
 * Recognising a link that points straight at a video file.
 *
 * This is the only kind of third-party link that can be played here: the browser
 * streams it in a native <video> element, the same way it plays a file from disk.
 * A page URL from Facebook, Instagram, TikTok or Vimeo is *not* a file — it is a
 * player wrapped in an embed, which needs that service's own iframe or API and
 * cannot be extracted client-side.
 */

/** Extensions every mainstream browser can decode, or close enough to try. */
const MEDIA_EXTENSIONS = new Set([
  'mp4',
  'm4v',
  'webm',
  'ogv',
  'ogg',
  'mov',
  'mpd',
])

/**
 * Returns a normalised http(s) URL when the link looks like a direct video file.
 * Returns null for page links, relative paths, and anything not http(s).
 */
export function parseMediaUrl(input: string): string | null {
  const trimmed = input.trim()
  if (!trimmed) return null

  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null

  const match = /\.([a-z0-9]+)$/i.exec(url.pathname)
  if (!match) return null
  return MEDIA_EXTENSIONS.has(match[1].toLowerCase()) ? url.toString() : null
}

/** A readable title from the URL's last path segment. */
export function titleFromMediaUrl(input: string): string {
  try {
    const url = new URL(input)
    const last = url.pathname.split('/').filter(Boolean).pop() ?? ''
    const withoutExtension = last.replace(/\.[a-z0-9]+$/i, '')
    const cleaned = decodeURIComponent(withoutExtension)
      .replace(/[._-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    return cleaned || url.hostname
  } catch {
    return input
  }
}