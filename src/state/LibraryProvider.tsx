import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import type {
  Bookmark,
  HistoryEntry,
  HistoryMap,
  Library,
  NotesMap,
  Playlist,
  ProgressMap,
  Video,
  VideoNotes,
} from '../types'
import { createId } from '../lib/id'
import { mergeLibraries } from '../lib/backup'
import { fetchOEmbed } from '../lib/youtube'
import { progressKey } from '../lib/video'
import {
  LIBRARY_VERSION,
  isProgressKey,
  isStorageAvailable,
  loadHistory,
  loadLibrary,
  loadNotes,
  loadProgress,
  sanitizeLibrary,
  saveHistory,
  saveLibrary,
  saveNotes,
  saveProgress,
} from '../lib/storage'
import { useToast } from './ToastProvider'

export interface CreatePlaylistInput {
  title: string
  description?: string
}

export interface UpdatePlaylistInput {
  title?: string
  description?: string
}

export interface LibraryApi {
  playlists: Playlist[]
  storageAvailable: boolean
  playlistById: (id: string) => Playlist | undefined
  createPlaylist: (input: CreatePlaylistInput) => string
  updatePlaylist: (id: string, patch: UpdatePlaylistInput) => void
  deletePlaylist: (id: string) => void
  addVideos: (playlistId: string, videos: Video[]) => number
  removeVideo: (playlistId: string, videoId: string) => void
  /** Moves a video to a new position within its playlist. */
  moveVideo: (playlistId: string, videoId: string, toIndex: number) => void
  /** Reorders the playlist cards on the dashboard. */
  movePlaylist: (playlistId: string, toIndex: number) => void
  /** Records which video was last selected. Does not count as a content edit. */
  rememberVideo: (playlistId: string, videoId: string) => void
  /** Marks a video as a favorite, or clears it. */
  toggleFavorite: (playlistId: string, videoId: string) => void
  /** Pins or unpins a playlist for quick access on the dashboard. */
  togglePinned: (playlistId: string) => void
  /** Records the ordered video ids a YouTube playlist embed revealed. */
  setPlaylistItems: (playlistId: string, videoId: string, videoIds: string[]) => void
  /** Sets the playlist cover. Pass nulls to fall back to the first video. */
  setPlaylistCover: (
    playlistId: string,
    patch: { coverVideoId: string | null; customCoverUrl: string | null },
  ) => void
  setVideoDuration: (playlistId: string, videoId: string, durationSeconds: number) => void
  /** Merges or replaces the whole library from an imported backup. */
  importLibrary: (
    incoming: Library,
    mode: 'merge' | 'replace',
  ) => { added: number; skipped: number }
  /** Locally recorded watch history, keyed by progress key. */
  history: HistoryMap
  recordPlay: (video: Video, playlistId: string) => void
  recordWatch: (videoKey: string, seconds: number) => void
  resetHistory: () => void
  /** Notes and timestamp bookmarks, keyed by progress key. */
  notes: NotesMap
  setNote: (videoKey: string, note: string) => void
  addBookmark: (videoKey: string, seconds: number, label: string) => void
  removeBookmark: (videoKey: string, bookmarkId: string) => void
  /** Restores notes, bookmarks and history from a backup. */
  importExtras: (
    data: { notes: NotesMap | null; history: HistoryMap | null },
    mode: 'merge' | 'replace',
  ) => void
}

export interface ProgressApi {
  progress: ProgressMap
  /** `key` is a YouTube id or a local video's own id — see `progressKey`. */
  recordProgress: (key: string, seconds: number, duration: number) => void
  clearProgress: (key: string) => void
  resetProgress: () => void
}

const LibraryContext = createContext<LibraryApi | null>(null)
const ProgressContext = createContext<ProgressApi | null>(null)

/** Keep the progress store from growing without bound in long-lived browsers. */
const MAX_PROGRESS_ENTRIES = 400
const PROGRESS_WRITE_DEBOUNCE_MS = 900

function pruneProgress(map: ProgressMap): ProgressMap {
  const entries = Object.entries(map)
  if (entries.length <= MAX_PROGRESS_ENTRIES) return map
  entries.sort((a, b) => b[1].updatedAt - a[1].updatedAt)
  return Object.fromEntries(entries.slice(0, MAX_PROGRESS_ENTRIES))
}

const MAX_HISTORY_ENTRIES = 500

function pruneHistory(map: HistoryMap): HistoryMap {
  const entries = Object.entries(map)
  if (entries.length <= MAX_HISTORY_ENTRIES) return map
  entries.sort((a, b) => b[1].lastPlayedAt - a[1].lastPlayedAt)
  return Object.fromEntries(entries.slice(0, MAX_HISTORY_ENTRIES))
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const toast = useToast()

  const [library, setLibrary] = useState<Library>(() => loadLibrary())
  const [progress, setProgress] = useState<ProgressMap>(() => loadProgress())
  const [history, setHistory] = useState<HistoryMap>(() => loadHistory())
  const [notes, setNotes] = useState<NotesMap>(() => loadNotes())
  const [storageAvailable] = useState(isStorageAvailable)

  // Read-current-value refs let event handlers branch on state without
  // re-creating their callbacks on every change.
  const libraryRef = useRef(library)
  const progressRef = useRef(progress)
  useEffect(() => {
    libraryRef.current = library
  }, [library])
  useEffect(() => {
    progressRef.current = progress
  }, [progress])

  /* ----------------------------- persistence ----------------------------- */

  const librarySaveFailedRef = useRef(false)
  const skipFirstLibraryWrite = useRef(true)

  useEffect(() => {
    if (skipFirstLibraryWrite.current) {
      skipFirstLibraryWrite.current = false
      return
    }
    if (!saveLibrary(library) && !librarySaveFailedRef.current) {
      librarySaveFailedRef.current = true
      toast.error('Could not save to this browser. Your changes will be lost on reload.')
    }
  }, [library, toast])

  // Playback time ticks about once a second, so writes are debounced and then
  // flushed synchronously when the page is being dismissed.
  const progressTimerRef = useRef<number | null>(null)

  const flushProgress = useCallback(() => {
    if (progressTimerRef.current !== null) {
      window.clearTimeout(progressTimerRef.current)
      progressTimerRef.current = null
    }
    saveProgress(pruneProgress(progressRef.current))
  }, [])

  useEffect(() => {
    if (progressTimerRef.current !== null) window.clearTimeout(progressTimerRef.current)
    progressTimerRef.current = window.setTimeout(() => {
      progressTimerRef.current = null
      saveProgress(pruneProgress(progressRef.current))
    }, PROGRESS_WRITE_DEBOUNCE_MS)

    return () => {
      if (progressTimerRef.current !== null) {
        window.clearTimeout(progressTimerRef.current)
        progressTimerRef.current = null
      }
    }
  }, [progress])

  useEffect(() => {
    const handlePageHide = () => flushProgress()
    window.addEventListener('pagehide', handlePageHide)
    document.addEventListener('visibilitychange', handlePageHide)
    return () => {
      window.removeEventListener('pagehide', handlePageHide)
      document.removeEventListener('visibilitychange', handlePageHide)
      // Final write on unmount so the last second of playback is not lost.
      saveProgress(pruneProgress(progressRef.current))
    }
  }, [flushProgress])

  useEffect(() => {
    if (!storageAvailable) {
      toast.error(
        'Local storage is unavailable (private window or blocked cookies). This session will not persist.',
      )
    }
    // Only ever surface this once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ------------------------------- library ------------------------------- */

  const playlistById = useCallback(
    (id: string) => libraryRef.current.playlists.find((playlist) => playlist.id === id),
    [],
  )

  const createPlaylist = useCallback((input: CreatePlaylistInput) => {
    const id = createId('pl')
    const now = Date.now()
    const playlist: Playlist = {
      id,
      title: input.title.trim() || 'Untitled playlist',
      description: input.description?.trim() ?? '',
      videos: [],
      lastPlayedVideoId: null,
      isPinned: false,
      coverVideoId: null,
      customCoverUrl: null,
      createdAt: now,
      updatedAt: now,
    }
    setLibrary((current) => ({
      version: LIBRARY_VERSION,
      playlists: [playlist, ...current.playlists],
    }))
    return id
  }, [])

  const updatePlaylist = useCallback((id: string, patch: UpdatePlaylistInput) => {
    setLibrary((current) => {
      let changed = false
      const playlists = current.playlists.map((playlist) => {
        if (playlist.id !== id) return playlist
        const nextTitle =
          patch.title === undefined
            ? playlist.title
            : patch.title.trim() || playlist.title
        const nextDescription =
          patch.description === undefined ? playlist.description : patch.description.trim()

        if (nextTitle === playlist.title && nextDescription === playlist.description) {
          return playlist
        }
        changed = true
        return { ...playlist, title: nextTitle, description: nextDescription, updatedAt: Date.now() }
      })
      return changed ? { ...current, playlists } : current
    })
  }, [])

  const dropProgressFor = useCallback((keys: Set<string>) => {
    if (keys.size === 0) return
    setProgress((current) => {
      let changed = false
      const next: ProgressMap = {}
      for (const [key, value] of Object.entries(current)) {
        if (keys.has(key)) {
          changed = true
          continue
        }
        next[key] = value
      }
      return changed ? next : current
    })
  }, [])

  const deletePlaylist = useCallback(
    (id: string) => {
      const target = libraryRef.current.playlists.find((playlist) => playlist.id === id)
      setLibrary((current) => ({
        ...current,
        playlists: current.playlists.filter((playlist) => playlist.id !== id),
      }))
      if (target && target.videos.length > 0) {
        const removed = new Set(target.videos.map(progressKey))
        const stillUsed = new Set(
          libraryRef.current.playlists
            .filter((playlist) => playlist.id !== id)
            .flatMap((playlist) => playlist.videos.map(progressKey)),
        )
        for (const key of stillUsed) removed.delete(key)
        dropProgressFor(removed)
      }
    },
    [dropProgressFor],
  )

  const addVideos = useCallback((playlistId: string, videos: Video[]) => {
    if (videos.length === 0) return 0
    setLibrary((current) => {
      let changed = false
      const playlists = current.playlists.map((playlist) => {
        if (playlist.id !== playlistId) return playlist
        changed = true
        return { ...playlist, videos: [...playlist.videos, ...videos], updatedAt: Date.now() }
      })
      return changed ? { ...current, playlists } : current
    })
    return videos.length
  }, [])

  const removeVideo = useCallback(
    (playlistId: string, videoId: string) => {
      const current = libraryRef.current
      const target = current.playlists.find((playlist) => playlist.id === playlistId)
      const video = target?.videos.find((candidate) => candidate.id === videoId)
      if (!target || !video) return

      const videoKey = progressKey(video)
      const stillReferenced = current.playlists.some(
        (playlist) =>
          playlist.id !== playlistId &&
          playlist.videos.some((candidate) => progressKey(candidate) === videoKey),
      )

      setLibrary((prev) => {
        let changed = false
        const playlists = prev.playlists.map((playlist) => {
          if (playlist.id !== playlistId) return playlist
          const videos = playlist.videos.filter((candidate) => candidate.id !== videoId)
          if (videos.length === playlist.videos.length) return playlist
          changed = true
          return { ...playlist, videos, updatedAt: Date.now() }
        })
        return changed ? { ...prev, playlists } : prev
      })

      if (!stillReferenced) dropProgressFor(new Set([videoKey]))
    },
    [dropProgressFor],
  )

  const moveVideo = useCallback(
    (playlistId: string, videoId: string, toIndex: number) => {
      setLibrary((prev) => {
        let changed = false
        const playlists = prev.playlists.map((playlist) => {
          if (playlist.id !== playlistId) return playlist
          const from = playlist.videos.findIndex((video) => video.id === videoId)
          if (from < 0) return playlist
          const to = Math.max(0, Math.min(toIndex, playlist.videos.length - 1))
          if (from === to) return playlist
          const videos = [...playlist.videos]
          const [moved] = videos.splice(from, 1)
          videos.splice(to, 0, moved)
          changed = true
          return { ...playlist, videos, updatedAt: Date.now() }
        })
        return changed ? { ...prev, playlists } : prev
      })
    },
    [],
  )

  /**
   * Reorders the playlist cards themselves, which is the order they appear in on
   * the dashboard. Persisted like any other library edit.
   */
  const movePlaylist = useCallback((playlistId: string, toIndex: number) => {
    setLibrary((prev) => {
      const from = prev.playlists.findIndex((playlist) => playlist.id === playlistId)
      if (from < 0) return prev
      const to = Math.max(0, Math.min(toIndex, prev.playlists.length - 1))
      if (from === to) return prev
      const playlists = [...prev.playlists]
      const [moved] = playlists.splice(from, 1)
      playlists.splice(to, 0, moved)
      return { ...prev, playlists }
    })
  }, [])

  const importLibrary = useCallback((incoming: Library, mode: 'merge' | 'replace') => {
    // Re-validate: the file may have been hand-edited or written by an older build.
    const sanitized = sanitizeLibrary(incoming)

    if (mode === 'replace') {
      setLibrary(sanitized)
      return { added: sanitized.playlists.length, skipped: 0 }
    }

    const result = mergeLibraries(libraryRef.current, sanitized)
    if (result.added > 0) setLibrary(result.library)
    return { added: result.added, skipped: result.skipped }
  }, [])

  /* -------------------------------- history -------------------------------- */

  const recordPlay = useCallback((video: Video, playlistId: string) => {
    const key = progressKey(video)
    const now = Date.now()
    setHistory((current) => {
      const existing = current[key]
      const next: HistoryEntry = existing
        ? {
            ...existing,
            playlistId,
            videoId: video.id,
            title: video.title,
            playCount: existing.playCount + 1,
            lastPlayedAt: now,
          }
        : {
            videoKey: key,
            playlistId,
            videoId: video.id,
            title: video.title,
            playCount: 1,
            watchedSeconds: 0,
            lastPlayedAt: now,
          }
      return { ...current, [key]: next }
    })
  }, [])

  /** Adds observed playback time. Callers pass whole seconds of real playback. */
  const recordWatch = useCallback((videoKey: string, seconds: number) => {
    if (!Number.isFinite(seconds) || seconds <= 0) return
    setHistory((current) => {
      const existing = current[videoKey]
      if (!existing) return current
      return {
        ...current,
        [videoKey]: {
          ...existing,
          watchedSeconds: existing.watchedSeconds + Math.round(seconds),
        },
      }
    })
  }, [])

  const resetHistory = useCallback(() => setHistory({}), [])

  // History is written less often than progress: it only needs to survive a
  // reload, not track playback to the second.
  useEffect(() => {
    const timer = window.setTimeout(() => saveHistory(pruneHistory(history)), 600)
    return () => window.clearTimeout(timer)
  }, [history])

  /* --------------------- YouTube playlist item titles ---------------------- */

  /**
   * Once an embed reveals a playlist's ids, each one is named via oEmbed.
   *
   * Attempts are remembered per list, so a title that could not be fetched (for
   * example while offline) is not retried on every render.
   */
  const titlesAttemptedRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    const jobs: Array<{ playlistId: string; videoId: string; missing: string[] }> = []

    for (const playlist of library.playlists) {
      for (const video of playlist.videos) {
        if (video.kind !== 'youtube-playlist' || video.items.length === 0) continue
        const missing = video.items.filter((item) => !item.title).map((item) => item.videoId)
        if (missing.length === 0) continue
        const key = `${playlist.id}:${video.id}:${video.items.map((i) => i.videoId).join('|')}`
        if (titlesAttemptedRef.current.has(key)) continue
        titlesAttemptedRef.current.add(key)
        jobs.push({ playlistId: playlist.id, videoId: video.id, missing })
      }
    }

    if (jobs.length === 0) return
    let cancelled = false

    void (async () => {
      for (const job of jobs) {
        const titles = new Map<string, string>()
        // A playlist can be long and oEmbed is one request per video, so a small
        // pool keeps it polite without serialising the whole list.
        let cursor = 0
        const take = () => {
          if (cursor >= job.missing.length) return null
          const id = job.missing[cursor]
          cursor += 1
          return id
        }
        const workers = Array.from({ length: Math.min(4, job.missing.length) }, async () => {
          for (let id = take(); id !== null; id = take()) {
            const meta = await fetchOEmbed(id)
            if (meta?.title) titles.set(id, meta.title)
          }
        })
        await Promise.all(workers)

        if (cancelled || titles.size === 0) continue

        setLibrary((prev) => ({
          ...prev,
          playlists: prev.playlists.map((playlist) =>
            playlist.id !== job.playlistId
              ? playlist
              : {
                  ...playlist,
                  videos: playlist.videos.map((video) =>
                    video.id !== job.videoId || video.kind !== 'youtube-playlist'
                      ? video
                      : {
                          ...video,
                          items: video.items.map((item) =>
                            item.title
                              ? item
                              : { ...item, title: titles.get(item.videoId) ?? null },
                          ),
                        },
                  ),
                },
          ),
        }))
      }
    })()

    return () => {
      cancelled = true
    }
  }, [library.playlists])

  /* --------------------------- notes and bookmarks --------------------------- */

  const setNote = useCallback((videoKey: string, note: string) => {
    setNotes((current) => {
      const existing = current[videoKey]
      return {
        ...current,
        [videoKey]: {
          videoKey,
          note: note.slice(0, 4000),
          bookmarks: existing?.bookmarks ?? [],
          updatedAt: Date.now(),
        },
      }
    })
  }, [])

  const addBookmark = useCallback((videoKey: string, seconds: number, label: string) => {
    setNotes((current) => {
      const existing: VideoNotes = current[videoKey] ?? {
        videoKey,
        note: '',
        bookmarks: [],
        updatedAt: 0,
      }
      const bookmark: Bookmark = {
        id: createId('bm'),
        seconds: Math.max(0, Math.round(seconds)),
        label: label.trim().slice(0, 120),
        createdAt: Date.now(),
      }
      return {
        ...current,
        [videoKey]: {
          ...existing,
          bookmarks: [...existing.bookmarks, bookmark].sort((a, b) => a.seconds - b.seconds),
          updatedAt: Date.now(),
        },
      }
    })
  }, [])

  const removeBookmark = useCallback((videoKey: string, bookmarkId: string) => {
    setNotes((current) => {
      const existing = current[videoKey]
      if (!existing) return current
      return {
        ...current,
        [videoKey]: {
          ...existing,
          bookmarks: existing.bookmarks.filter((bookmark) => bookmark.id !== bookmarkId),
          updatedAt: Date.now(),
        },
      }
    })
  }, [])

  // Notes are typed text, so the write is debounced rather than per keystroke.
  useEffect(() => {
    const timer = window.setTimeout(() => saveNotes(notes), 800)
    return () => window.clearTimeout(timer)
  }, [notes])

  /**
   * Merge keeps what is already here and only fills gaps, so a re-import cannot
   * overwrite notes you have since edited. Replace takes the file wholesale.
   */
  const importExtras = useCallback(
    (data: { notes: NotesMap | null; history: HistoryMap | null }, mode: 'merge' | 'replace') => {
      if (data.notes) {
        if (mode === 'replace') setNotes(data.notes)
        else setNotes((current) => ({ ...data.notes, ...current }))
      }
      if (data.history) {
        if (mode === 'replace') setHistory(data.history)
        else setHistory((current) => ({ ...data.history, ...current }))
      }
    },
    [],
  )

  const rememberVideo = useCallback((playlistId: string, videoId: string) => {
    setLibrary((prev) => {
      let changed = false
      const playlists = prev.playlists.map((playlist) => {
        if (playlist.id !== playlistId) return playlist
        if (playlist.lastPlayedVideoId === videoId) return playlist
        changed = true
        // Deliberately leaves updatedAt alone: selecting a video is not an edit.
        return { ...playlist, lastPlayedVideoId: videoId }
      })
      return changed ? { ...prev, playlists } : prev
    })
  }, [])

  const toggleFavorite = useCallback((playlistId: string, videoId: string) => {
    setLibrary((prev) => {
      let changed = false
      const playlists = prev.playlists.map((playlist) => {
        if (playlist.id !== playlistId) return playlist
        let playlistChanged = false
        const videos = playlist.videos.map((video) => {
          if (video.id !== videoId) return video
          playlistChanged = true
          return { ...video, isFavorite: !video.isFavorite }
        })
        if (!playlistChanged) return playlist
        changed = true
        // Favouriting is metadata, not a content edit, so updatedAt is untouched.
        return { ...playlist, videos }
      })
      return changed ? { ...prev, playlists } : prev
    })
  }, [])

  const togglePinned = useCallback((playlistId: string) => {
    setLibrary((prev) => {
      let changed = false
      const playlists = prev.playlists.map((playlist) => {
        if (playlist.id !== playlistId) return playlist
        changed = true
        return { ...playlist, isPinned: !playlist.isPinned }
      })
      return changed ? { ...prev, playlists } : prev
    })
  }, [])

  const setPlaylistItems = useCallback(
    (playlistId: string, videoId: string, videoIds: string[]) => {
      setLibrary((prev) => {
        let changed = false
        const playlists = prev.playlists.map((playlist) => {
          if (playlist.id !== playlistId) return playlist
          const videos = playlist.videos.map((video) => {
            if (video.id !== videoId || video.kind !== 'youtube-playlist') return video
            // Keep titles already fetched; a fresh list only adds or reorders.
            const byId = new Map(video.items.map((item) => [item.videoId, item.title]))
            const items = videoIds.map((id) => ({ videoId: id, title: byId.get(id) ?? null }))
            if (
              items.length === video.items.length &&
              items.every((item, index) => item.videoId === video.items[index]?.videoId)
            ) {
              return video
            }
            changed = true
            return { ...video, items }
          })
          return changed ? { ...playlist, videos } : playlist
        })
        return changed ? { ...prev, playlists } : prev
      })
    },
    [],
  )

  const setPlaylistCover = useCallback(    (
      playlistId: string,
      patch: { coverVideoId: string | null; customCoverUrl: string | null },
    ) => {
      setLibrary((prev) => {
        let changed = false
        const playlists = prev.playlists.map((playlist) => {
          if (playlist.id !== playlistId) return playlist
          if (
            playlist.coverVideoId === patch.coverVideoId &&
            playlist.customCoverUrl === patch.customCoverUrl
          ) {
            return playlist
          }
          changed = true
          // A cover choice is presentation, not content, so updatedAt is left alone.
          return {
            ...playlist,
            coverVideoId: patch.coverVideoId,
            customCoverUrl: patch.customCoverUrl,
          }
        })
        return changed ? { ...prev, playlists } : prev
      })
    },
    [],
  )

  const setVideoDuration = useCallback(
    (playlistId: string, videoId: string, durationSeconds: number) => {
      if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return
      setLibrary((prev) => {
        let changed = false
        const playlists = prev.playlists.map((playlist) => {
          if (playlist.id !== playlistId) return playlist
          let playlistChanged = false
          const videos = playlist.videos.map((video) => {
            if (video.id !== videoId || video.durationSeconds !== null) return video
            playlistChanged = true
            return { ...video, durationSeconds: Math.round(durationSeconds) }
          })
          if (!playlistChanged) return playlist
          changed = true
          return { ...playlist, videos }
        })
        return changed ? { ...prev, playlists } : prev
      })
    },
    [],
  )

  const libraryApi = useMemo<LibraryApi>(
    () => ({
      playlists: library.playlists,
      storageAvailable,
      playlistById,
      createPlaylist,
      updatePlaylist,
      deletePlaylist,
      addVideos,
      removeVideo,
      moveVideo,
      movePlaylist,
      rememberVideo,
      toggleFavorite,
      togglePinned,
      setPlaylistItems,
      setPlaylistCover,
      setVideoDuration,
      importLibrary,
      history,
      recordPlay,
      recordWatch,
      resetHistory,
      notes,
      setNote,
      addBookmark,
      removeBookmark,
      importExtras,
    }),
    [
      library.playlists,
      storageAvailable,
      playlistById,
      createPlaylist,
      updatePlaylist,
      deletePlaylist,
      addVideos,
      removeVideo,
      moveVideo,
      movePlaylist,
      rememberVideo,
      toggleFavorite,
      togglePinned,
      setPlaylistItems,
      setPlaylistCover,
      setVideoDuration,
      importLibrary,
      history,
      recordPlay,
      recordWatch,
      resetHistory,
      notes,
      setNote,
      addBookmark,
      removeBookmark,
      importExtras,
    ],
  )

  /* ------------------------------- progress ------------------------------ */

  const recordProgress = useCallback((key: string, seconds: number, duration: number) => {
    if (!isProgressKey(key)) return
    const whole = Math.floor(seconds)
    const total = Math.floor(duration)
    if (whole < 0) return

    setProgress((current) => {
      const existing = current[key]
      // Only re-render and re-persist when whole seconds actually moved.
      if (existing && existing.seconds === whole && existing.duration === total) return current
      return { ...current, [key]: { seconds: whole, duration: total, updatedAt: Date.now() } }
    })
  }, [])

  const clearProgress = useCallback((key: string) => {
    setProgress((current) => {
      if (!(key in current)) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }, [])

  const resetProgress = useCallback(() => setProgress({}), [])

  const progressApi = useMemo<ProgressApi>(
    () => ({ progress, recordProgress, clearProgress, resetProgress }),
    [progress, recordProgress, clearProgress, resetProgress],
  )

  return (
    <LibraryContext.Provider value={libraryApi}>
      <ProgressContext.Provider value={progressApi}>{children}</ProgressContext.Provider>
    </LibraryContext.Provider>
  )
}

export function useLibrary(): LibraryApi {
  const context = useContext(LibraryContext)
  if (!context) throw new Error('useLibrary must be used inside <LibraryProvider>')
  return context
}

export function useProgress(): ProgressApi {
  const context = useContext(ProgressContext)
  if (!context) throw new Error('useProgress must be used inside <LibraryProvider>')
  return context
}
