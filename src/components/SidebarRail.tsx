import type { Playlist } from '../types'
import { pluralize } from '../lib/format'
import { IconChevronRight, IconFilm, IconList } from './Icons'

interface SidebarRailProps {
  playlist: Playlist
  /** Expands the queue back to full width. */
  onExpand: () => void
  onBack: () => void
}

/**
 * The collapsed form of the playlist queue.
 *
 * A drawer rather than a disappearance: the expand control stays on screen, so
 * the state is always reversible without hunting for the transport button. The
 * full sidebar is unmounted while collapsed — it holds no media element, so
 * nothing playback-related is affected.
 */
export function SidebarRail({ playlist, onExpand, onBack }: SidebarRailProps) {
  const count = playlist.videos.length

  return (
    <aside className="sidebar-rail" aria-label="Playlist queue (collapsed)">
      <button
        type="button"
        className="sidebar-rail__btn sidebar-rail__btn--expand"
        onClick={onExpand}
        aria-label="Expand the playlist queue"
        title="Expand playlist"
      >
        <IconChevronRight size={15} />
      </button>

      <button
        type="button"
        className="sidebar-rail__btn"
        onClick={onBack}
        aria-label="Back to all playlists"
        title="Back to playlists"
      >
        <IconList size={16} />
      </button>

      <span className="sidebar-rail__rule" aria-hidden="true" />

      <div className="sidebar-rail__spacer" />

      <span className="sidebar-rail__count" title={`${count} ${pluralize(count, 'video')}`}>
        {count}
      </span>

      <button
        type="button"
        className="sidebar-rail__btn sidebar-rail__btn--label"
        onClick={onExpand}
        title={playlist.title}
        aria-label={`Expand the queue for ${playlist.title}`}
      >
        <IconFilm size={14} />
        <span className="sidebar-rail__label truncate">{playlist.title}</span>
      </button>
    </aside>
  )
}