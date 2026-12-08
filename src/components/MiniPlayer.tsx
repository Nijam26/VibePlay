import { usePlayback } from '../state/PlaybackProvider'
import { REPEAT_LABELS } from '../lib/video'
import type { DraggableApi } from '../hooks/useDraggable'
import {
  IconClose,
  IconExpand,
  IconGrip,
  IconNext,
  IconPause,
  IconPlay,
  IconPrevious,
  IconRepeat,
  IconRepeatOne,
  IconShuffle,
} from './Icons'

interface MiniPlayerProps {
  /** Return to the playlist that owns the current video. */
  onExpand: () => void
  /** Spread onto the bar so it can be dragged around the viewport. */
  barProps: DraggableApi['handleProps']
  /** Spread onto the grip so the panel can also be moved by keyboard. */
  gripProps: DraggableApi['gripProps']
  dragging: boolean
}

/**
 * Chrome for the floating (collapsed) player.
 *
 * Note what this component does NOT do: it does not host the player element.
 * The video stays inside the playlist view's stage the whole time, and the
 * collapsed layout merely repositions that view with CSS. Moving the <iframe>
 * between DOM parents would tear down its browsing context and kill playback.
 */
export function MiniPlayer({ onExpand, barProps, gripProps, dragging }: MiniPlayerProps) {
  const {
    playlist,
    video,
    videoIndex,
    hasNext,
    hasPrevious,
    isPlaying,
    player,
    repeat,
    needsLocalFile,
    cycleRepeat,
    shuffle,
    toggleShuffle,
    clear,
    selectNext,
    selectPrevious,
  } = usePlayback()

  return (
    <div className={`mini-bar${dragging ? ' is-dragging' : ''}`} {...barProps}>
      <span
        className="mini-bar__grip"
        role="button"
        tabIndex={0}
        title="Drag to move, or use the arrow keys"
        aria-label="Move the mini player"
        {...gripProps}
      >
        <IconGrip size={11} />
      </span>

      <div className="mini-bar__meta">
        <p className="mini-bar__title truncate">{video?.title ?? ''}</p>
        <p className="mini-bar__sub truncate">
          {playlist?.title ?? ''}
          {videoIndex >= 0 && playlist && playlist.videos.length > 1
            ? ` · ${videoIndex + 1}/${playlist.videos.length}`
            : ''}
        </p>
      </div>

      <div className="mini-bar__controls">
        <button
          type="button"
          className="btn btn--icon btn--sm"
          onClick={selectPrevious}
          disabled={!hasPrevious}
          aria-label="Previous video"
        >
          <IconPrevious size={15} />
        </button>

        <button
          type="button"
          className="mini-bar__main"
          onClick={player.toggle}
          disabled={!video || player.unavailable || needsLocalFile}
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? <IconPause size={14} /> : <IconPlay size={14} />}
        </button>

        <button
          type="button"
          className="btn btn--icon btn--sm"
          onClick={selectNext}
          disabled={!hasNext}
          aria-label="Next video"
        >
          <IconNext size={15} />
        </button>

        <button
          type="button"
          className={`btn btn--icon btn--sm${shuffle ? ' is-active' : ''}`}
          onClick={toggleShuffle}
          aria-label={shuffle ? 'Shuffling the play order' : 'Not shuffling'}
          aria-pressed={shuffle}
          title={shuffle ? 'Shuffle on' : 'Shuffle'}
        >
          <IconShuffle size={14} />
        </button>

        <button
          type="button"
          className={`btn btn--icon btn--sm${repeat === 'off' ? '' : ' is-active'}`}
          onClick={cycleRepeat}
          aria-label={REPEAT_LABELS[repeat].label}
          aria-pressed={repeat !== 'off'}
          title={REPEAT_LABELS[repeat].title}
        >
          {repeat === 'one' ? <IconRepeatOne size={14} /> : <IconRepeat size={14} />}
        </button>

        <button
          type="button"
          className="btn btn--icon btn--sm"
          onClick={onExpand}
          aria-label="Back to the playlist"
          title="Back to playlist"
        >
          <IconExpand size={15} />
        </button>

        <button
          type="button"
          className="btn btn--icon btn--sm"
          onClick={clear}
          aria-label="Close the mini player"
          title="Close"
        >
          <IconClose size={15} />
        </button>
      </div>
    </div>
  )
}
