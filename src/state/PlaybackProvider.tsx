import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { ReactNode, RefObject } from 'react'
import type { LocalVideo, Playlist, RepeatMode, Video } from '../types'
import type { PlayerControls } from '../hooks/playerTypes'
import { useYouTubePlayer, preloadYouTubeApi } from '../hooks/useYouTubePlayer'
import { useLocalVideo } from '../hooks/useLocalVideo'
import {
  attachLocalFile,
  fileMatchesVideo,
  getLocalMediaRevision,
  hasLocalFile,
  localUrlFor,
  subscribeLocalMedia,
} from '../lib/localMedia'
import { nextRepeatMode, progressKey, usesNativeVideo } from '../lib/video'
import {
  ensureReadPermission,
  handleKey,
  loadFileHandle,
  supportsFileHandles,
} from '../lib/fileHandles'
import type { FileHandleLike } from '../lib/fileHandles'
import { loadPreferences, savePreferences } from '../lib/storage'
import { useLibrary, useProgress } from './LibraryProvider'
import { useSettings } from './SettingsProvider'

/** Resume from the start if the saved position is this close to the end. */
const RESUME_TAIL_SECONDS = 15
/** Below this, a saved position is not worth resuming from. */
const RESUME_MIN_SECONDS = 5
/** Ignore progress samples for this long after a switch (the old clock lingers). */
const SWITCH_GUARD_MS = 900

/** A video explicitly queued to play next, ahead of the playlist order. */
export interface UpNextEntry {
  playlistId: string
  videoId: string
}

export interface PlaybackApi {
  /** Playlist that owns the player right now. */
  playlistId: string | null
  /** Local id of the loaded video. */
  videoId: string | null
  playlist: Playlist | null
  video: Video | null
  videoIndex: number
  hasPrevious: boolean
  hasNext: boolean
  isPlaying: boolean
  player: PlayerControls
  /** off / all / one. Persisted across reloads. */
  repeat: RepeatMode
  /** Cycles off -> all -> one -> off. */
  cycleRepeat: () => void
  /** Shuffles the play order without reordering the playlist. Persisted. */
  shuffle: boolean
  toggleShuffle: () => void
  /**
   * Temporary queue, played ahead of the playlist order. Never persisted and
   * never written back into the playlist.
   */
  upNext: UpNextEntry[]
  addToUpNext: (playlistId: string, videoId: string) => void
  removeFromUpNext: (videoId: string) => void
  clearUpNext: () => void
  /** True when the active video is a local file that is not attached right now. */
  needsLocalFile: boolean
  setQueue: (playlistId: string | null, videoId: string | null) => void
  selectVideo: (playlistId: string, videoId: string) => void
  selectNext: () => void
  selectPrevious: () => void
  clear: () => void
  /** Attach picked files to matching local videos anywhere in the library. */
  reconnectLocalFiles: (files: File[]) => number
  /** Reopen stored local files without re-picking. Returns how many worked. */
  restoreStoredFiles: (prompt: boolean) => Promise<number>
  /** Local videos listed but with no file attached right now. */
  missingLocalCount: number
  /** The playlist view calls this to host the persistent player inside itself. */
  registerSlot: (element: HTMLDivElement | null) => void
}

const PlaybackContext = createContext<PlaybackApi | null>(null)

interface Queue {
  playlistId: string | null
  videoId: string | null
}

const EMPTY_QUEUE: Queue = { playlistId: null, videoId: null }

/**
 * Owns playback for the whole app: one movable element that holds both a
 * YouTube iframe and a native <video> for local files.
 *
 * The element is created once and *moved* between DOM parents with appendChild
 * as you navigate. Moving a node does not reload its media, so playback
 * continues seamlessly when you leave a playlist — which is why this lives
 * above the router instead of inside the playlist view.
 */
export function PlaybackProvider({ children }: { children: ReactNode }) {
  const { playlists, setVideoDuration, rememberVideo, recordPlay, recordWatch, setPlaylistItems } =
    useLibrary()
  const { progress, recordProgress } = useProgress()
  const { settings } = useSettings()
  const autoplayNext = settings.autoplayNext
  const rememberPosition = settings.rememberPosition

  // Re-render when a local file is attached or dropped.
  const mediaRevision = useSyncExternalStore(
    subscribeLocalMedia,
    getLocalMediaRevision,
    getLocalMediaRevision,
  )

  const [queue, setQueueState] = useState<Queue>(EMPTY_QUEUE)
  const [repeat, setRepeat] = useState<RepeatMode>(() => loadPreferences().repeat)
  const [shuffle, setShuffle] = useState(() => loadPreferences().shuffle)
  /** Bumped to make the current video start over (repeat one). */
  const [restartToken, setRestartToken] = useState(0)
  /**
   * Temporary queue. Session-only by design: it exists to reorder what happens
   * next, not to edit the saved playlist.
   */
  const [upNext, setUpNext] = useState<UpNextEntry[]>([])
  /**
   * Set once the queue helpers below are created. The end-of-video logic runs
   * earlier in this component, so it reaches the queue through this ref rather
   * than forcing an awkward declaration order.
   */
  const consumeUpNextRef = useRef<() => boolean>(() => false)
  /** Play order used while shuffle is on; empty when it is off. */
  const [shuffleOrder, setShuffleOrder] = useState<string[]>([])

  useEffect(() => {
    savePreferences({ repeat, shuffle })
  }, [repeat, shuffle])

  const cycleRepeat = useCallback(() => {
    setRepeat((current) => nextRepeatMode(current))
  }, [])

  const toggleShuffle = useCallback(() => {
    setShuffle((current) => !current)
  }, [])

  const playlist = useMemo(
    () =>
      queue.playlistId
        ? (playlists.find((item) => item.id === queue.playlistId) ?? null)
        : null,
    [playlists, queue.playlistId],
  )

  const videoIndex =
    playlist && queue.videoId
      ? playlist.videos.findIndex((item) => item.id === queue.videoId)
      : -1
  const video = videoIndex >= 0 ? playlist!.videos[videoIndex] : null

  /** Local files and remote URLs both use the native <video> element. */
  const isLocalActive = video ? usesNativeVideo(video) : false
  const needsLocalFile =
    video?.kind === 'local' ? localUrlFor(video.id) === null : false

  /* --------------------------- the movable host --------------------------- */

  // Created exactly once for the lifetime of the app and never unmounted.
  const [host] = useState(() => {
    const element = document.createElement('div')
    element.className = 'yt-host'
    return element
  })

  // The native player for local files. It sits inside the same host, above the
  // iframe, so moving the host moves both players together.
  const [localVideoElement] = useState(() => {
    const element = document.createElement('video')
    element.className = 'local-video'
    element.playsInline = true
    element.preload = 'metadata'
    element.controls = false
    element.hidden = true
    element.setAttribute('playsinline', '')
    element.setAttribute('webkit-playsinline', '')
    return element
  })

  const hostRef = useMemo<RefObject<HTMLDivElement | null>>(() => ({ current: host }), [host])
  const localVideoRef = useMemo<RefObject<HTMLVideoElement | null>>(
    () => ({ current: localVideoElement }),
    [localVideoElement],
  )

  useEffect(() => {
    if (localVideoElement.parentElement !== host) host.appendChild(localVideoElement)
  }, [host, localVideoElement])

  // Only the idle player is hidden: the paused <video> when YouTube is active.
  // The iframe is never hidden, because hiding an iframe makes browsers throttle it.
  useEffect(() => {
    localVideoElement.hidden = !isLocalActive
  }, [isLocalActive, localVideoElement])

  const slotRef = useRef<HTMLDivElement | null>(null)
  /** True while a playlist view is on screen and offering its stage. */
  const [slotAttached, setSlotAttached] = useState(false)
  /** Bumped when the stage element is replaced, so the player is rebuilt there. */
  const [containerKey, setContainerKey] = useState(0)

  /**
   * The player element is only ever parented to a live playlist stage. There is
   * deliberately no fallback container: creating the player somewhere else and
   * then moving it into the stage would reparent a live <iframe> and kill it.
   * Until a stage exists, no player is created at all.
   */
  const placeHost = useCallback(() => {
    const target = slotRef.current
    if (!target) return
    if (host.parentElement !== target) target.appendChild(host)
  }, [host])

  const registerSlot = useCallback(
    (element: HTMLDivElement | null) => {
      if (slotRef.current !== element) setContainerKey((key) => key + 1)
      slotRef.current = element
      placeHost()
      setSlotAttached(element !== null)
    },
    [placeHost],
  )

  // Safety net: ref callbacks and ref cleanups can interleave within a commit.
  // The comparison inside placeHost makes this a no-op in the common case.
  useEffect(() => {
    placeHost()
  })

  // Warm the IFrame API up without creating a player, so the first video does
  // not also wait on a script download.
  useEffect(() => {
    preloadYouTubeApi()
  }, [])

  /* ------------------------------ queue edits ----------------------------- */

  const setQueue = useCallback((playlistId: string | null, videoId: string | null) => {
    setQueueState((current) =>
      current.playlistId === playlistId && current.videoId === videoId
        ? current
        : { playlistId, videoId },
    )
  }, [])

  const selectVideo = useCallback(
    (playlistId: string, videoId: string) => setQueue(playlistId, videoId),
    [setQueue],
  )

  const clear = useCallback(() => setQueue(null, null), [setQueue])

  /**
   * Shuffle is a play *order*, not a reordering of the playlist itself. It is
   * rebuilt only when the set of videos genuinely changes, so it stays stable
   * while you listen instead of reshuffling on every unrelated edit.
   */
  const videoIdsKey = playlist ? playlist.videos.map((item) => item.id).join('|') : ''

  useEffect(() => {
    if (!shuffle || !playlist) {
      setShuffleOrder((current) => (current.length === 0 ? current : []))
      return
    }
    const ids = playlist.videos.map((item) => item.id)
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      const swap = ids[i]
      ids[i] = ids[j]
      ids[j] = swap
    }
    setShuffleOrder(ids)
    // `videoIdsKey` is the real trigger: it changes exactly when the set of
    // videos changes, whereas `playlist` changes on any library edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shuffle, videoIdsKey])

  /** Natural order, or the shuffled one with anything new appended. */
  const playOrder = useMemo(() => {
    if (!playlist) return [] as string[]
    const natural = playlist.videos.map((item) => item.id)
    if (!shuffle) return natural
    const ordered = shuffleOrder.filter((id) => natural.includes(id))
    const missing = natural.filter((id) => !ordered.includes(id))
    return [...ordered, ...missing]
  }, [playlist, shuffle, shuffleOrder])

  const orderIndex = queue.videoId ? playOrder.indexOf(queue.videoId) : -1

  // Repeat all lets navigation wrap around the ends of the play order.
  const canWrap = repeat === 'all' && playOrder.length > 1
  const hasNext = orderIndex >= 0 && (orderIndex < playOrder.length - 1 || canWrap)
  const hasPrevious = orderIndex >= 0 && (orderIndex > 0 || canWrap)

  /** The next/previous video in the active order, honouring repeat all. */
  const resolveStep = useCallback(
    (delta: 1 | -1): string | null => {
      if (orderIndex < 0 || playOrder.length === 0) return null
      const direct = playOrder[orderIndex + delta]
      if (direct) return direct
      if (repeat !== 'all') return null
      return delta === 1 ? playOrder[0] : playOrder[playOrder.length - 1]
    },
    [orderIndex, playOrder, repeat],
  )

  const selectNext = useCallback(() => {
    // An explicitly queued video always wins over the playlist order.
    if (consumeUpNextRef.current()) return
    const id = resolveStep(1)
    if (id && playlist) setQueue(playlist.id, id)
  }, [playlist, resolveStep, setQueue])

  const selectPrevious = useCallback(() => {
    const id = resolveStep(-1)
    if (id && playlist) setQueue(playlist.id, id)
  }, [playlist, resolveStep, setQueue])

  /**
   * What finishing a video does. Repeat one replays it; otherwise we step
   * forward through the play order and repeat all wraps back to the start.
   */
  const handleEnded = useCallback(() => {
    // A YouTube playlist advances through its own list inside the embed. Acting on
    // ENDED here would cut the list short and jump to the next library item after
    // the very first video, so the embed is left in charge.
    if (videoRef.current?.kind === 'youtube-playlist') return

    // Repeat one is an explicit replay rather than an automatic advance, so it
    // still applies when autoplay is turned off.
    if (repeat === 'one') {
      setRestartToken((token) => token + 1)
      return
    }
    if (!autoplayNext) return
    if (consumeUpNextRef.current()) return
    const id = resolveStep(1)
    if (!id || !playlist) return
    if (id === queue.videoId) {
      // A one-video play order: wrapping means replaying it. Re-queueing the same
      // id would be a no-op and the video would simply stop.
      setRestartToken((token) => token + 1)
      return
    }
    setQueue(playlist.id, id)
  }, [autoplayNext, playlist, queue.videoId, repeat, resolveStep, setQueue])

  // Keep the queue pointing at something real as the library changes.
  useEffect(() => {
    if (!queue.playlistId) return
    const found = playlists.find((item) => item.id === queue.playlistId)
    if (!found) {
      setQueue(null, null)
      return
    }
    const currentIsGone =
      queue.videoId !== null && !found.videos.some((item) => item.id === queue.videoId)
    if (currentIsGone || queue.videoId === null) {
      const next = found.videos[0]?.id ?? null
      if (next !== queue.videoId) setQueue(found.id, next)
    }
  }, [playlists, queue.playlistId, queue.videoId, setQueue])

  /* ---------------------------- temporary queue ---------------------------- */

  // Mirrored in a ref so consuming the head can happen synchronously inside an
  // event handler instead of as a side effect of a state updater.
  const upNextRef = useRef<UpNextEntry[]>([])
  useEffect(() => {
    upNextRef.current = upNext
  }, [upNext])

  // The queue belongs to the playlist you were queueing in. Switching playlists
  // throws it away rather than letting it fight the takeover below.
  const playingPlaylistId = queue.playlistId
  useEffect(() => {
    setUpNext((current) => (current.length === 0 ? current : []))
  }, [playingPlaylistId])

  const addToUpNext = useCallback((playlistId: string, videoId: string) => {
    setUpNext((current) => {
      if (current.some((entry) => entry.videoId === videoId)) return current
      return [...current, { playlistId, videoId }]
    })
  }, [])

  const removeFromUpNext = useCallback((videoId: string) => {
    setUpNext((current) => current.filter((entry) => entry.videoId !== videoId))
  }, [])

  const clearUpNext = useCallback(() => setUpNext([]), [])

  /** Takes the head of the queue into the player. Returns false when empty. */
  const consumeUpNext = useCallback((): boolean => {
    const head = upNextRef.current[0]
    if (!head) return false
    upNextRef.current = upNextRef.current.slice(1)
    setUpNext(upNextRef.current)
    setQueue(head.playlistId, head.videoId)
    return true
  }, [setQueue])

  // Published for the end-of-video logic declared earlier in the component.
  useEffect(() => {
    consumeUpNextRef.current = consumeUpNext
  }, [consumeUpNext])

  // Remember the selection so reopening the playlist resumes on the same video.
  useEffect(() => {
    if (!queue.playlistId || !queue.videoId) return
    rememberVideo(queue.playlistId, queue.videoId)
  }, [queue.playlistId, queue.videoId, rememberVideo])

  /* -------------------------------- relinking ----------------------------- */

  const reconnectLocalFiles = useCallback(
    (files: File[]) => {
      if (files.length === 0) return 0
      const pending: LocalVideo[] = playlists
        .flatMap((item) => item.videos)
        .filter(
          (candidate): candidate is LocalVideo =>
            candidate.kind === 'local' && !hasLocalFile(candidate.id),
        )

      let matched = 0
      for (const localVideo of pending) {
        const file = files.find((candidate) => fileMatchesVideo(candidate, localVideo))
        if (!file) continue
        attachLocalFile(localVideo.id, file)
        matched += 1
      }
      return matched
    },
    [playlists],
  )

  /**
   * Cached handles, keyed by file identity.
   *
   * Filled by the silent pass on mount. The click path then reaches a handle
   * without an IndexedDB round trip, which matters because `requestPermission`
   * must run while the browser still considers the click to be user activation.
   */
  const handleCacheRef = useRef(new Map<string, FileHandleLike>())

  const handleFor = useCallback(async (localVideo: LocalVideo): Promise<FileHandleLike | null> => {
    const key = handleKey(localVideo.fileName, localVideo.sizeBytes)
    const cached = handleCacheRef.current.get(key)
    if (cached) return cached
    const loaded = await loadFileHandle(key)
    if (loaded) handleCacheRef.current.set(key, loaded)
    return loaded
  }, [])

  /**
   * Reopens local videos from handles stored in IndexedDB.
   *
   * `prompt: false` is used on load — it only succeeds where the browser still
   * grants read access, so nothing unexpected is asked for. `prompt: true` comes
   * from a click, which is what makes requesting permission legal.
   */
  const restoreStoredFiles = useCallback(
    async (prompt: boolean): Promise<number> => {
      if (!supportsFileHandles()) return 0

      const pending = playlists
        .flatMap((item) => item.videos)
        .filter(
          (candidate): candidate is LocalVideo =>
            candidate.kind === 'local' && !hasLocalFile(candidate.id),
        )

      let matched = 0
      for (const localVideo of pending) {
        const handle = await handleFor(localVideo)
        if (!handle) continue
        if (!(await ensureReadPermission(handle, prompt))) continue
        try {
          const file = await handle.getFile()
          // A different file now sits at that path; leave it to the picker.
          if (!fileMatchesVideo(file, localVideo)) continue
          attachLocalFile(localVideo.id, file)
          matched += 1
        } catch {
          /* handle went stale; the re-pick flow covers it */
        }
      }
      return matched
    },
    [handleFor, playlists],
  )

  /** How many local videos are listed but have no file attached right now. */
  const missingLocalCount = playlists
    .flatMap((item) => item.videos)
    .filter((video) => video.kind === 'local' && !hasLocalFile(video.id)).length

  // One silent attempt per session: reopen whatever the browser already allows
  // without asking the user for anything. This also fills the handle cache.
  const restoreAttemptedRef = useRef(false)
  useEffect(() => {
    if (restoreAttemptedRef.current || !supportsFileHandles()) return
    restoreAttemptedRef.current = true
    void restoreStoredFiles(false)
  }, [restoreStoredFiles])

  /* ------------------------------- the players ---------------------------- */

  const resumeAt = useMemo(() => {
    if (!rememberPosition) return 0
    if (!video) return 0
    const entry = progress[progressKey(video)]
    if (!entry) return 0
    const total = video.durationSeconds ?? entry.duration
    if (total > 0 && entry.seconds >= total - RESUME_TAIL_SECONDS) return 0
    return entry.seconds > RESUME_MIN_SECONDS ? entry.seconds : 0
  }, [progress, rememberPosition, video])

  const videoRef = useRef<Video | null>(video)
  const queueRef = useRef<Queue>(queue)
  useEffect(() => {
    videoRef.current = video
  }, [video])
  useEffect(() => {
    queueRef.current = queue
  }, [queue])

  /**
   * After a switch the outgoing player keeps reporting its clock for a moment,
   * so samples are ignored briefly. Without this, the previous video's position
   * would be written into the new video's progress entry.
   */
  const progressGuardUntilRef = useRef(0)
  const activeProgressKey = video ? progressKey(video) : null
  useEffect(() => {
    progressGuardUntilRef.current = Date.now() + SWITCH_GUARD_MS
  }, [activeProgressKey])

  const lastSampleRef = useRef<{ key: string; seconds: number } | null>(null)

  const recordFrom = useCallback(
    (
      matches: (candidate: Video) => boolean,
      seconds: number,
      duration: number,
    ) => {
      const current = videoRef.current
      if (!current || !matches(current)) return

      const key = progressKey(current)
      const guarded = Date.now() < progressGuardUntilRef.current

      // Watch history is independent of the remember-position preference, and it
      // only counts time the player's clock actually advanced. A forward seek is
      // not viewing, so jumps are discarded rather than banked.
      if (!guarded) {
        const previous = lastSampleRef.current
        if (previous && previous.key === key && seconds > previous.seconds) {
          const delta = seconds - previous.seconds
          if (delta >= 1 && delta <= 5) recordWatch(key, delta)
        }
        lastSampleRef.current = { key, seconds }
      }

      // With position tracking off, nothing is recorded at all — otherwise
      // turning it back on would restore positions the user thought were gone.
      if (!rememberPosition || guarded) return
      recordProgress(key, seconds, duration)
    },
    [recordProgress, recordWatch, rememberPosition],
  )

  const handleYouTubeProgress = useCallback(
    (seconds: number, duration: number) =>
      recordFrom((candidate) => candidate.kind === 'youtube', seconds, duration),
    [recordFrom],
  )

  /** Both the local file and the remote URL play in the native <video>. */
  const handleLocalProgress = useCallback(
    (seconds: number, duration: number) =>
      recordFrom((candidate) => usesNativeVideo(candidate), seconds, duration),
    [recordFrom],
  )

  /**
   * Durations are handled separately from progress. The YouTube player can
   * briefly report the outgoing video's duration after a switch, so those
   * samples are held back; the native player only reports after the new file's
   * metadata has genuinely loaded, so its samples are trusted immediately.
   */
  const handleYouTubeDuration = useCallback(
    (seconds: number) => {
      if (Date.now() < progressGuardUntilRef.current) return
      const current = videoRef.current
      if (!current || current.kind !== 'youtube' || current.durationSeconds !== null) return
      const { playlistId } = queueRef.current
      if (!playlistId) return
      setVideoDuration(playlistId, current.id, seconds)
    },
    [setVideoDuration],
  )

  const handleLocalDuration = useCallback(
    (seconds: number) => {
      const current = videoRef.current
      if (!current || !usesNativeVideo(current) || current.durationSeconds !== null) return
      const { playlistId } = queueRef.current
      if (!playlistId) return
      setVideoDuration(playlistId, current.id, seconds)
    },
    [setVideoDuration],
  )

  /**
   * The embed is the only source of a playlist's contents, so whatever it reports
   * is persisted against the library entry that owns it.
   */
  const handlePlaylistItems = useCallback(
    (videoIds: string[]) => {
      const current = videoRef.current
      const owner = queueRef.current.playlistId
      if (!current || current.kind !== 'youtube-playlist' || !owner) return
      setPlaylistItems(owner, current.id, videoIds)
    },
    [setPlaylistItems],
  )

  const youTubePlayer = useYouTubePlayer({
    containerRef: hostRef,
    videoId: video?.kind === 'youtube' ? video.youtubeId : null,
    playlistId: video?.kind === 'youtube-playlist' ? video.youtubePlaylistId : null,
    startSeconds: resumeAt,
    // Nothing is created until a stage exists; rebuilt if the stage is replaced.
    enabled: slotAttached,
    recreateKey: containerKey,
    onEnded: handleEnded,
    onProgress: handleYouTubeProgress,
    onDuration: handleYouTubeDuration,
    onPlaylistItems: handlePlaylistItems,
  })

  const localSrc =
    video?.kind === 'local'
      ? localUrlFor(video.id)
      : video?.kind === 'url'
        ? video.url
        : null

  const localPlayer = useLocalVideo({
    elementRef: localVideoRef,
    src: isLocalActive ? localSrc : null,
    startSeconds: resumeAt,
    onEnded: handleEnded,
    onProgress: handleLocalProgress,
    onDuration: handleLocalDuration,
  })

  // `mediaRevision` participates so an attached file is picked up immediately.
  const player: PlayerControls = useMemo(
    () => (isLocalActive ? localPlayer : youTubePlayer),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isLocalActive, localPlayer, youTubePlayer, mediaRevision],
  )

  /**
   * Repeat one. Handled here rather than in the ended callback because the
   * active player is only known after render.
   */
  const handledRestartRef = useRef(0)
  useEffect(() => {
    if (restartToken === handledRestartRef.current) return
    handledRestartRef.current = restartToken
    player.seekTo(0)
    player.play()
    // Only a new restart request should fire this, not a new player object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restartToken])

  /** Counts a play once per video, when playback actually starts. */
  const markedPlayRef = useRef<string | null>(null)
  useEffect(() => {
    if (!player.playing) return
    const current = videoRef.current
    const playlistId = queue.playlistId
    if (!current || !playlistId) return

    const key = progressKey(current)
    if (markedPlayRef.current === key) return
    markedPlayRef.current = key
    recordPlay(current, playlistId)
  }, [player.playing, queue.playlistId, recordPlay, videoIndex])

  const api = useMemo<PlaybackApi>(
    () => ({
      playlistId: queue.playlistId,
      videoId: queue.videoId,
      playlist,
      video,
      videoIndex,
      hasPrevious,
      hasNext,
      isPlaying: player.playing,
      player,
      repeat,
      cycleRepeat,
      shuffle,
      toggleShuffle,
      upNext,
      addToUpNext,
      removeFromUpNext,
      clearUpNext,
      needsLocalFile,
      setQueue,
      selectVideo,
      selectNext,
      selectPrevious,
      clear,
      reconnectLocalFiles,
      registerSlot,
      restoreStoredFiles,
      missingLocalCount,
    }),
    [
      clear,
      cycleRepeat,
      hasNext,
      hasPrevious,
      needsLocalFile,
      player,
      playlist,
      queue.playlistId,
      queue.videoId,
      reconnectLocalFiles,
      registerSlot,
      restoreStoredFiles,
      missingLocalCount,
      repeat,
      selectNext,
      selectPrevious,
      selectVideo,
      setQueue,
      shuffle,
      toggleShuffle,
      upNext,
      addToUpNext,
      removeFromUpNext,
      clearUpNext,
      video,
      videoIndex,
    ],
  )

  return <PlaybackContext.Provider value={api}>{children}</PlaybackContext.Provider>
}

export function usePlayback(): PlaybackApi {
  const context = useContext(PlaybackContext)
  if (!context) throw new Error('usePlayback must be used inside <PlaybackProvider>')
  return context
}
