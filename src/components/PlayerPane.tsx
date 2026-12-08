import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { formatTime } from '../lib/format'
import { REPEAT_LABELS, formatBytes, hostOf } from '../lib/video'
import { playlistUrl, watchUrl } from '../lib/youtube'
import { usePlayback } from '../state/PlaybackProvider'
import { useLibrary } from '../state/LibraryProvider'
import { useToast } from '../state/ToastProvider'
import { progressKey } from '../lib/video'
import {
  handleKey,
  saveFileHandle,
  showVideoFilePicker,
  supportsFileHandles,
} from '../lib/fileHandles'
import { ShortcutsDialog } from './ShortcutsDialog'
import { DropdownMenu } from './DropdownMenu'
import {
  IconAlert,
  IconClose,
  IconBookmark,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconCollapse,
  IconExpand,
  IconExternal,
  IconFilm,
  IconNext,
  IconPause,
  IconPencil,
  IconPlay,
  IconPlus,
  IconPrevious,
  IconHelp,
  IconMonitor,
  IconPip,
  IconRepeat,
  IconRepeatOne,
  IconShuffle,
  IconVolume,
  IconVolumeMute,
} from './Icons'

interface PlayerPaneProps {
  onRequestAddVideos: () => void
  /**
   * True when the playlist view is resting as the floating mini player. The
   * keyboard shortcuts are disabled then, because the dashboard is on screen and
   * arrow keys belong to it.
   */
  collapsed?: boolean
  /** Playlist queue hidden, so this pane has the full width. */
  sidebarCollapsed: boolean
  onToggleSidebar: () => void
  /** Theater mode: full-width stage, no queue, no hint line. */
  theater: boolean
  onToggleTheater: () => void
}

const SEEK_STEP_SECONDS = 5

/**
 * Always offered, even when the player does not report them.
 *
 * A native <video> handles these fine. The YouTube embed documents a 0.25–2
 * range, so if it refuses a higher value the tick simply stays on the rate that
 * is really running rather than pretending the choice applied.
 */
const EXTRA_RATES = [3, 4]

/** "1×", "1.5×", "0.75×" — drops the trailing .0 without hiding halves. */
function formatRate(value: number): string {
  return `${Number(value.toFixed(2))}×`
}

/**
 * Presentation and controls for the shared player. The player itself lives in
 * PlaybackProvider — this component only lends it a parent element via
 * `registerSlot`, which is what lets playback survive navigation.
 */
export function PlayerPane({
  onRequestAddVideos,
  collapsed = false,
  sidebarCollapsed,
  onToggleSidebar,
  theater,
  onToggleTheater,
}: PlayerPaneProps) {
  const [helpOpen, setHelpOpen] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const { notes, setNote, addBookmark, removeBookmark } = useLibrary()
  const {
    player,
    video,
    videoIndex,
    playlist,
    hasNext,
    hasPrevious,
    needsLocalFile,
    reconnectLocalFiles,
    restoreStoredFiles,
    missingLocalCount,
    repeat,
    cycleRepeat,
    shuffle,
    toggleShuffle,
    selectNext,
    selectPrevious,
    registerSlot,
  } = usePlayback()

  const toast = useToast()

  const {
    ready,
    unavailable,
    error,
    playing,
    buffering,
    currentTime,
    duration,
    volume,
    muted,
    toggle,
    play,
    seekTo,
    changeVolume,
    toggleMute,
    isFullscreen,
    toggleFullscreen,
    rate,
    setRate,
    availableRates,
    canPictureInPicture,
    togglePictureInPicture,
  } = player

  const videoCount = playlist?.videos.length ?? 0

  const [scrub, setScrub] = useState<number | null>(null)
  const scrubRef = useRef<number | null>(null)
  const reconnectInputRef = useRef<HTMLInputElement | null>(null)

  const handleReconnectFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return
      const matched = reconnectLocalFiles(Array.from(files))
      if (matched === 0) {
        toast.error('None of those files matched. Pick the same file you added before.')
      } else {
        toast.success(`Reconnected ${matched} file${matched === 1 ? '' : 's'}.`)
      }
    },
    [reconnectLocalFiles, toast],
  )

  /**
   * Tell the user once per session that local videos are waiting for access.
   * Without this the player just sits on the veil and looks broken.
   */
  const announcedReconnectRef = useRef(false)
  useEffect(() => {
    if (announcedReconnectRef.current || missingLocalCount === 0) return
    announcedReconnectRef.current = true
    toast.notify(
      `${missingLocalCount} local video${missingLocalCount === 1 ? '' : 's'} need access again — open one and press Reconnect.`,
      'info',
    )
  }, [missingLocalCount, toast])

  /**
   * Opens a picker for relinking, preferring the File System Access one so the
   * handle is remembered and the next session can reopen it without asking.
   */
  const openReconnectPicker = useCallback(async () => {
    if (supportsFileHandles()) {
      const picked = await showVideoFilePicker()
      if (!picked) return
      for (const entry of picked) {
        await saveFileHandle(handleKey(entry.file.name, entry.file.size), entry.handle)
      }
      const matched = reconnectLocalFiles(picked.map((entry) => entry.file))
      if (matched === 0) {
        toast.error('None of those files matched. Pick the same file you added before.')
      } else {
        toast.success(`Reconnected ${matched} file${matched === 1 ? '' : 's'}.`)
      }
      return
    }
    reconnectInputRef.current?.click()
  }, [reconnectLocalFiles, toast])

  // Pressing play on a finished video restarts it instead of sitting at the end.
  const handleToggle = useCallback(() => {
    if (!playing && duration > 0 && currentTime >= duration - 1) {
      seekTo(0)
      play()
      return
    }
    toggle()
  }, [currentTime, duration, play, playing, seekTo, toggle])

  const commitScrub = useCallback(() => {
    const pending = scrubRef.current
    scrubRef.current = null
    setScrub(null)
    if (pending !== null) seekTo(pending)
  }, [seekTo])

  // Keyboard shortcuts, ignored while typing or when a modifier is held.
  // `videoKey` is defined here because the 'b' shortcut needs it.
  const videoKey = video ? progressKey(video) : null
  const stateRef = useRef({ currentTime, duration, videoKey })
  useEffect(() => {
    stateRef.current = { currentTime, duration, videoKey }
  }, [currentTime, duration, videoKey])

  useEffect(() => {
    if (collapsed) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }

      switch (event.key) {
        case ' ':
        case 'k':
          event.preventDefault()
          toggle()
          break
        case 'ArrowDown':
        case 'n':
          if (hasNext) {
            event.preventDefault()
            selectNext()
          }
          break
        case 'ArrowUp':
        case 'p':
          if (hasPrevious) {
            event.preventDefault()
            selectPrevious()
          }
          break
        case 'ArrowRight':
          event.preventDefault()
          seekTo(
            Math.min(
              stateRef.current.currentTime + SEEK_STEP_SECONDS,
              stateRef.current.duration || 0,
            ),
          )
          break
        case 'ArrowLeft':
          event.preventDefault()
          seekTo(Math.max(stateRef.current.currentTime - SEEK_STEP_SECONDS, 0))
          break
        case 'm':
          event.preventDefault()
          toggleMute()
          break
        case 'r':
          event.preventDefault()
          cycleRepeat()
          break
        case 's':
          event.preventDefault()
          toggleShuffle()
          break
        case 'f':
          event.preventDefault()
          onToggleTheater()
          break
        case 'b': {
          event.preventDefault()
          const key = stateRef.current.videoKey
          if (key) {
            const at = formatTime(stateRef.current.currentTime)
            addBookmark(key, stateRef.current.currentTime, `At ${at}`)
            toast.success(`Bookmarked at ${at}.`)
          }
          break
        }
        case '?':
          event.preventDefault()
          setHelpOpen(true)
          break
        default:
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    addBookmark,
    collapsed,
    cycleRepeat,
    hasNext,
    hasPrevious,
    onToggleTheater,
    seekTo,
    selectNext,
    selectPrevious,
    toast,
    toggle,
    toggleMute,
    toggleShuffle,
  ])

  const displayTime = scrub ?? currentTime
  const seekPercent = duration > 0 ? Math.min(100, (displayTime / duration) * 100) : 0

  const videoNotes = videoKey ? notes[videoKey] : undefined
  const bookmarkCount = videoNotes?.bookmarks.length ?? 0

  /** Everything selectable: the player's own rates plus 3× and 4×. */
  const rateOptions = useMemo(
    () => [...new Set([...availableRates, ...EXTRA_RATES])].sort((a, b) => a - b),
    [availableRates],
  )
  // A local video with no linked file has nothing to play, so the transport is
  // disabled rather than silently doing nothing.
  const controlsDisabled = !video || unavailable || needsLocalFile

  /* ------------------------------- veil state ------------------------------ */

  let veil = null
  if (unavailable) {
    veil = (
      <div className="player__veil">
        <div className="player__veil-inner">
          <IconAlert size={26} />
          <p style={{ maxWidth: '38ch', fontSize: 13.5, lineHeight: 1.55 }}>
            The YouTube player could not be loaded. This usually means the network is blocked or
            you are offline.
          </p>
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={() => window.location.reload()}
          >
            Reload the page
          </button>
        </div>
      </div>
    )
  } else if (needsLocalFile) {
    veil = (
      <div className="player__veil">
        <div className="player__veil-inner">
          <IconFilm size={26} />
          <p style={{ maxWidth: '42ch', fontSize: 13.5, lineHeight: 1.55 }}>
            The browser does not keep a file open between visits, so this one needs access again.
            Press Reconnect and allow access — the video resumes where you left off.
          </p>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={async () => {
              // A remembered handle only needs permission, which this click
              // supplies. Falling back to the picker covers everything else.
              const restored = await restoreStoredFiles(true)
              if (restored > 0) {
                toast.success(
                  `Reopened ${restored} local file${restored === 1 ? '' : 's'}.`,
                )
                return
              }
              await openReconnectPicker()
            }}
          >
            Reconnect the file
          </button>
        </div>
      </div>
    )
  } else if (!video) {
    veil = (
      <div className="player__veil">
        <div className="player__veil-inner">
          <IconFilm size={26} />
          <p style={{ maxWidth: '38ch', fontSize: 13.5, lineHeight: 1.55 }}>
            {videoCount === 0
              ? 'This playlist is empty. Add a few YouTube links or local files to get started.'
              : 'Pick a video from the list to start watching.'}
          </p>
          {videoCount === 0 ? (
            <button type="button" className="btn btn--primary btn--sm" onClick={onRequestAddVideos}>
              <IconPlus size={15} />
              Add videos
            </button>
          ) : null}
        </div>
      </div>
    )
  } else if (error) {
    veil = (
      <div className="player__veil">
        <div className="player__veil-inner">
          <IconAlert size={26} />
          <p style={{ maxWidth: '38ch', fontSize: 13.5, lineHeight: 1.55 }}>{error}</p>
          {video.kind === 'youtube' ? (
            <>
              <a
                className="btn btn--outline btn--sm"
                href={watchUrl(video.youtubeId)}
                target="_blank"
                rel="noreferrer noopener"
              >
                <IconExternal size={14} />
                Open on YouTube
              </a>
              {hasNext ? (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    selectNext()
                    toast.notify('Skipped that video.', 'info')
                  }}
                >
                  Skip to next
                </button>
              ) : null}
            </>
          ) : (
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => void openReconnectPicker()}
            >
              Try another file
            </button>
          )}
        </div>
      </div>
    )
  } else if (buffering && !ready) {
    veil = (
      <div className="player__veil">
        <div className="player__veil-inner">
          <span className="spinner" style={{ width: 20, height: 20 }} />
          <p style={{ fontSize: 13 }}>Loading player…</p>
        </div>
      </div>
    )
  }

  return (
    <section className="studio__main" aria-label="Player">
      <div className="studio__inner">
        <div className="player__wrap">
          {/* The shared player element is moved in here while this view is open. */}
          <div className="player__stage" ref={registerSlot} />
          {veil}
        </div>

        <div className="player__info">
          <div className="player__info-body">
            <h2 className="player__title clamp-2">{video ? video.title : 'Nothing playing'}</h2>
            <div className="player__channel">
              {video ? (
                <>
                  <span className="truncate" style={{ maxWidth: 260 }}>
                    {video.kind === 'youtube'
                      ? (video.channelTitle ?? 'YouTube')
                      : video.kind === 'youtube-playlist'
                        ? 'YouTube playlist — plays through in order'
                        : video.kind === 'url'
                          ? hostOf(video.url)
                          : `${video.fileName}${
                              video.sizeBytes > 0 ? ` · ${formatBytes(video.sizeBytes)}` : ''
                            }`}
                  </span>
                  {videoCount > 1 ? (
                    <>
                      <span className="pl-card__dot" aria-hidden="true" />
                      <span>
                        {videoIndex + 1} of {videoCount}
                      </span>
                    </>
                  ) : null}
                  {video.kind === 'youtube' ? (
                    <a
                      className="player__link"
                      href={watchUrl(video.youtubeId)}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      <IconExternal size={13} />
                      Watch on YouTube
                    </a>
                  ) : video.kind === 'youtube-playlist' ? (
                    <a
                      className="player__link"
                      href={playlistUrl(video.youtubePlaylistId)}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      <IconExternal size={13} />
                      Open playlist on YouTube
                    </a>
                  ) : video.kind === 'url' ? (
                    <a
                      className="player__link"
                      href={video.url}
                      target="_blank"
                      rel="noreferrer noopener"
                    >
                      <IconExternal size={13} />
                      Open original file
                    </a>
                  ) : (
                    <span className="badge">Local file</span>
                  )}
                </>
              ) : (
                <span>Select a video from the playlist on the left.</span>
              )}
            </div>
          </div>

          <div className="player__actions">
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => setNotesOpen((open) => !open)}
              disabled={!video}
              aria-expanded={notesOpen}
              aria-controls="notes-panel"
            >
              <IconPencil size={15} />
              Notes
              {bookmarkCount > 0 ? ` · ${bookmarkCount}` : ''}
            </button>
          </div>
        </div>

        {notesOpen && videoKey ? (
          <div className="notes-panel" id="notes-panel">
            <div className="notes-panel__row">
              <span className="settings__heading">Bookmarks</span>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() =>
                  addBookmark(videoKey, currentTime, `At ${formatTime(currentTime)}`)
                }
                disabled={controlsDisabled}
              >
                <IconPlus size={14} />
                Add at {formatTime(currentTime)}
              </button>
            </div>

            {bookmarkCount > 0 ? (
              <ul className="bookmark-list">
                {videoNotes?.bookmarks.map((bookmark) => (
                  <li className="bookmark" key={bookmark.id}>
                    <button
                      type="button"
                      className="bookmark__seek"
                      onClick={() => seekTo(bookmark.seconds)}
                      title={`Jump to ${formatTime(bookmark.seconds)}`}
                    >
                      <IconPlay size={11} />
                      {formatTime(bookmark.seconds)}
                    </button>
                    <span className="bookmark__label truncate">
                      {bookmark.label || 'Bookmark'}
                    </span>
                    <button
                      type="button"
                      className="up-next__remove"
                      onClick={() => removeBookmark(videoKey, bookmark.id)}
                      aria-label={`Remove bookmark at ${formatTime(bookmark.seconds)}`}
                      title="Remove bookmark"
                    >
                      <IconClose size={12} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="field__hint">
                No bookmarks yet. Add one at the current timestamp while watching.
              </p>
            )}

            <label className="field">
              <span className="field__label">Notes</span>
              <textarea
                className="textarea"
                rows={3}
                value={videoNotes?.note ?? ''}
                placeholder="Anything worth remembering about this video."
                onChange={(event) => setNote(videoKey, event.target.value)}
              />
            </label>
          </div>
        ) : null}

        <div className="transport">
          <div className="transport__controls">
            <button
              type="button"
              className="btn btn--icon"
              onClick={selectPrevious}
              disabled={!hasPrevious}
              aria-label="Previous video"
              title="Previous (↑ or p)"
            >
              <IconPrevious size={18} />
            </button>

            <button
              type="button"
              className="transport__main"
              onClick={handleToggle}
              disabled={controlsDisabled}
              aria-label={playing ? 'Pause' : 'Play'}
              title={playing ? 'Pause (space)' : 'Play (space)'}
            >
              {playing ? <IconPause size={18} /> : <IconPlay size={18} />}
            </button>

            <button
              type="button"
              className="btn btn--icon"
              onClick={selectNext}
              disabled={!hasNext}
              aria-label="Next video"
              title="Next (↓ or n)"
            >
              <IconNext size={18} />
            </button>

            <button
              type="button"
              className={`btn btn--icon${shuffle ? ' is-active' : ''}`}
              onClick={toggleShuffle}
              aria-label={shuffle ? 'Shuffling the play order' : 'Not shuffling'}
              aria-pressed={shuffle}
              title={shuffle ? 'Shuffle on — click to play in order' : 'Shuffle the play order'}
            >
              <IconShuffle size={17} />
            </button>

            <button
              type="button"
              className={`btn btn--icon${repeat === 'off' ? '' : ' is-active'}`}
              onClick={cycleRepeat}
              aria-label={REPEAT_LABELS[repeat].label}
              aria-pressed={repeat !== 'off'}
              title={REPEAT_LABELS[repeat].title}
            >
              {repeat === 'one' ? <IconRepeatOne size={17} /> : <IconRepeat size={17} />}
            </button>
          </div>

          <div className="transport__seek">
            <span className="transport__time">{formatTime(displayTime)}</span>
            <input
              className="range"
              type="range"
              min={0}
              max={duration > 0 ? duration : 0.1}
              step={0.5}
              value={duration > 0 ? Math.min(displayTime, duration) : 0}
              disabled={controlsDisabled || duration === 0}
              aria-label="Seek"
              style={{ '--pct': `${seekPercent}%` } as CSSProperties}
              onChange={(event) => {
                const next = Number(event.target.value)
                scrubRef.current = next
                setScrub(next)
              }}
              onPointerUp={commitScrub}
              onKeyUp={commitScrub}
              onBlur={commitScrub}
            />
            <span className="transport__time">{formatTime(duration)}</span>
          </div>

          <div className="transport__right">
            <button
              type="button"
              className="btn btn--icon"
              onClick={() => {
                if (!videoKey) return
                const at = formatTime(currentTime)
                addBookmark(videoKey, currentTime, `At ${at}`)
                toast.success(`Bookmarked at ${at}.`)
              }}
              disabled={controlsDisabled}
              aria-label="Bookmark the current timestamp"
              title="Bookmark this timestamp"
            >
              <IconBookmark size={17} />
            </button>

            {theater ? null : (
              <button
                type="button"
                className={`btn btn--icon${sidebarCollapsed ? '' : ' is-active'}`}
                onClick={onToggleSidebar}
                aria-pressed={!sidebarCollapsed}
                aria-label={sidebarCollapsed ? 'Expand the playlist drawer' : 'Minimise the playlist drawer'}
                title={sidebarCollapsed ? 'Expand playlist' : 'Minimise playlist'}
              >
                {sidebarCollapsed ? <IconChevronRight size={17} /> : <IconChevronLeft size={17} />}
              </button>
            )}
            <button
              type="button"
              className="btn btn--icon"
              onClick={toggleMute}
              disabled={controlsDisabled}
              aria-label={muted ? 'Unmute' : 'Mute'}
              title="Mute (m)"
            >
              {muted || volume === 0 ? <IconVolumeMute size={17} /> : <IconVolume size={17} />}
            </button>

            <div className="volume">
              <input
                className="range"
                type="range"
                min={0}
                max={100}
                step={1}
                value={muted ? 0 : volume}
                disabled={controlsDisabled}
                aria-label="Volume"
                style={{ '--pct': `${muted ? 0 : volume}%` } as CSSProperties}
                onChange={(event) => changeVolume(Number(event.target.value))}
              />
            </div>

            <DropdownMenu
              label={`Playback speed, currently ${formatRate(rate)}`}
              triggerClassName="btn btn--icon transport__rate"
              triggerContent={<span>{formatRate(rate)}</span>}
              items={rateOptions.map((value) => {
                const isCurrent = Math.abs(value - rate) < 0.001
                // YouTube's embed documents a 0.25–2 range; if this player did not
                // report the rate it cannot honour it, so say so instead of letting
                // the click appear to do nothing.
                const unsupported = !availableRates.some((r) => Math.abs(r - value) < 0.001)
                return {
                  // The tick lives in the icon slot so `label` stays stable —
                  // a changing label would change the item's React key and
                  // remount the row mid-interaction.
                  label: value === 1 ? 'Normal — 1×' : formatRate(value),
                  title: unsupported
                    ? 'This player only supports the speeds it reports — YouTube embeds stop at 2×'
                    : undefined,
                  disabled: unsupported,
                  icon: isCurrent ? (
                    <IconCheck size={14} />
                  ) : (
                    <span className="transport__rate-gap" aria-hidden="true" />
                  ),
                  onSelect: () => setRate(value),
                }
              })}
            />

            <button
              type="button"
              className="btn btn--icon"
              onClick={toggleFullscreen}
              disabled={!video}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <IconCollapse size={17} /> : <IconExpand size={17} />}
            </button>

            {canPictureInPicture ? (
              <button
                type="button"
                className="btn btn--icon"
                onClick={togglePictureInPicture}
                disabled={controlsDisabled}
                aria-label="Picture in picture"
                title="Picture in picture"
              >
                <IconPip size={17} />
              </button>
            ) : null}

            <button
              type="button"
              className={`btn btn--icon${theater ? ' is-active' : ''}`}
              onClick={onToggleTheater}
              aria-pressed={theater}
              aria-label={theater ? 'Exit theater mode' : 'Enter theater mode'}
              title={theater ? 'Exit theater mode (F)' : 'Theater mode (F)'}
            >
              <IconMonitor size={17} />
            </button>

            <button
              type="button"
              className="btn btn--icon"
              onClick={() => setHelpOpen(true)}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
            >
              <IconHelp size={17} />
            </button>
          </div>
        </div>

        {/* Hidden picker used to reconnect local files for this session. */}
        <input
          ref={reconnectInputRef}
          type="file"
          accept="video/*"
          multiple
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            handleReconnectFiles(event.target.files)
            event.target.value = ''
          }}
        />

        <ShortcutsDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
      </div>
    </section>
  )
}
