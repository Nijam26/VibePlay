import { useEffect, useState } from 'react'
import {
  PLACEHOLDER_THUMB_WIDTH,
  fallbackThumbnailUrl,
  thumbnailUrl,
} from '../lib/youtube'

interface ThumbProps {
  youtubeId: string
  alt: string
  /** mq = 320x180 (always exists), hq = 480x360 (always exists, 4:3), max = 1280x720 (may not exist) */
  quality?: 'mq' | 'hq' | 'max'
  className?: string
  loading?: 'lazy' | 'eager'
}

/**
 * YouTube thumbnail with a self-healing fallback chain.
 *
 * maxresdefault.jpg is not generated for every video, and when it is missing
 * YouTube serves a 120x90 grey placeholder with HTTP 200 (not a 404), so a plain
 * onError handler is not enough — we also inspect naturalWidth on load.
 */
export function Thumb({
  youtubeId,
  alt,
  quality = 'mq',
  className,
  loading = 'lazy',
}: ThumbProps) {
  const [src, setSrc] = useState(() => thumbnailUrl(youtubeId, quality))

  useEffect(() => {
    setSrc(thumbnailUrl(youtubeId, quality))
  }, [youtubeId, quality])

  const fallback = fallbackThumbnailUrl(youtubeId)
  const alreadyFallback = src === fallback

  return (
    <img
      className={className}
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onLoad={(event) => {
        if (alreadyFallback) return
        if (event.currentTarget.naturalWidth <= PLACEHOLDER_THUMB_WIDTH) setSrc(fallback)
      }}
      onError={() => {
        if (!alreadyFallback) setSrc(fallback)
      }}
    />
  )
}
