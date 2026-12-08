import { useMemo } from 'react'
import type { DragEvent as ReactDragEvent } from 'react'
import type { Playlist } from '../types'
import { formatCount, formatRelative, formatTotal } from '../lib/format'
import { DropdownMenu } from './DropdownMenu'
import { Thumb } from './Thumb'
import { IconFilm, IconGrip, IconList, IconPencil, IconPin, IconPlay, IconTrash } from './Icons'

interface PlaylistCardProps {
  playlist: Playlist
  onOpen: () => void
  onEdit: () => void
  onDelete: () => void
  onTogglePin: () => void
  onChangeCover: () => void
  /** True while this card is the one being dragged. */
  dragging?: boolean
  /** True while another card is hovering this one as a drop target. */
  dropTarget?: boolean
  onDragStart?: (event: ReactDragEvent<HTMLElement>) => void
  onDragEnd?: () => void
  onDragOver?: (event: ReactDragEvent<HTMLElement>) => void
  onDrop?: (event: ReactDragEvent<HTMLElement>) => void
  /** Nudges the card one position, for keyboard reordering from the grip. */
  onMoveBy?: (delta: number) => void
}

export function PlaylistCard({
  playlist,
  onOpen,
  onEdit,
  onDelete,
  onTogglePin,
  onChangeCover,
  dragging = false,
  dropTarget = false,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onMoveBy,
}: PlaylistCardProps) {
  const { videos } = playlist

  const totalSeconds = useMemo(
    () => videos.reduce((sum, video) => sum + (video.durationSeconds ?? 0), 0),
    [videos],
  )

  /** Custom image first, then the chosen video, then whatever is first. */
  const cover = useMemo(() => {
    if (playlist.coverVideoId) {
      const found = videos.find((video) => video.id === playlist.coverVideoId)
      if (found) return found
    }
    return videos[0] ?? null
  }, [playlist.coverVideoId, videos])

  const hasCover = playlist.customCoverUrl !== null || cover !== null

  return (
    <article
      className={`pl-card${dragging ? ' is-dragging' : ''}${dropTarget ? ' is-drop-target' : ''}`}
      draggable={onDragStart !== undefined}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {/* Manual ordering handle. Keyboard users reorder with the arrow keys. */}
      {onMoveBy ? (
        <span
          className="pl-card__grip"
          tabIndex={0}
          role="button"
          title="Drag to reorder, or use the arrow keys"
          aria-label={`Reorder ${playlist.title}. Drag, or press the arrow keys.`}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
            event.preventDefault()
            event.stopPropagation()
            onMoveBy(event.key === 'ArrowLeft' ? -1 : 1)
          }}
        >
          <IconGrip size={13} />
        </span>
      ) : null}
      {/* Full-card hit target. Sits under the action button in the stacking order. */}
      <button
        type="button"
        className="pl-card__open"
        onClick={onOpen}
        aria-label={`Open playlist: ${playlist.title}`}
      />

      <div className={`pl-card__cover${hasCover ? '' : ' pl-card__cover--empty'}`}>
        {playlist.customCoverUrl ? (
          <img
            className="pl-card__cover-img"
            src={playlist.customCoverUrl}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
          />
        ) : cover?.kind === 'youtube' ? (
          <Thumb
            youtubeId={cover.youtubeId}
            alt=""
            quality="max"
            className="pl-card__cover-img"
          />
        ) : cover ? (
          <span className="pl-card__cover-local" aria-hidden="true">
            <IconFilm size={28} />
          </span>
        ) : (
          <IconList size={30} />
        )}

        {cover ? (
          <span className="pl-card__play" aria-hidden="true">
            <span>
              <IconPlay size={20} />
            </span>
          </span>
        ) : null}
        {playlist.isPinned ? (
          <span className="badge badge--solid pl-card__pin">
            <IconPin size={11} />
            Pinned
          </span>
        ) : null}

        {videos.length > 0 ? (
          <span className="badge badge--solid pl-card__count">{formatCount(videos.length)}</span>
        ) : null}
      </div>

      <div className="pl-card__actions">
        <DropdownMenu
          label={`Actions for ${playlist.title}`}
          items={[
            { label: 'Open playlist', icon: <IconPlay size={15} />, onSelect: onOpen },
            {
              label: playlist.isPinned ? 'Unpin playlist' : 'Pin playlist',
              icon: <IconPin size={15} />,
              onSelect: onTogglePin,
            },
            {
              label: 'Change cover',
              icon: <IconFilm size={15} />,
              onSelect: onChangeCover,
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

      <div className="pl-card__body">
        <h3 className="pl-card__title clamp-2">{playlist.title}</h3>
        {playlist.description ? (
          <p className="pl-card__desc clamp-2">{playlist.description}</p>
        ) : null}
        <div className="pl-card__meta">
          <span>{formatCount(videos.length)}</span>
          {totalSeconds > 0 ? (
            <>
              <span className="pl-card__dot" aria-hidden="true" />
              <span>{formatTotal(totalSeconds)}</span>
            </>
          ) : null}
          <span className="pl-card__dot" aria-hidden="true" />
          <span>Updated {formatRelative(playlist.updatedAt)}</span>
        </div>
      </div>
    </article>
  )
}
