import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { PlayerControls } from './playerTypes'

/* --------------------------------------------------------------------------
 * Minimal typings for the YouTube IFrame Player API. Only the surface we use
 * is declared — pulling in @types/youtube would add a dependency for nothing.
 * ------------------------------------------------------------------------ */

interface YTPlayerLike {
  playVideo(): void
  pauseVideo(): void
  loadVideoById(options: { videoId: string; startSeconds?: number }): void
  cueVideoById(options: { videoId: string; startSeconds?: number }): void
  loadPlaylist(options: {
    list: string
    listType: 'playlist'
    index?: number
    startSeconds?: number
  }): void
  cuePlaylist(options: {
    list: string
    listType: 'playlist'
    index?: number
    startSeconds?: number
  }): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  getCurrentTime(): number
  getDuration(): number
  getVolume(): number
  setVolume(volume: number): void
  getPlaybackRate(): number
  setPlaybackRate(rate: number): void
  getAvailablePlaybackRates?(): number[]
  /** Ordered video ids of the loaded playlist, once one is loaded. */
  getPlaylist?(): string[]
  /** Index of the playlist entry currently playing. */
  getPlaylistIndex?(): number
  playVideoAt?(index: number): void
  mute(): void
  unMute(): void
  isMuted(): boolean
  getPlayerState(): number
  destroy(): void
}

interface YTPlayerEvent {
  target: YTPlayerLike
  data: number
}

interface YTPlayerOptions {
  videoId?: string
  host?: string
  playerVars?: Record<string, string | number>
  events?: {
    onReady?: (event: YTPlayerEvent) => void
    onStateChange?: (event: YTPlayerEvent) => void
    onError?: (event: YTPlayerEvent) => void
  }
}

interface YTNamespaceLike {
  Player: new (element: HTMLElement, options: YTPlayerOptions) => YTPlayerLike
}

declare global {
  interface Window {
    YT?: YTNamespaceLike
    onYouTubeIframeAPIReady?: () => void
  }
}

const PLAYER_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const

const API_SCRIPT_ID = 'youtube-iframe-api'
const API_LOAD_TIMEOUT_MS = 12_000
const POLL_INTERVAL_MS = 500

/** What YouTube supports when getAvailablePlaybackRates() is unavailable. */
const DEFAULT_YOUTUBE_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]

let apiPromise: Promise<void> | null = null

/** Injects the IFrame API script exactly once per document. */
function loadYouTubeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve()
  if (apiPromise) return apiPromise

  apiPromise = new Promise<void>((resolve, reject) => {
    let settled = false
    const timer = window.setTimeout(() => {
      if (settled) return
      settled = true
      apiPromise = null
      reject(new Error('The YouTube player is taking too long to load.'))
    }, API_LOAD_TIMEOUT_MS)

    const finish = () => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      resolve()
    }

    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      finish()
    }

    if (!document.getElementById(API_SCRIPT_ID)) {
      const script = document.createElement('script')
      script.id = API_SCRIPT_ID
      script.src = 'https://www.youtube.com/iframe_api'
      script.async = true
      script.addEventListener('error', () => {
        if (settled) return
        settled = true
        window.clearTimeout(timer)
        apiPromise = null
        reject(new Error('Could not reach YouTube. Check your connection.'))
      })
      document.head.appendChild(script)
    }
  })

  return apiPromise
}

/**
 * Starts downloading the IFrame API without creating a player, so the first
 * video does not also wait on a script fetch. Safe to call repeatedly.
 */
export function preloadYouTubeApi(): void {
  void loadYouTubeApi().catch(() => undefined)
}

function noop(): void {
  /* deliberately empty — see canPictureInPicture */
}

export interface YouTubePlayerCallbacks {
  /** Fired when the current video finishes. */
  onEnded?: () => void
  /** Fired roughly twice a second while the player exists. */
  onProgress?: (seconds: number, duration: number) => void
  /** Fired the first time a duration is known for the loaded video. */
  onDuration?: (seconds: number) => void
  /** Fired when the embed reveals the ordered ids of a loaded playlist. */
  onPlaylistItems?: (videoIds: string[]) => void
  onError?: (message: string) => void
}

export interface UseYouTubePlayerOptions extends YouTubePlayerCallbacks {
  containerRef: RefObject<HTMLDivElement | null>
  /** Currently selected video. Null renders an idle player. */
  videoId: string | null
  /**
   * A YouTube playlist id to play instead of a single video. The embed owns the
   * list and advances through it itself; the app never learns its contents.
   */
  playlistId?: string | null
  /** Where to resume the selected video, in seconds. */
  startSeconds?: number
  /**
   * When false, no player is created at all. Use this to avoid building the
   * player in one container and later reparenting it: moving a live <iframe>
   * destroys its browsing context and leaves this hook holding a dead player.
   */
  enabled?: boolean
  /** Changing this destroys and rebuilds the player — for a replaced container. */
  recreateKey?: number
}

/**
 * The YouTube player returns exactly the shared control surface, so the two can
 * never drift apart: adding a control to PlayerControls immediately requires the
 * native player to implement it too.
 */
export type YouTubePlayerApi = PlayerControls

const ERROR_MESSAGES: Record<number, string> = {
  2: 'That video id looks invalid.',
  5: 'This video cannot be played in an embedded player.',
  100: 'This video is private or has been removed.',
  // 101 and 150 both mean the owner turned embedding off. Only that owner can
  // change it, so the honest thing is to say so and offer the way out.
  101: 'The owner has turned off embedding for this video, so it cannot play here. Open it on YouTube instead — embedding is a setting only the uploader can change.',
  150: 'The owner has turned off embedding for this video, so it cannot play here. Open it on YouTube instead — embedding is a setting only the uploader can change.',
}

/**
 * Owns a single persistent YT.Player instance for the lifetime of the calling
 * component. Switching videos calls loadVideoById on the existing player, so the
 * iframe is never torn down and playback swaps instantly.
 */
export function useYouTubePlayer({
  containerRef,
  videoId,
  playlistId = null,
  startSeconds = 0,
  enabled = true,
  recreateKey = 0,
  onEnded,
  onProgress,
  onDuration,
  onPlaylistItems,
  onError,
}: UseYouTubePlayerOptions): YouTubePlayerApi {
  const playerRef = useRef<YTPlayerLike | null>(null)
  /**
   * After the user picks a speed, the player needs a moment to apply it. Polling
   * during that window would read the old rate and visibly snap the label back,
   * which looks like the click was ignored — so rate polling is suppressed briefly.
   */
  const rateGuardUntilRef = useRef(0)
  /** Last reported playlist id list, so it is only reported once per change. */
  const playlistIdsRef = useRef('')
  /** Keeps the poll aware of the active playlist without re-subscribing it. */
  const playlistIdRef = useRef<string | null>(playlistId)
  const callbacksRef = useRef<YouTubePlayerCallbacks>({
    onEnded,
    onProgress,
    onDuration,
    onPlaylistItems,
    onError,
  })
  const loadedVideoRef = useRef<string | null>(null)

  const [ready, setReady] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [buffering, setBuffering] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(100)
  const [muted, setMuted] = useState(false)
  const [rate, setRate] = useState(1)
  const [availableRates, setAvailableRates] = useState<number[]>(DEFAULT_YOUTUBE_RATES)
  const [playlistIndex, setPlaylistIndex] = useState(-1)
  const [isFullscreen, setIsFullscreen] = useState(false)

  // Keep the latest callbacks reachable from the long-lived event handlers.
  useEffect(() => {
    playlistIdRef.current = playlistId
    // A different playlist means the previous list no longer applies.
    playlistIdsRef.current = ''
    setPlaylistIndex(-1)
  }, [playlistId])

  useEffect(() => {
    callbacksRef.current = { onEnded, onProgress, onDuration, onPlaylistItems, onError }
  }, [onEnded, onProgress, onDuration, onPlaylistItems, onError])

  /* ------------------------------ lifecycle ------------------------------ */

  useEffect(() => {
    if (!enabled) return

    const container = containerRef.current
    if (!container) return

    let cancelled = false
    let player: YTPlayerLike | null = null
    // Container is replaced by the API with an iframe; keep a parent to mount into.
    const mount = document.createElement('div')
    mount.style.width = '100%'
    mount.style.height = '100%'
    container.appendChild(mount)

    const buildPlayerVars = (): Record<string, string | number> => {
      const vars: Record<string, string | number> = {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        modestbranding: 1,
        rel: 0,
        playsinline: 1,
        iv_load_policy: 3,
        fs: 0,
        enablejsapi: 1,
      }
      // `origin` must be a real web origin; on file:// it would be "null".
      if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
        vars.origin = window.location.origin
      }
      return vars
    }

    loadYouTubeApi()
      .then(() => {
        if (cancelled || !window.YT?.Player) return

        player = new window.YT.Player(mount, {
          host: 'https://www.youtube-nocookie.com',
          playerVars: buildPlayerVars(),
          events: {
            onReady: (event) => {
              if (cancelled) return
              playerRef.current = event.target
              setReady(true)
              setVolume(event.target.getVolume())
              setMuted(event.target.isMuted())
              setRate(event.target.getPlaybackRate())
              // Ask the player which speeds it accepts rather than assuming.
              try {
                const offered = event.target.getAvailablePlaybackRates?.()
                if (Array.isArray(offered) && offered.length > 0) {
                  setAvailableRates(
                    [...new Set(offered.filter((value) => value > 0))].sort((a, b) => a - b),
                  )
                }
              } catch {
                /* keep the default list */
              }
              if (playlistId) {
                event.target.cuePlaylist({ list: playlistId, listType: 'playlist' })
                loadedVideoRef.current = `ytpl:${playlistId}`
              } else if (videoId) {
                event.target.cueVideoById({ videoId })
                loadedVideoRef.current = videoId
              }
            },
            onStateChange: (event) => {
              if (cancelled) return
              const state = event.data
              setPlaying(state === PLAYER_STATE.PLAYING)
              setBuffering(state === PLAYER_STATE.BUFFERING)
              if (state === PLAYER_STATE.ENDED) {
                callbacksRef.current.onEnded?.()
              }
              if (state === PLAYER_STATE.PLAYING) {
                const total = event.target.getDuration()
                if (total > 0) setDuration(total)
              }
            },
            onError: (event) => {
              if (cancelled) return
              const message =
                ERROR_MESSAGES[event.data] ?? 'This video could not be played.'
              setError(message)
              callbacksRef.current.onError?.(message)
            },
          },
        })
      })
      .catch(() => {
        if (cancelled) return
        setUnavailable(true)
      })

    return () => {
      cancelled = true
      playerRef.current = null
      loadedVideoRef.current = null
      try {
        player?.destroy()
      } catch {
        /* the iframe may already be gone */
      }
      // YT.Player *replaces* the mount node with its iframe, so `mount.remove()`
      // would leave an orphaned iframe behind. Clear the stage instead.
      container.replaceChildren()
      // The next container may be a fresh stage, so reset the visible state.
      setReady(false)
      setPlaying(false)
      setBuffering(false)
      setError(null)
      setCurrentTime(0)
      setDuration(0)
    }
    // `recreateKey` forces a rebuild when the stage element is replaced.
  }, [containerRef, enabled, recreateKey])

  /* ---------------------------- video switching --------------------------- */

  useEffect(() => {
    const player = playerRef.current
    if (!ready || !player) return

    if (!videoId && !playlistId) {
      loadedVideoRef.current = null
      try {
        player.pauseVideo()
      } catch {
        /* ignore */
      }
      setCurrentTime(0)
      setDuration(0)
      return
    }

    const loadKey = playlistId ? `ytpl:${playlistId}` : videoId
    if (loadedVideoRef.current === loadKey) return

    loadedVideoRef.current = loadKey
    setError(null)
    setCurrentTime(0)
    setDuration(0)

    try {
      if (playlistId) {
        // index 0 is the first video in the list. No startSeconds: a playlist has
        // no single "resume point" the app can track.
        player.loadPlaylist({ list: playlistId, listType: 'playlist', index: 0 })
      } else if (videoId) {
        const resumeAt = startSeconds > 1 ? startSeconds : 0
        player.loadVideoById({ videoId, startSeconds: resumeAt })
      }
    } catch {
      /* ignore */
    }
    // startSeconds intentionally excluded: it should only apply at switch time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, videoId, playlistId])

  /* -------------------------------- polling ------------------------------- */

  useEffect(() => {
    if (!ready) return

    const interval = window.setInterval(() => {
      const player = playerRef.current
      if (!player) return
      try {
        const time = player.getCurrentTime()
        const total = player.getDuration()

        if (Number.isFinite(time)) {
          setCurrentTime((previous) => (Math.abs(previous - time) < 0.25 ? previous : time))
        }
        if (Number.isFinite(total) && total > 0) {
          setDuration((previous) => (Math.abs(previous - total) < 0.5 ? previous : total))
          // Reported on every poll rather than latched: the consumer may reject
          // samples for a moment after a switch, and a latch would lose the
          // duration for that video permanently. Recording is idempotent.
          callbacksRef.current.onDuration?.(total)
        }
        if (Number.isFinite(time)) {
          callbacksRef.current.onProgress?.(time, Number.isFinite(total) ? total : 0)
        }

        // Mirror the player's real rate. setPlaybackRate applies asynchronously and
        // YouTube clamps unsupported values, so trusting the click alone leaves the
        // label claiming a speed that is not actually running. Polling also catches
        // the reset to 1x that happens when a new video loads.
        const liveRate = player.getPlaybackRate()
        if (Date.now() >= rateGuardUntilRef.current && Number.isFinite(liveRate) && liveRate > 0) {
          setRate((previous) => (Math.abs(previous - liveRate) < 0.001 ? previous : liveRate))
        }

        // A playlist only reveals its contents once it has loaded, so the ids and
        // the current index are read here rather than at load time. Reported only
        // when they actually change, so this cannot loop.
        if (playlistIdRef.current) {
          try {
            const ids = player.getPlaylist?.() ?? []
            const ordered = Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : []
            if (ordered.length > 0 && ordered.join('|') !== playlistIdsRef.current) {
              playlistIdsRef.current = ordered.join('|')
              callbacksRef.current.onPlaylistItems?.(ordered)
            }
            const index = player.getPlaylistIndex?.()
            if (typeof index === 'number' && index >= 0) {
              setPlaylistIndex((previous) => (previous === index ? previous : index))
            }
          } catch {
            /* the list may not be ready yet */
          }
        }
      } catch {
        /* the player can throw while tearing down */
      }
    }, POLL_INTERVAL_MS)

    return () => window.clearInterval(interval)
  }, [ready])

  /* ------------------------------ fullscreen ------------------------------ */

  useEffect(() => {
    const handleChange = () => setIsFullscreen(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', handleChange)
    return () => document.removeEventListener('fullscreenchange', handleChange)
  }, [])

  /* ------------------------------- controls ------------------------------- */

  const play = useCallback(() => {
    try {
      playerRef.current?.playVideo()
    } catch {
      /* ignore */
    }
  }, [])

  const pause = useCallback(() => {
    try {
      playerRef.current?.pauseVideo()
    } catch {
      /* ignore */
    }
  }, [])

  const toggle = useCallback(() => {
    if (playing) pause()
    else play()
  }, [pause, play, playing])

  const seekTo = useCallback((seconds: number) => {
    const player = playerRef.current
    if (!player) return
    const target = Math.max(0, seconds)
    setCurrentTime(target)
    try {
      player.seekTo(target, true)
    } catch {
      /* ignore */
    }
  }, [])

  const changeVolume = useCallback((next: number) => {
    const clamped = Math.min(100, Math.max(0, Math.round(next)))
    setVolume(clamped)
    try {
      const player = playerRef.current
      player?.setVolume(clamped)
      if (clamped > 0 && player?.isMuted()) {
        player.unMute()
        setMuted(false)
      }
      if (clamped === 0) {
        player?.mute()
        setMuted(true)
      }
    } catch {
      /* ignore */
    }
  }, [])

  const toggleMute = useCallback(() => {
    try {
      const player = playerRef.current
      if (!player) return
      if (player.isMuted()) {
        player.unMute()
        setMuted(false)
        if (player.getVolume() === 0) {
          player.setVolume(80)
          setVolume(80)
        }
      } else {
        player.mute()
        setMuted(true)
      }
    } catch {
      /* ignore */
    }
  }, [])

  const changeRate = useCallback((next: number) => {
    const player = playerRef.current
    if (!player) return
    try {
      player.setPlaybackRate(next)
      rateGuardUntilRef.current = Date.now() + 1500
      // Optimistic so the label responds immediately. The poll corrects it later
      // if the player clamped or ignored the value.
      setRate(next)
    } catch {
      /* ignore */
    }
  }, [])

  /** Jump to a specific entry of the loaded playlist. */
  const playAt = useCallback((index: number) => {
    try {
      playerRef.current?.playVideoAt?.(index)
    } catch {
      /* ignore */
    }
  }, [])

  const toggleFullscreen = useCallback(() => {
    const container = containerRef.current
    if (!container) return
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined)
    } else {
      void container.requestFullscreen?.().catch(() => undefined)
    }
  }, [containerRef])

  return {
    ready,
    unavailable,
    error,
    playing,
    buffering,
    currentTime,
    duration,
    volume,
    muted,
    play,
    pause,
    toggle,
    seekTo,
    changeVolume,
    toggleMute,
    isFullscreen,
    toggleFullscreen,
    rate,
    setRate: changeRate,
    availableRates,
    playlistIndex,
    playAt,
    // A cross-origin embed cannot enter the browser's Picture-in-Picture, and the
    // IFrame API exposes no equivalent, so this is honestly unsupported rather
    // than a button that silently fails.
    canPictureInPicture: false,
    togglePictureInPicture: noop,
  }
}
