/**
 * YouTube search via the official Data API v3.
 *
 * Why a key is required: youtube.com's own search page sends no CORS headers, so
 * a browser cannot read its results, and scraping it would breach YouTube's
 * terms. The Data API is the supported route and does allow browser calls — but
 * it authenticates with an API key, which the user supplies and which is stored
 * locally rather than baked into the bundle.
 *
 * Quota: each search costs 100 units against a default 10,000/day, so roughly
 * 100 searches per day.
 */

const ENDPOINT = 'https://www.googleapis.com/youtube/v3/search'

export interface SearchResult {
  videoId: string
  title: string
  channelTitle: string | null
  thumbnailUrl: string | null
}

export type SearchOutcome =
  | { ok: true; results: SearchResult[] }
  | { ok: false; error: string }

interface ApiItem {
  id?: { videoId?: unknown }
  snippet?: {
    title?: unknown
    channelTitle?: unknown
    thumbnails?: Record<string, { url?: unknown }>
  }
}

interface ApiResponse {
  items?: unknown
  error?: { message?: unknown; errors?: Array<{ reason?: unknown }> }
}

function pickThumbnail(snippet: ApiItem['snippet']): string | null {
  const thumbs = snippet?.thumbnails
  if (!thumbs) return null
  for (const key of ['medium', 'high', 'default']) {
    const url = thumbs[key]?.url
    if (typeof url === 'string' && url.startsWith('https://')) return url
  }
  return null
}

/** Turns an API error into something a person can act on. */
function describeFailure(status: number, payload: ApiResponse | null): string {
  const reason = payload?.error?.errors?.[0]?.reason
  if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded') {
    return 'The daily search quota is used up. It resets at midnight Pacific time.'
  }
  if (reason === 'keyInvalid' || status === 400) {
    return 'That API key was rejected. Check it in Settings — it must be a YouTube Data API v3 key.'
  }
  if (reason === 'accessNotConfigured') {
    return 'The key exists but the YouTube Data API v3 is not enabled for it in Google Cloud.'
  }
  if (status === 403) {
    return 'YouTube refused the request. The key may be restricted, or its quota is exhausted.'
  }
  const message = payload?.error?.message
  if (typeof message === 'string' && message.trim()) return message.trim()
  return `Search failed (HTTP ${status}).`
}

export async function searchYouTube(
  query: string,
  apiKey: string,
  maxResults = 12,
  signal?: AbortSignal,
): Promise<SearchOutcome> {
  const trimmed = query.trim()
  if (!trimmed) return { ok: false, error: 'Type something to search for.' }

  const url =
    `${ENDPOINT}?part=snippet&type=video&maxResults=${maxResults}` +
    `&q=${encodeURIComponent(trimmed)}&key=${encodeURIComponent(apiKey)}`

  let response: Response
  try {
    response = await fetch(url, { signal })
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') return { ok: false, error: 'Search cancelled.' }
    return { ok: false, error: 'Could not reach YouTube. Check your connection.' }
  }

  let payload: ApiResponse | null = null
  try {
    payload = (await response.json()) as ApiResponse
  } catch {
    payload = null
  }

  if (!response.ok) return { ok: false, error: describeFailure(response.status, payload) }

  const items = Array.isArray(payload?.items) ? (payload.items as ApiItem[]) : []
  const results: SearchResult[] = []
  const seen = new Set<string>()

  for (const item of items) {
    const id = item.id?.videoId
    if (typeof id !== 'string' || seen.has(id)) continue
    const title = typeof item.snippet?.title === 'string' ? item.snippet.title.trim() : ''
    if (!title) continue
    seen.add(id)
    const channel = item.snippet?.channelTitle
    results.push({
      videoId: id,
      title,
      channelTitle: typeof channel === 'string' && channel.trim() ? channel.trim() : null,
      thumbnailUrl: pickThumbnail(item.snippet),
    })
  }

  if (results.length === 0) {
    return { ok: false, error: `No videos found for “${trimmed}”.` }
  }
  return { ok: true, results }
}
