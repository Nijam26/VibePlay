import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Video } from '../types'
import { pluralize } from '../lib/format'
import { loadPreferences, savePreferences } from '../lib/storage'
import {
  attachLocalVideos,
  buildLocalVideos,
  isLikelyVideoFile,
} from '../lib/localMedia'
import { useFileDrop } from '../hooks/useFileDrop'
import { useDraggable } from '../hooks/useDraggable'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { useLibrary, useProgress } from '../state/LibraryProvider'
import { usePlayback } from '../state/PlaybackProvider'
import { useConfirm } from '../state/ConfirmProvider'
import { useToast } from '../state/ToastProvider'
import { AddVideosDialog } from './AddVideosDialog'
import { EmptyState } from './EmptyState'
import { MiniPlayer } from './MiniPlayer'
import { PlaylistFormDialog } from './PlaylistFormDialog'
import type { PlaylistFormValues } from './PlaylistFormDialog'
import { PlaylistSidebar } from './PlaylistSidebar'
import { SidebarRail } from './SidebarRail'
import { PlayerPane } from './PlayerPane'
import { IconAlert, IconFilm } from './Icons'

interface StudioProps {
  playlistId: string
  onBack: () => void
  /** Navigate into this playlist — used by the floating player's expand button. */
  onExpand: () => void
  /** Called after the playlist itself has been deleted. */
  onDeleted: () => void
  /**
   * True when the user has navigated away from this playlist. The view is kept
   * mounted but restyled into the floating mini player — moving or unmounting it
   * would destroy the iframe and stop playback.
   */
  collapsed: boolean
  /** A video to select on arrival, requested from a dashboard rail. */
  focusVideoId?: string | null
  /** Called once {@link focusVideoId} has been applied. */
  onFocusConsumed: () => void
  /** Increments when the command palette asks to add videos to this playlist. */
  addVideosRequest?: number
}

export function Studio({
  playlistId,
  onBack,
  onExpand,
  onDeleted,
  collapsed,
  focusVideoId = null,
  onFocusConsumed,
  addVideosRequest = 0,
}: StudioProps) {
  const {
    playlists,
    addVideos,
    removeVideo,
    moveVideo,
    toggleFavorite,
    updatePlaylist,
    deletePlaylist,
  } = useLibrary()
  const { progress } = useProgress()
  const playback = usePlayback()
  const confirm = useConfirm()
  const toast = useToast()

  const { playlistId: queuedPlaylistId, videoId: queuedVideoId, setQueue } = playback

  const playlist = playlists.find((candidate) => candidate.id === playlistId) ?? null

  const [addOpen, setAddOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => loadPreferences().sidebarCollapsed,
  )
  /** Focus mode: full-width stage, no queue, no hint. Session-only. */
  const [theater, setTheater] = useState(false)

  useEffect(() => {
    savePreferences({ sidebarCollapsed })
  }, [sidebarCollapsed])

  // The command palette cannot reach this component's state directly.
  useEffect(() => {
    if (addVideosRequest === 0) return
    setAddOpen(true)
  }, [addVideosRequest])

  // On a phone the floating player docks to the bottom instead of being dragged
  // around: free positioning is fiddly on touch and easily lands off-screen.
  const isNarrow = useMediaQuery('(max-width: 620px)')

  // Where the floating player sits. Only active while collapsed, and persisted
  // once per completed drag rather than on every frame.
  const draggable = useDraggable({
    enabled: collapsed && !isNarrow,
    initial: isNarrow ? null : loadPreferences().miniPlayerPosition,
    onCommit: (position) => savePreferences({ miniPlayerPosition: position }),
  })

  /** Dropping files anywhere on the playlist adds them straight away. */
  const handleDroppedFiles = useCallback(
    (files: File[]) => {
      if (!playlist) return

      const accepted = files.filter(isLikelyVideoFile)
      const skipped = files.length - accepted.length

      if (accepted.length === 0) {
        toast.error('None of those files look like video files.')
        return
      }

      const pending = buildLocalVideos(accepted)
      addVideos(
        playlist.id,
        pending.map((entry) => entry.video),
      )
      attachLocalVideos(pending)

      toast.success(
        `Added ${accepted.length} video${accepted.length === 1 ? '' : 's'} from files.`,
      )
      if (skipped > 0) {
        toast.notify(
          `${skipped} file${skipped === 1 ? ' was' : 's were'} skipped — not a video.`,
          'info',
        )
      }
    },
    [addVideos, playlist, toast],
  )

  const { isDragging, handlers: dropHandlers } = useFileDrop({
    onFiles: handleDroppedFiles,
    // Nothing to drop onto while resting as the floating player.
    enabled: !collapsed && playlist !== null,
  })

  // Opening a playlist hands the player over to it, resuming on the video that
  // was last selected if it is still in the playlist.
  // Deliberately skipped while collapsed: otherwise closing the mini player
  // would immediately restart it.
  useEffect(() => {
    if (collapsed) return
    if (!playlist) return

    // An explicit request — clicking a tile on a dashboard rail — wins over
    // whatever was remembered, and is consumed immediately.
    if (focusVideoId && playlist.videos.some((video) => video.id === focusVideoId)) {
      if (queuedVideoId !== focusVideoId) setQueue(playlist.id, focusVideoId)
      onFocusConsumed()
      return
    }

    if (queuedPlaylistId === playlist.id) return

    const remembered = playlist.lastPlayedVideoId
    const resumeId =
      remembered && playlist.videos.some((video) => video.id === remembered)
        ? remembered
        : (playlist.videos[0]?.id ?? null)

    setQueue(playlist.id, resumeId)
  }, [
    collapsed,
    focusVideoId,
    onFocusConsumed,
    playlist,
    queuedPlaylistId,
    queuedVideoId,
    setQueue,
  ])

  const existingYoutubeIds = useMemo(
    () =>
      new Set(
        (playlist?.videos ?? [])
          .filter((video) => video.kind === 'youtube')
          .map((video) => video.youtubeId),
      ),
    [playlist],
  )

  const existingPlaylistIds = useMemo(
    () =>
      new Set(
        (playlist?.videos ?? [])
          .filter((video) => video.kind === 'youtube-playlist')
          .map((video) => video.youtubePlaylistId),
      ),
    [playlist],
  )

  const upNextVideos = playback.upNext
    .map((entry) => playlist?.videos.find((video) => video.id === entry.videoId))
    .filter((video): video is Video => video !== undefined)

  const handleClearUpNext = useCallback(async () => {
    const confirmed = await confirm({
      title: 'Clear the up-next queue?',
      description:
        'The videos you queued will be removed from the queue. Your playlist is not affected.',
      confirmLabel: 'Clear queue',
      tone: 'danger',
    })
    if (confirmed) playback.clearUpNext()
  }, [confirm, playback])

  const handleRemoveVideo = useCallback(
    async (video: Video) => {
      if (!playlist) return

      const confirmed = await confirm({
        title: 'Remove this video?',
        description:
          'It will be taken out of this playlist. Its saved playback position is cleared as well.',
        detail: video.title,
        confirmLabel: 'Remove video',
        tone: 'danger',
      })
      if (!confirmed) return

      const removedIndex = playlist.videos.findIndex((candidate) => candidate.id === video.id)
      const wasPlaying = queuedPlaylistId === playlist.id && queuedVideoId === video.id

      removeVideo(playlist.id, video.id)

      // Keep watching whatever slid into the removed slot.
      if (wasPlaying) {
        const remaining = playlist.videos.filter((candidate) => candidate.id !== video.id)
        const replacement = remaining[Math.min(removedIndex, remaining.length - 1)]
        setQueue(playlist.id, replacement?.id ?? null)
      }

      toast.notify(`Removed "${video.title}".`, 'info')
    },
    [confirm, playlist, queuedPlaylistId, queuedVideoId, removeVideo, setQueue, toast],
  )

  const handleDeletePlaylist = useCallback(async () => {
    if (!playlist) return

    const count = playlist.videos.length
    const confirmed = await confirm({
      title: 'Delete this playlist?',
      description:
        count > 0
          ? `This permanently removes the playlist and its ${count} ${pluralize(
              count,
              'video',
            )} from your library. This cannot be undone.`
          : 'This permanently removes the playlist from your library. This cannot be undone.',
      detail: playlist.title,
      confirmLabel: 'Delete playlist',
      tone: 'danger',
    })
    if (!confirmed) return

    deletePlaylist(playlist.id)
    toast.success(`Deleted "${playlist.title}".`)
    onDeleted()
  }, [confirm, deletePlaylist, onDeleted, playlist, toast])

  const handleEditSubmit = useCallback(
    (values: PlaylistFormValues) => {
      if (!playlist) return
      updatePlaylist(playlist.id, values)
      setEditOpen(false)
      toast.success('Playlist updated.')
    },
    [playlist, toast, updatePlaylist],
  )

  // An unknown id in the URL (stale bookmark, deleted playlist) is recoverable.
  if (!playlist) {
    return (
      <main className="page">
        <EmptyState
          icon={<IconAlert size={26} />}
          title="Playlist not found"
          text="This playlist does not exist any more — it may have been deleted from this browser."
          action={
            <button type="button" className="btn btn--primary" onClick={onBack}>
              Back to all playlists
            </button>
          }
        />
      </main>
    )
  }

  const ownsPlayer = queuedPlaylistId === playlist.id
  const activeVideoId = ownsPlayer ? queuedVideoId : null

  return (
    <>
      <div
        className={`studio${collapsed ? ' studio--collapsed' : ''}${
          collapsed && playback.video === null ? ' is-idle' : ''
        }${sidebarCollapsed && !collapsed ? ' studio--bare' : ''}${
          theater && !collapsed ? ' studio--theater' : ''
        }${draggable.dragging ? ' is-dragging' : ''}`}
        ref={collapsed ? draggable.panelRef : undefined}
        // A saved desktop position must not leak onto a phone, where the panel
        // docks via CSS instead.
        style={collapsed && !isNarrow ? draggable.style : undefined}
        {...dropHandlers}
      >
        {sidebarCollapsed && !collapsed ? (
          <SidebarRail
            playlist={playlist}
            onExpand={() => setSidebarCollapsed(false)}
            onBack={onBack}
          />
        ) : (
          <PlaylistSidebar
            playlist={playlist}
            activeVideoId={activeVideoId}
            playing={ownsPlayer && playback.isPlaying}
            progress={progress}
            onSelect={(videoId) => playback.selectVideo(playlist.id, videoId)}
            onRemove={handleRemoveVideo}
            onAddVideos={() => setAddOpen(true)}
            onMove={(videoId, toIndex) => moveVideo(playlist.id, videoId, toIndex)}
            onToggleFavorite={(video) => toggleFavorite(playlist.id, video.id)}
            upNext={upNextVideos}
            playlistIndex={playback.player.playlistIndex}
            onPlayAt={playback.player.playAt}
            onAddToUpNext={(video) => playback.addToUpNext(playlist.id, video.id)}
            onRemoveFromUpNext={playback.removeFromUpNext}
            onClearUpNext={handleClearUpNext}
            onBack={onBack}
            onEdit={() => setEditOpen(true)}
            onDelete={handleDeletePlaylist}
            onCollapseSidebar={() => setSidebarCollapsed(true)}
          />
        )}

        <PlayerPane
          collapsed={collapsed}
          onRequestAddVideos={() => setAddOpen(true)}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((value) => !value)}
          theater={theater}
          onToggleTheater={() => setTheater((value) => !value)}
        />

        {/* Chrome for the floating player. Hidden by CSS unless collapsed, and
            kept mounted so the player element's position never has to change. */}
        <MiniPlayer
          onExpand={onExpand}
          barProps={draggable.handleProps}
          gripProps={draggable.gripProps}
          dragging={draggable.dragging}
        />

        {isDragging ? (
          <div className="drop-overlay">
            <div className="drop-overlay__inner">
              <IconFilm size={26} />
              <strong>Drop video files to add them</strong>
              <span>They will go into “{playlist.title}”.</span>
            </div>
          </div>
        ) : null}
      </div>

      <AddVideosDialog
        open={addOpen}
        playlistId={playlist.id}
        playlistTitle={playlist.title}
        existingYoutubeIds={existingYoutubeIds}
        existingPlaylistIds={existingPlaylistIds}
        onClose={() => setAddOpen(false)}
      />

      <PlaylistFormDialog
        open={editOpen}
        mode="edit"
        initialTitle={playlist.title}
        initialDescription={playlist.description}
        videoCount={playlist.videos.length}
        onClose={() => setEditOpen(false)}
        onSubmit={handleEditSubmit}
      />
    </>
  )
}
