import { useCallback, useId, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type {
  ResolveStatus,
  UrlVideo,
  Video,
  YouTubePlaylistVideo,
  YouTubeVideo,
} from '../types'
import { Modal } from './Modal'
import { Thumb } from './Thumb'
import { clampTitle } from '../lib/format'
import { createId } from '../lib/id'
import {
  attachLocalVideos,
  buildLocalVideos,
  canPlayLocalFile,
  isLikelyVideoFile,
} from '../lib/localMedia'
import { formatBytes, titleFromFileName } from '../lib/video'
import {
  handleKey,
  saveFileHandle,
  showVideoFilePicker,
  supportsFileHandles,
} from '../lib/fileHandles'
import { fetchOEmbed, parsePlaylistId, parseVideoId } from '../lib/youtube'
import { parseMediaUrl, titleFromMediaUrl } from '../lib/mediaUrl'
import { searchYouTube } from '../lib/youtubeSearch'
import type { SearchResult } from '../lib/youtubeSearch'
import { useFileDrop } from '../hooks/useFileDrop'
import { useLibrary } from '../state/LibraryProvider'
import { useSettings } from '../state/SettingsProvider'
import { useToast } from '../state/ToastProvider'
import {
  IconAlert,
  IconCheck,
  IconClose,
  IconFilm,
  IconInfo,
  IconLink,
  IconList,
  IconPlus,
  IconSearch,
} from './Icons'

interface AddVideosDialogProps {
  open: boolean
  playlistId: string
  playlistTitle: string
  existingYoutubeIds: Set<string>
  /** YouTube playlist ids already in this playlist, so they are not added twice. */
  existingPlaylistIds: Set<string>
  onClose: () => void
}

interface ParsedRow {
  source: string
  youtubeId: string | null
  /** Set instead of `youtubeId` when the link points at a whole playlist. */
  playlistId: string | null
  /** Set when the link points directly at a video file on any host. */
  mediaUrl: string | null
  status: ResolveStatus
  message?: string
}

const TITLE_FETCH_CONCURRENCY = 4

/** Splits on newlines, commas, and whitespace — YouTube URLs never contain spaces. */
function splitInput(input: string): string[] {
  return input
    .split(/[\s,]+/)
    .map((token) => token.trim())
    .filter(Boolean)
}

/** Runs `worker` over items with a bounded number of in-flight promises. */
async function mapWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let cursor = 0
  const runnerCount = Math.max(1, Math.min(limit, items.length))
  const runners = Array.from({ length: runnerCount }, async () => {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      await worker(items[index], index)
    }
  })
  await Promise.all(runners)
}

export function AddVideosDialog(props: AddVideosDialogProps) {
  if (!props.open) return null
  return <AddVideosDialogInner {...props} />
}

function AddVideosDialogInner({
  playlistId,
  playlistTitle,
  existingYoutubeIds,
  existingPlaylistIds,
  onClose,
}: AddVideosDialogProps) {
  const { addVideos } = useLibrary()
  const { settings } = useSettings()
  const toast = useToast()

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  // Unique per instance: the submit button reaches its form by id.
  const formId = useId()
  const linksId = useId()
  const searchId = useId()
  const [input, setInput] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [fetchTitles, setFetchTitles] = useState(true)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState({ done: 0, total: 0 })

  /* ------------------------------ YouTube search ----------------------------- */

  const searchKey = settings.youtubeApiKey
  const [searchQuery, setSearchQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [results, setResults] = useState<SearchResult[]>([])
  const [picked, setPicked] = useState<SearchResult[]>([])

  const togglePicked = useCallback((result: SearchResult) => {
    setPicked((current) =>
      current.some((item) => item.videoId === result.videoId)
        ? current.filter((item) => item.videoId !== result.videoId)
        : [...current, result],
    )
  }, [])

  const handleSearch = useCallback(async () => {
    if (!searchKey) {
      setSearchError('Add a YouTube Data API key in Settings to search from here.')
      return
    }
    const query = searchQuery.trim()
    if (!query) return
    setSearching(true)
    setSearchError(null)
    const outcome = await searchYouTube(query, searchKey)
    setSearching(false)
    if (outcome.ok) {
      setResults(outcome.results)
    } else {
      setResults([])
      setSearchError(outcome.error)
    }
  }, [searchKey, searchQuery])

  const rows = useMemo<ParsedRow[]>(() => {
    const seenVideos = new Set<string>()
    const seenPlaylists = new Set<string>()
    const seenMedia = new Set<string>()

    return splitInput(input).map((source) => {
      const youtubeId = parseVideoId(source)

      // A link with `v=` is a single video even if it also carries `list=`, which
      // matches what YouTube itself does when you share from a video.
      if (!youtubeId) {
        // A direct file on any host — MP4, WebM and friends.
        const mediaUrl = parseMediaUrl(source)
        if (mediaUrl) {
          if (seenMedia.has(mediaUrl)) {
            return {
              source,
              youtubeId: null,
              playlistId: null,
              mediaUrl,
              status: 'duplicate' as const,
              message: 'Pasted twice in this batch.',
            }
          }
          seenMedia.add(mediaUrl)
          return {
            source,
            youtubeId: null,
            playlistId: null,
            mediaUrl,
            status: 'ok' as const,
            message: 'Direct video file — streams in the built-in player.',
          }
        }

        const playlistId = parsePlaylistId(source)

        if (!playlistId) {
          return {
            source,
            youtubeId: null,
            playlistId: null,
            mediaUrl: null,
            status: 'invalid' as const,
            message:
              'Not a video. Use a YouTube link, or a direct link to a video file (.mp4, .webm).',
          }
        }

        if (existingPlaylistIds.has(playlistId)) {
          return {
            source,
            youtubeId: null,
            playlistId,
            mediaUrl: null,
            status: 'duplicate' as const,
            message: 'This playlist is already here.',
          }
        }

        if (seenPlaylists.has(playlistId)) {
          return {
            source,
            youtubeId: null,
            playlistId,
            mediaUrl: null,
            status: 'duplicate' as const,
            message: 'Pasted twice in this batch.',
          }
        }

        seenPlaylists.add(playlistId)
        return {
          source,
          youtubeId: null,
          playlistId,
          mediaUrl: null,
          status: 'ok' as const,
          message: 'Whole YouTube playlist — plays through in order.',
        }
      }

      if (existingYoutubeIds.has(youtubeId)) {
        return {
          source,
          youtubeId,
          playlistId: null,
          mediaUrl: null,
          status: 'duplicate' as const,
          message: 'Already in this playlist.',
        }
      }

      if (seenVideos.has(youtubeId)) {
        return {
          source,
          youtubeId,
          playlistId: null,
          mediaUrl: null,
          status: 'duplicate' as const,
          message: 'Pasted twice in this batch.',
        }
      }

      seenVideos.add(youtubeId)
      return { source, youtubeId, playlistId: null, mediaUrl: null, status: 'ok' as const }
    })
  }, [existingPlaylistIds, existingYoutubeIds, input])

  const addable = useMemo(() => rows.filter((row) => row.status === 'ok'), [rows])
  const invalid = rows.filter((row) => row.status === 'invalid').length
  const duplicates = rows.length - addable.length - invalid
  /** Search results the user ticked, minus any already in this playlist. */
  const pickable = useMemo(
    () => picked.filter((result) => !existingYoutubeIds.has(result.videoId)),
    [existingYoutubeIds, picked],
  )
  const totalToAdd = addable.length + files.length + pickable.length

  const addFiles = (picked: File[]) => {
    if (picked.length === 0) return
    setFiles((current) => {
      const next = [...current]
      for (const file of picked) {
        const alreadyThere = next.some(
          (candidate) => candidate.name === file.name && candidate.size === file.size,
        )
        if (!alreadyThere) next.push(file)
      }
      return next
    })
  }

  /**
   * Prefers the File System Access picker, which also hands back a persistent
   * handle so the file can be reopened next session. Browsers without it fall
   * back to the hidden <input type="file">.
   */
  const handleChooseFiles = async () => {
    if (!supportsFileHandles()) {
      fileInputRef.current?.click()
      return
    }
    const picked = await showVideoFilePicker()
    // null means the dialog was cancelled, so nothing changes.
    if (!picked) return

    for (const entry of picked) {
      await saveFileHandle(handleKey(entry.file.name, entry.file.size), entry.handle)
    }
    handlePickedFiles(picked.map((entry) => entry.file))
  }

  /** Warns when the browser says it cannot decode a picked file's format. */
  const warnIfUnplayable = (files: File[]) => {
    const unplayable = files.filter((file) => !canPlayLocalFile(file))
    if (unplayable.length === 0) return
    const extensions = Array.from(
      new Set(
        unplayable.map((file) => (/\.([a-z0-9]+)$/i.exec(file.name)?.[1] ?? 'file').toLowerCase()),
      ),
    )
    toast.notify(
      `${unplayable.length} file${
        unplayable.length === 1 ? '' : 's'
      } (${extensions.join(', ')}) may not play — this browser cannot decode that format. MP4 (H.264) and WebM play reliably; the player will say so if it fails.`,
      'info',
    )
  }

  const handlePickedFiles = (picked: File[]) => {
    const accepted = picked.filter(isLikelyVideoFile)
    const skipped = picked.length - accepted.length

    if (accepted.length === 0) {
      toast.error('None of those files look like video files.')
      return
    }
    addFiles(accepted)
    warnIfUnplayable(accepted)
    if (skipped > 0) {
      toast.notify(
        `${skipped} file${skipped === 1 ? ' was' : 's were'} skipped — not a video.`,
        'info',
      )
    }
  }

  const handleDroppedFiles = (dropped: File[]) => {
    const accepted = dropped.filter(isLikelyVideoFile)
    const skipped = dropped.length - accepted.length

    if (accepted.length === 0) {
      toast.error('None of those files look like video files.')
      return
    }
    addFiles(accepted)
    warnIfUnplayable(accepted)
    if (skipped > 0) {
      toast.notify(
        `${skipped} file${skipped === 1 ? ' was' : 's were'} skipped — not a video.`,
        'info',
      )
    }
  }

  const { isDragging, handlers: dropHandlers } = useFileDrop({
    onFiles: handleDroppedFiles,
    enabled: !busy,
  })

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy || totalToAdd === 0) return

    setBusy(true)
    setProgress({ done: 0, total: addable.length })

    const addedAt = Date.now()
    const videos: Video[] = []
    const stats = { titlesMissing: 0 }

    /* ------------------------------ YouTube links ----------------------------- */

    if (addable.length > 0) {
      const slots: Array<YouTubeVideo | null> = new Array(addable.length).fill(null)
      const playlistSlots: Array<YouTubePlaylistVideo | null> = new Array(addable.length).fill(
        null,
      )
      const mediaSlots: Array<UrlVideo | null> = new Array(addable.length).fill(null)

      await mapWithConcurrency(addable, TITLE_FETCH_CONCURRENCY, async (row, index) => {
        // A direct file link: the browser streams it, so there is no title lookup.
        if (row.mediaUrl) {
          mediaSlots[index] = {
            id: createId('vid'),
            kind: 'url',
            url: row.mediaUrl,
            title: clampTitle(titleFromMediaUrl(row.mediaUrl), 200),
            durationSeconds: null,
            addedAt: addedAt + index,
            isFavorite: false,
          }
        } else if (row.playlistId) {
          playlistSlots[index] = {
            id: createId('vid'),
            kind: 'youtube-playlist',
            youtubePlaylistId: row.playlistId,
            title: 'YouTube playlist',
            // Filled in by the embed the first time the list loads.
            items: [],
            durationSeconds: null,
            addedAt: addedAt + index,
            isFavorite: false,
          }
        } else if (row.youtubeId) {
          const youtubeId = row.youtubeId
          let title = `Video ${youtubeId}`
          let channelTitle: string | null = null

          if (fetchTitles) {
            const meta = await fetchOEmbed(youtubeId)
            if (meta) {
              title = meta.title
              channelTitle = meta.authorName
            } else {
              stats.titlesMissing += 1
            }
          }

          slots[index] = {
            id: createId('vid'),
            kind: 'youtube',
            youtubeId,
            title: clampTitle(title, 200),
            channelTitle,
            durationSeconds: null,
            addedAt: addedAt + index,
            isFavorite: false,
          }
        }

        setProgress((current) => ({ ...current, done: current.done + 1 }))
      })

      for (let i = 0; i < addable.length; i += 1) {
        const slot = mediaSlots[i] ?? slots[i] ?? playlistSlots[i]
        if (slot) videos.push(slot)
      }
    }

    /* ------------------------- Picked search results ------------------------- */

    pickable.forEach((result, index) => {
      videos.push({
        id: createId('vid'),
        kind: 'youtube',
        youtubeId: result.videoId,
        title: clampTitle(result.title, 200),
        channelTitle: result.channelTitle,
        durationSeconds: null,
        // Offset past everything already added in this batch.
        addedAt: addedAt + addable.length + index,
        isFavorite: false,
      })
    })

    /* --------------------------------- Files --------------------------------- */

    const localEntries = buildLocalVideos(files, addedAt + addable.length + pickable.length)

    for (const entry of localEntries) videos.push(entry.video)

    addVideos(playlistId, videos)

    // Attach after adding: the object URL is keyed by the video's local id.
    attachLocalVideos(localEntries)

    setBusy(false)
    onClose()

    toast.success(
      `Added ${videos.length} video${videos.length === 1 ? '' : 's'} to "${playlistTitle}".`,
    )

    if (stats.titlesMissing > 0) {
      toast.notify(
        `Could not fetch ${stats.titlesMissing} title${
          stats.titlesMissing === 1 ? '' : 's'
        } from YouTube — placeholder names were used instead.`,
        'info',
      )
    }

    if (localEntries.length > 0) {
      toast.notify(
        'Local files stay linked only while this tab is open — you will be asked to reconnect them next time.',
        'info',
      )
    }
  }

  const readyLabel =
    totalToAdd === 0
      ? 'Add videos'
      : `Add ${totalToAdd} video${totalToAdd === 1 ? '' : 's'}`

  return (
    <Modal
      open
      onClose={busy ? () => undefined : onClose}
      title="Add videos"
      description={`Paste YouTube links, direct links to a video file (.mp4, .webm), or choose files from this computer to add to "${playlistTitle}".`}
      size="wide"
      closeOnBackdrop={!busy}
      footer={
        <>
          <button type="button" className="btn btn--outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="submit"
            form={formId}
            className="btn btn--primary"
            disabled={busy || totalToAdd === 0}
          >
            {busy ? (
              <>
                <span className="spinner" />
                {progress.total > 0 ? `Fetching ${progress.done}/${progress.total}` : 'Adding…'}
              </>
            ) : (
              readyLabel
            )}
          </button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={handleSubmit}
        style={{ display: 'contents' }}
        noValidate
        {...dropHandlers}
      >
        {/* Search YouTube, which needs a Data API key supplied in Settings. */}
        <div className="field">
          <label className="field__label" htmlFor={searchId}>
            Search YouTube
          </label>
          <div className="search-row">
            <input
              id={searchId}
              className="input"
              type="search"
              value={searchQuery}
              spellCheck={false}
              disabled={busy || searching}
              placeholder="Search for a video or channel…"
              onChange={(event) => setSearchQuery(event.target.value)}
              onKeyDown={(event) => {
                // Enter searches; it must not submit the dialog.
                if (event.key !== 'Enter') return
                event.preventDefault()
                void handleSearch()
              }}
            />
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => void handleSearch()}
              disabled={busy || searching || searchQuery.trim().length === 0}
            >
              {searching ? (
                <>
                  <span className="spinner" />
                  Searching
                </>
              ) : (
                <>
                  <IconSearch size={14} />
                  Search
                </>
              )}
            </button>
          </div>

          {!searchKey ? (
            <p className="field__hint">
              Searching from here needs a YouTube Data API key, which you paste once in
              <strong> Settings → YouTube search</strong>. Without it, paste links below — or{' '}
              <a
                className="player__link"
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                  searchQuery.trim() || 'lofi',
                )}`}
                target="_blank"
                rel="noreferrer noopener"
              >
                search on YouTube
              </a>{' '}
              and copy the link.
            </p>
          ) : null}

          {searchError ? <p className="field__error">{searchError}</p> : null}

          {results.length > 0 ? (
            <ul className="search-results">
              {results.map((result) => {
                const chosen = picked.some((item) => item.videoId === result.videoId)
                const already = existingYoutubeIds.has(result.videoId)
                return (
                  <li key={result.videoId}>
                    <button
                      type="button"
                      className={`search-result${chosen ? ' is-chosen' : ''}`}
                      onClick={() => togglePicked(result)}
                      disabled={already}
                      aria-pressed={chosen}
                      title={already ? 'Already in this playlist' : result.title}
                    >
                      <span className="search-result__thumb">
                        {result.thumbnailUrl ? (
                          <img
                            src={result.thumbnailUrl}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="search-result__fallback">
                            <IconFilm size={16} />
                          </span>
                        )}
                      </span>
                      <span className="search-result__body">
                        <span className="search-result__title clamp-2">{result.title}</span>
                        <span className="search-result__sub truncate">
                          {already ? 'Already in this playlist' : (result.channelTitle ?? 'YouTube')}
                        </span>
                      </span>
                      <span className="search-result__mark" aria-hidden="true">
                        {chosen ? <IconCheck size={15} /> : <IconPlus size={15} />}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>

        <div className="field">
          <label className="field__label" htmlFor={linksId}>
            YouTube links
          </label>
          <textarea
            id={linksId}
            className="textarea"
            data-autofocus
            value={input}
            rows={4}
            spellCheck={false}
            disabled={busy}
            placeholder={'https://www.youtube.com/watch?v=dQw4w9WgXcQ\nhttps://youtu.be/aqz-KE-bpKQ'}
            style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}
            onChange={(event) => setInput(event.target.value)}
          />
          <p className="field__hint">
            One link per line. Duplicates already in this playlist are skipped automatically.
          </p>
        </div>

        {rows.length > 0 ? (
          <>
            <div className="result-list" aria-live="polite">
              {rows.map((row, index) => (
                <div className="result" key={`${row.source}-${index}`}>
                  <div className="result__thumb">
                    {row.youtubeId ? (
                      <Thumb youtubeId={row.youtubeId} alt="" quality="mq" />
                    ) : row.playlistId ? (
                      <span className="result__thumb-fallback">
                        <IconList size={16} />
                      </span>
                    ) : (
                      <span className="result__thumb-fallback">
                        <IconLink size={16} />
                      </span>
                    )}
                  </div>

                  <div className="result__body">
                    {row.status === 'ok' ? (
                      <span className="result__title">
                        {row.playlistId ? 'YouTube playlist' : 'Ready to add'}
                      </span>
                    ) : row.status === 'duplicate' ? (
                      <span className="result__title">Duplicate</span>
                    ) : (
                      <span className="result__title">Cannot use this link</span>
                    )}
                    <span className="result__sub truncate" title={row.source}>
                      {row.message ?? row.source}
                    </span>
                  </div>

                  <span
                    className={
                      'result__status ' +
                      (row.status === 'ok'
                        ? 'result__status--ok'
                        : row.status === 'duplicate'
                          ? 'result__status--dup'
                          : 'result__status--bad')
                    }
                  >
                    {row.status === 'ok' ? (
                      <IconCheck size={13} />
                    ) : row.status === 'duplicate' ? (
                      <IconInfo size={13} />
                    ) : (
                      <IconAlert size={13} />
                    )}
                  </span>
                </div>
              ))}
            </div>
            <p className="field__hint">
              {addable.length} ready
              {duplicates > 0
                ? ` · ${duplicates} duplicate${duplicates === 1 ? '' : 's'} skipped`
                : ''}
              {invalid > 0 ? ` · ${invalid} invalid` : ''}
            </p>
          </>
        ) : null}

        <div className="field">
          <span className="field__label">Local files</span>
          <div className="field__row">
            <button
              type="button"
              className="btn btn--outline btn--sm"
              disabled={busy}
              onClick={handleChooseFiles}
            >
              <IconPlus size={15} />
              Choose video files
            </button>
            <span className="field__hint" style={{ margin: 0 }}>
              MP4, WebM, MOV — whatever your browser can play.
            </span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            multiple
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => {
              addFiles(Array.from(event.target.files ?? []))
              event.target.value = ''
            }}
          />
        </div>

        {files.length > 0 ? (
          <div className="result-list">
            {files.map((file, index) => (
              <div className="result" key={`${file.name}-${file.size}-${index}`}>
                <div className="result__thumb">
                  <span className="result__thumb-fallback">
                    <IconFilm size={16} />
                  </span>
                </div>
                <div className="result__body">
                  <span className="result__title truncate">{titleFromFileName(file.name)}</span>
                  <span className="result__sub truncate" title={file.name}>
                    {formatBytes(file.size) || 'Local file'} · linked until you close this tab
                  </span>
                </div>
                <button
                  type="button"
                  className="result__remove"
                  disabled={busy}
                  onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
                  aria-label={`Remove ${file.name}`}
                >
                  <IconClose size={14} />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        {addable.length > 0 ? (
          <label className="check">
            <input
              type="checkbox"
              checked={fetchTitles}
              disabled={busy}
              onChange={(event) => setFetchTitles(event.target.checked)}
            />
            <span className="check__label">
              Fetch real titles and channel names from YouTube
              <span className="check__hint">
                Uses YouTube&apos;s public oEmbed endpoint. Turn this off to add links instantly
                while offline — videos will be named by their id.
              </span>
            </span>
          </label>
        ) : null}

        {isDragging ? (
          <div className="drop-overlay drop-overlay--fixed">
            <div className="drop-overlay__inner">
              <IconFilm size={26} />
              <strong>Drop video files here</strong>
              <span>They will be added to the list below.</span>
            </div>
          </div>
        ) : null}
      </form>
    </Modal>
  )
}
