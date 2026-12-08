import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { PlayerControls } from './playerTypes'

interface UseLocalVideoOptions {
  /** The persistent <video> element, owned and positioned by PlaybackProvider. */
  elementRef: RefObject<HTMLVideoElement | null>
  /** Object URL for the attached file, or null when the file is not connected. */
  src: string | null
  startSeconds?: number
  onEnded?: () => void
  onProgress?: (seconds: number, duration: number) => void
  onDuration?: (seconds: number) => void
  onError?: (message: string) => void
}

/** A local file is never part of a playlist, so jumping is a no-op. */
function noopPlayAt(): void {
  /* deliberately empty */
}

/**
 * Native <video> player for local files, exposing the same control surface as
 * the YouTube player so the transport UI does not care which one is driving it.
 */
export function useLocalVideo({
  elementRef,
  src,
  startSeconds = 0,
  onEnded,
  onProgress,
  onDuration,
  onError,
}: UseLocalVideoOptions): PlayerControls {
  const callbacksRef = useRef({ onEnded, onProgress, onDuration, onError })
  useEffect(() => {
    callbacksRef.current = { onEnded, onProgress, onDuration, onError }
  }, [onDuration, onEnded, onError, onProgress])

  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [buffering, setBuffering] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(100)
  const [muted, setMuted] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [rate, setRateValue] = useState(1)

  const reportedDurationRef = useRef(0)
  /** Applied once metadata arrives, then cleared. */
  const pendingStartRef = useRef(0)
  const loadedSrcRef = useRef<string | null>(null)

  /* ---------------------------- element plumbing ---------------------------- */

  useEffect(() => {
    const element = elementRef.current
    if (!element) return

    element.volume = 1

    const handlePlay = () => setPlaying(true)
    const handlePause = () => setPlaying(false)
    const handleWaiting = () => setBuffering(true)
    const handlePlaying = () => {
      setBuffering(false)
      setPlaying(true)
    }

    const handleLoadedMetadata = () => {
      const total = Number.isFinite(element.duration) ? element.duration : 0
      setDuration(total)
      setReady(true)
      setError(null)

      if (pendingStartRef.current > 0 && total > 0) {
        // Never resume into the last second, which would end immediately.
        element.currentTime = Math.min(pendingStartRef.current, Math.max(total - 1, 0))
      }
      pendingStartRef.current = 0

      if (total > 0 && reportedDurationRef.current === 0) {
        reportedDurationRef.current = total
        callbacksRef.current.onDuration?.(total)
      }

      void element.play().catch(() => undefined)
    }

    const handleDurationChange = () => {
      const total = Number.isFinite(element.duration) ? element.duration : 0
      if (total > 0) setDuration(total)
    }

    const handleTimeUpdate = () => {
      setCurrentTime(element.currentTime)
      callbacksRef.current.onProgress?.(
        element.currentTime,
        Number.isFinite(element.duration) ? element.duration : 0,
      )
    }

    const handleEnded = () => {
      setPlaying(false)
      callbacksRef.current.onEnded?.()
    }

    // The browser resets playbackRate when a new source loads, so mirror the
    // element rather than keeping our own idea of the speed.
    const handleRateChange = () => setRateValue(element.playbackRate)

    const handleError = () => {
      // The element's MediaError says *why* far more precisely than a generic
      // message, and it is the difference between "wrong file" and "wrong codec".
      const code = element.error?.code
      const reason =
        code === 1
          ? 'loading was stopped'
          : code === 2
            ? 'the file could not be read'
            : code === 3
              ? 'the video data is damaged or incomplete'
              : code === 4
                ? 'this browser cannot decode its format or codec'
                : 'the browser reported an unknown media error'
      const message = `This file could not be played — ${reason}.${
        code ? ` (media error ${code})` : ''
      }`
      setError(message)
      setReady(false)
      callbacksRef.current.onError?.(message)
    }

    element.addEventListener('play', handlePlay)
    element.addEventListener('pause', handlePause)
    element.addEventListener('waiting', handleWaiting)
    element.addEventListener('playing', handlePlaying)
    element.addEventListener('loadedmetadata', handleLoadedMetadata)
    element.addEventListener('durationchange', handleDurationChange)
    element.addEventListener('timeupdate', handleTimeUpdate)
    element.addEventListener('ended', handleEnded)
    element.addEventListener('ratechange', handleRateChange)
    element.addEventListener('error', handleError)

    return () => {
      element.removeEventListener('play', handlePlay)
      element.removeEventListener('pause', handlePause)
      element.removeEventListener('waiting', handleWaiting)
      element.removeEventListener('playing', handlePlaying)
      element.removeEventListener('loadedmetadata', handleLoadedMetadata)
      element.removeEventListener('durationchange', handleDurationChange)
      element.removeEventListener('timeupdate', handleTimeUpdate)
      element.removeEventListener('ended', handleEnded)
      element.removeEventListener('ratechange', handleRateChange)
      element.removeEventListener('error', handleError)
    }
  }, [elementRef])

  /* ------------------------------ source changes ----------------------------- */

  useEffect(() => {
    const element = elementRef.current
    if (!element) return

    if (!src) {
      if (loadedSrcRef.current !== null) {
        loadedSrcRef.current = null
        element.pause()
        element.removeAttribute('src')
        element.load()
      }
      setReady(false)
      setPlaying(false)
      setBuffering(false)
      setError(null)
      setCurrentTime(0)
      setDuration(0)
      reportedDurationRef.current = 0
      pendingStartRef.current = 0
      return
    }

    if (loadedSrcRef.current === src) return

    loadedSrcRef.current = src
    reportedDurationRef.current = 0
    pendingStartRef.current = startSeconds > 1 ? startSeconds : 0

    setError(null)
    setReady(false)
    setCurrentTime(0)
    setDuration(0)

    element.src = src
    element.load()
    // startSeconds is deliberately not a dependency: it only applies at load time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elementRef, src])

  /* -------------------------------- fullscreen ------------------------------- */

  useEffect(() => {
    const handleChange = () => setIsFullscreen(document.fullscreenElement !== null)
    document.addEventListener('fullscreenchange', handleChange)
    return () => document.removeEventListener('fullscreenchange', handleChange)
  }, [])

  /* --------------------------------- controls -------------------------------- */

  const play = useCallback(() => {
    void elementRef.current?.play().catch(() => undefined)
  }, [elementRef])

  const pause = useCallback(() => {
    elementRef.current?.pause()
  }, [elementRef])

  const toggle = useCallback(() => {
    if (playing) pause()
    else play()
  }, [pause, play, playing])

  const seekTo = useCallback(
    (seconds: number) => {
      const element = elementRef.current
      if (!element) return
      const limit = Number.isFinite(element.duration) ? element.duration : seconds
      const target = Math.max(0, Math.min(seconds, limit))
      element.currentTime = target
      setCurrentTime(target)
    },
    [elementRef],
  )

  const changeVolume = useCallback(
    (next: number) => {
      const element = elementRef.current
      if (!element) return
      const normalized = Math.min(1, Math.max(0, next / 100))
      element.volume = normalized
      setVolume(Math.round(normalized * 100))
      if (normalized > 0 && element.muted) {
        element.muted = false
        setMuted(false)
      }
      if (normalized === 0) {
        element.muted = true
        setMuted(true)
      }
    },
    [elementRef],
  )

  const toggleMute = useCallback(() => {
    const element = elementRef.current
    if (!element) return
    if (element.muted) {
      element.muted = false
      setMuted(false)
      if (element.volume === 0) {
        element.volume = 0.8
        setVolume(80)
      }
    } else {
      element.muted = true
      setMuted(true)
    }
  }, [elementRef])

  const setRate = useCallback(
    (next: number) => {
      const element = elementRef.current
      if (!element) return
      try {
        element.playbackRate = next
        setRateValue(element.playbackRate)
      } catch {
        /* some rates are rejected; the ratechange listener stays truthful */
      }
    },
    [elementRef],
  )

  const canPictureInPicture = document.pictureInPictureEnabled === true

  const togglePictureInPicture = useCallback(() => {
    const element = elementRef.current
    if (!element || !document.pictureInPictureEnabled) return

    if (document.pictureInPictureElement) {
      void document.exitPictureInPicture().catch(() => undefined)
      return
    }
    void element.requestPictureInPicture().catch(() => undefined)
  }, [elementRef])

  const toggleFullscreen = useCallback(() => {
    const element = elementRef.current
    if (!element) return
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined)
      return
    }
    const target = element.parentElement ?? element
    void target.requestFullscreen?.().catch(() => undefined)
  }, [elementRef])

  return {
    ready,
    unavailable: false,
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
    setRate,
    // A native <video> accepts any rate the browser implements; these are the ones
    // every engine handles consistently.
    availableRates: [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4],
    // A local file is a single video, so it has no playlist position.
    playlistIndex: -1,
    playAt: noopPlayAt,
    canPictureInPicture,
    togglePictureInPicture,
  }
}
