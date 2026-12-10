import { useMemo, useState } from 'react'
import type { DragEvent as ReactDragEvent } from 'react'
import type { LocalVideo, Playlist, ProgressMap, Video } from '../types'
import { formatBytes, hostOf, progressKey } from '../lib/video'
import { hasLocalFile } from '../lib/localMedia'
import { formatCount, formatTime, formatTotal } from '../lib/format'
import { DropdownMenu } from './DropdownMenu'
import { EmptyState } from './EmptyState'
import { Thumb } from './Thumb'
import {
  IconArrowLeft,
  IconChevronLeft,
  IconClose,
  IconFilm,
  IconGrip,
  IconLink,
  IconList,
  IconPencil,
  IconPlus,
  IconQueueAdd,
  IconSearch,
  IconStar,
  IconStarFilled,
  IconTrash,
} from './Icons'

interface PlaylistSidebarProps {
  playlist: Playlist
  /** Local id of the video currently loaded in the player, if any. */
  activeVideoId: string | null
  playing: boolean
  progress: ProgressMap
  onSelect: (videoId: string) => void
  onRemove: (video: Video) => void
  /** Moves a video to a new index — used by drag and keyboard reordering. */
  onMove: (videoId: string, toIndex: number) => void
  /** Marks a video as a favorite, or clears it. */
  onToggleFavorite: (video: Video) => void
  /** Adds links or files to this playlist, from the ⋯ menu. */
  onAddVideos: () => void
  onBack: () => void
  onEdit: () => void
  onDelete: () => void
  /** Collapses the queue into the drawer rail. */
  onCollapseSidebar: () => void
  /** Videos explicitly queued to play ahead of the playlist order. */
  upNext: Video[]
  /** Index of the entry currently playing inside a YouTube playlist, or -1. */
  playlistIndex: number
  /** Jump to an entry of the loaded YouTube playlist. */
  onPlayAt: (index: number) => void
  onAddToUpNext: (video: Video) => void
  onRemoveFromUpNext: (videoId: string) => void
  onClearUpNext: () => void
}

/** Sub-line for a local video row. */
function localFileLabel(video: LocalVideo): string {
  if (!hasLocalFile(video.id)) return 'Local file — needs reconnecting'
  return video.sizeBytes > 0 ? `Local file · ${formatBytes(video.sizeBytes)}` : 'Local file'
}

export function PlaylistSidebar({
  playlist,
  activeVideoId,
  playing,
  progress,
  onSelect,
  onRemove,
  onAddVideos,
  onBack,
  onEdit,
  onDelete,
  onCollapseSidebar,
  onMove,
  onToggleFavorite,
  upNext,
  playlistIndex,
  onPlayAt,
  onAddToUpNext,
  onRemoveFromUpNext,
  onClearUpNext,
}: PlaylistSidebarProps) {
  const [dragId, setDragId] = useState<string | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)
  const [filter, setFilter] = useState('')

  /**
   * Optional filter over this playlist only. Deliberately kept as a plain text
   * box: §10 asks that filtering stay clear and optional rather than becoming a
   * control surface of its own.
   */
  const visibleVideos = useMemo(() => {
    const needle = filter.trim().toLowerCase()
    if (needle.length === 0) return playlist.videos
    return playlist.videos.filter((video) => {
      const haystack =
        video.kind === 'youtube'
          ? `${video.title} ${video.channelTitle ?? ''}`
          : video.kind === 'youtube-playlist'
            ? `${video.title} youtube playlist ${video.youtubePlaylistId}`
            : video.kind === 'url'
              ? `${video.title} ${video.url}`
              : `${video.title} ${video.fileName}`
      return haystack.toLowerCase().includes(needle)
    })
  }, [filter, playlist.videos])

  const handleDragStart = (event: ReactDragEvent<HTMLElement>, videoId: string) => {
    event.dataTransfer.effectAllowed = 'move'
    // A custom type keeps row reordering distinct from dropped files.
    event.dataTransfer.setData('application/x-loop-video', videoId)
    setDragId(videoId)
  }

  const handleDragOverItem = (event: ReactDragEvent<HTMLElement>, index: number) => {
    if (dragId === null) return
    // Required, or the browser will not allow the drop.
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setOverIndex(index)
  }

  const handleDropItem = (event: ReactDragEvent<HTMLElement>, index: number) => {
    if (dragId === null) return
    event.preventDefault()
    event.stopPropagation()
    const dragged = event.dataTransfer.getData('application/x-loop-video') || dragId
    if (dragged) onMove(dragged, index)
    setDragId(null)
    setOverIndex(null)
  }

  const handleDragEnd = () => {
    setDragId(null)
    setOverIndex(null)
  }

  const totalSeconds = playlist.videos.reduce(
    (sum, video) => sum + (video.durationSeconds ?? 0),
    0,
  )

  return (
    <aside className="studio__sidebar" aria-label="Playlist contents">
      <div className="side-head">
        <div className="side-head__row">
          <button
            type="button"
            className="btn btn--icon side-head__back"
            onClick={onBack}
            aria-label="Back to all playlists"
          >
            <IconArrowLeft size={18} />
          </button>
          <span className="side-head__spacer" />
          <button
            type="button"
            className="btn btn--icon side-head__collapse"
            onClick={onCollapseSidebar}
            aria-label="Collapse the playlist queue"
            title="Collapse playlist"
          >
            <IconChevronLeft size={18} />
          </button>
        </div>

        {/* The ⋯ sits on the title line, beside the playlist name, so it reads as
            that playlist's own menu rather than a header-wide control. */}
        <div className="side-head__title-row">
          <h1 className="side-head__title">{playlist.title}</h1>
          <DropdownMenu
            label={`Actions for ${playlist.title}`}
            triggerClassName="btn btn--icon side-head__menu"
            items={[
              {
                label: 'Add videos',
                icon: <IconPlus size={15} />,
                onSelect: onAddVideos,
              },
              { label: 'Rename / edit', icon: <IconPencil size={15} />, onSelect: onEdit },
              {
                label: 'Delete playlist',
                icon: <IconTrash size={15} />,
                onSelect: onDelete,
                tone: 'danger',
              },
            ]}
          />
        </div>

        {playlist.description ? (
          <p className="side-head__desc clamp-2">{playlist.description}</p>
        ) : null}

        <div className="side-head__meta">
          <span>{formatCount(playlist.videos.length)}</span>
          {totalSeconds > 0 ? (
            <>
              <span className="pl-card__dot" aria-hidden="true" />
              <span>{formatTotal(totalSeconds)}</span>
            </>
          ) : null}
        </div>

        {playlist.videos.length > 3 ? (
          <div className="side-filter">
            <IconSearch size={14} />
            <input
              className="side-filter__input"
              type="search"
              value={filter}
              placeholder="Filter this playlist…"
              aria-label="Filter videos in this playlist"
              spellCheck={false}
              onChange={(event) => setFilter(event.target.value)}
            />
            {filter.trim().length > 0 ? (
              <button
                type="button"
                className="side-filter__clear"
                onClick={() => setFilter('')}
                aria-label="Clear the filter"
              >
                <IconClose size={13} />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Temporary queue. Separate from the playlist and never written into it. */}
      {upNext.length > 0 ? (
        <div className="up-next">
          <div className="up-next__head">
            <span className="up-next__title">Up next</span>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onClearUpNext}
            >
              Clear
            </button>
          </div>
          <ol className="up-next__list">
            {upNext.map((video) => (
              <li key={video.id} className="up-next__item">
                <span className="up-next__name truncate">{video.title}</span>
                <button
                  type="button"
                  className="up-next__remove"
                  onClick={() => onRemoveFromUpNext(video.id)}
                  aria-label={`Remove ${video.title} from the queue`}
                  title="Remove from queue"
                >
                  <IconClose size={13} />
                </button>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <div className="video-list">
        {playlist.videos.length === 0 ? (
          <EmptyState
            bare
            icon={<IconFilm size={24} />}
            title="Nothing queued yet"
            text="Paste YouTube links or add files with the Add videos button beside the player."
          />
        ) : visibleVideos.length === 0 ? (
          <p className="video-list__none">
            No videos match “{filter.trim()}”.
            <br />
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setFilter('')}
            >
              Clear filter
            </button>
          </p>
        ) : (
          <ol>
            {visibleVideos.map((video) => {
              // Index into the FULL list, so drag and keyboard reordering still
              // move the video to the right place while a filter is active.
              const index = playlist.videos.indexOf(video)
              const isActive = video.id === activeVideoId
              const entry = progress[progressKey(video)]
              const watched = entry?.seconds ?? 0
              const knownDuration = video.durationSeconds ?? entry?.duration ?? 0
              const percent =
                knownDuration > 0 ? Math.min(100, (watched / knownDuration) * 100) : 0
              const showProgress = percent > 1 && percent < 99.5

              return (
                <li
                  key={video.id}
                  className={`v-item${isActive ? ' is-active' : ''}${
                    dragId !== null && overIndex === index ? ' is-drop-target' : ''
                  }`}
                  onDragOver={(event) => handleDragOverItem(event, index)}
                  onDrop={(event) => handleDropItem(event, index)}
                >
                  <span
                    className="v-item__grip"
                    draggable
                    tabIndex={0}
                    title="Drag to reorder"
                    aria-label={`Reorder ${video.title}. Use the arrow keys to move it.`}
                    onDragStart={(event) => handleDragStart(event, video.id)}
                    onDragEnd={handleDragEnd}
                    onKeyDown={(event) => {
                      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                      event.preventDefault()
                      // Keeps the player's own arrow shortcuts out of this.
                      event.stopPropagation()
                      onMove(video.id, index + (event.key === 'ArrowUp' ? -1 : 1))
                    }}
                  >
                    <IconGrip size={12} />
                  </span>

                  <button
                    type="button"
                    className="v-item__select"
                    onClick={() => onSelect(video.id)}
                    aria-current={isActive ? 'true' : undefined}
                    aria-label={`Play ${video.title}`}
                  >
                    <span className="v-item__index">
                      {isActive ? (
                        <span
                          className={`eq${playing ? '' : ' is-paused'}`}
                          aria-hidden="true"
                        >
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : (
                        index + 1
                      )}
                    </span>

                    <span className="v-item__thumb">
                      {video.kind === 'youtube' ? (
                        <Thumb youtubeId={video.youtubeId} alt="" quality="mq" />
                      ) : video.kind === 'youtube-playlist' ? (
                        <span className="v-item__thumb-playlist" aria-hidden="true">
                          <IconList size={16} />
                        </span>
                      ) : video.kind === 'url' ? (
                        <span className="v-item__thumb-playlist" aria-hidden="true">
                          <IconLink size={16} />
                        </span>
                      ) : (
                        <span className="v-item__thumb-local" aria-hidden="true">
                          <IconFilm size={17} />
                        </span>
                      )}
                      {knownDuration > 0 ? (
                        <span className="v-item__dur">{formatTime(knownDuration)}</span>
                      ) : null}
                      {showProgress ? (
                        <span className="v-item__progress" aria-hidden="true">
                          <span style={{ width: `${percent}%` }} />
                        </span>
                      ) : null}
                    </span>

                    <span className="v-item__body">
                      <span className="v-item__title clamp-2">{video.title}</span>
                      <span className="v-item__sub truncate">
                        {isActive ? (
                          <span className="v-item__watching">
                            {playing ? 'Now playing' : 'Paused'}
                          </span>
                        ) : video.kind === 'youtube' ? (
                          (video.channelTitle ?? 'YouTube')
                        ) : video.kind === 'youtube-playlist' ? (
                          'YouTube playlist'
                        ) : video.kind === 'url' ? (
                          hostOf(video.url)
                        ) : (
                          localFileLabel(video)
                        )}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    className="v-item__queue"
                    onClick={() => onAddToUpNext(video)}
                    aria-label={`Add ${video.title} to up next`}
                    title="Add to up next"
                  >
                    <IconQueueAdd size={14} />
                  </button>

                  <button
                    type="button"
                    className={`v-item__fav${video.isFavorite ? ' is-on' : ''}`}
                    onClick={() => onToggleFavorite(video)}
                    aria-pressed={video.isFavorite}
                    aria-label={
                      video.isFavorite
                        ? `Remove ${video.title} from favorites`
                        : `Add ${video.title} to favorites`
                    }
                    title={video.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                  >
                    {video.isFavorite ? <IconStarFilled size={14} /> : <IconStar size={14} />}
                  </button>

                  <button
                    type="button"
                    className="v-item__remove"
                    onClick={() => onRemove(video)}
                    aria-label={`Remove ${video.title} from this playlist`}
                    title="Remove from playlist"
                  >
                    <IconTrash size={15} />
                  </button>

                  {/* The embed revealed this list, so it is shown in its real order.
                      Clicking a row jumps the embed to that entry. */}
                  {video.kind === 'youtube-playlist' && video.items.length > 0 ? (
                    <ol className="pl-items" aria-label={`Videos in ${video.title}`}>
                      {video.items.map((item, itemIndex) => {
                        const isCurrent = isActive && itemIndex === playlistIndex
                        return (
                          <li key={`${item.videoId}-${itemIndex}`}>
                            <button
                              type="button"
                              className={`pl-items__row${isCurrent ? ' is-current' : ''}`}
                              onClick={() => onPlayAt(itemIndex)}
                              aria-current={isCurrent ? 'true' : undefined}
                              title={item.title ?? item.videoId}
                            >
                              <span className="pl-items__num">{itemIndex + 1}</span>
                              <span className="pl-items__title truncate">
                                {item.title ?? `Video ${item.videoId}`}
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ol>
                  ) : null}
                </li>
              )
            })}
          </ol>
        )}

        {/* Row-sized add control, so adding a video is where the videos are. */}
        <div className="v-item v-item--add">
          <button
            type="button"
            className="v-item__select"
            onClick={onAddVideos}
            aria-label="Add videos to this playlist"
          >
            <span className="v-item__index" aria-hidden="true">
              <IconPlus size={14} />
            </span>
            <span className="v-item__thumb v-item__thumb-add" aria-hidden="true">
              <IconPlus size={20} />
            </span>
            <span className="v-item__body">
              <span className="v-item__title">Add videos</span>
              <span className="v-item__sub truncate">
                YouTube link, video file link, or files from this computer
              </span>
            </span>
          </button>
        </div>
      </div>
    </aside>
  )
}
