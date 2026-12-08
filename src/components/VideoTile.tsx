import type { Video } from '../types'
import { formatTime } from '../lib/format'
import { Thumb } from './Thumb'
import { IconFilm, IconLink, IconList } from './Icons'

interface VideoTileProps {
  video: Video
  /** Which playlist this video belongs to, shown under the title. */
  playlistTitle: string
  /** 0-100. Draws a resume bar when the video is part-way through. */
  percent?: number
  onOpen: () => void
}

/** Compact video card used by the dashboard rails. */
export function VideoTile({ video, playlistTitle, percent, onOpen }: VideoTileProps) {
  const duration = video.durationSeconds
  const showProgress = percent !== undefined && percent > 1 && percent < 99.5

  return (
    <button
      type="button"
      className="v-tile"
      onClick={onOpen}
      aria-label={`Play ${video.title} from ${playlistTitle}`}
    >
      <span className="v-tile__thumb">
        {video.kind === 'youtube' ? (
          <Thumb youtubeId={video.youtubeId} alt="" quality="mq" />
        ) : video.kind === 'youtube-playlist' ? (
          <span className="v-tile__thumb-playlist" aria-hidden="true">
            <IconList size={18} />
          </span>
        ) : video.kind === 'url' ? (
          <span className="v-tile__thumb-playlist" aria-hidden="true">
            <IconLink size={18} />
          </span>
        ) : (
          <span className="v-tile__thumb-local" aria-hidden="true">
            <IconFilm size={18} />
          </span>
        )}

        {duration ? <span className="v-tile__dur">{formatTime(duration)}</span> : null}

        {showProgress ? (
          <span className="v-tile__progress" aria-hidden="true">
            <span style={{ width: `${Math.min(percent, 100)}%` }} />
          </span>
        ) : null}
      </span>

      <span className="v-tile__title clamp-2">{video.title}</span>
      <span className="v-tile__meta truncate">{playlistTitle}</span>
    </button>
  )
}