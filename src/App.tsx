import { useCallback, useEffect, useRef, useState } from 'react'
import type { Playlist } from './types'
import { pluralize } from './lib/format'
import { downloadBackup, parseBackup, summarize } from './lib/backup'
import type { BackupSummary, ParsedBackup } from './lib/backup'
import { useHashRoute } from './hooks/useHashRoute'
import { useLibrary } from './state/LibraryProvider'
import { useSettings } from './state/SettingsProvider'
import { LIBRARY_VERSION as LIBRARY_VERSION_CURRENT } from './lib/storage'
import { useConfirm } from './state/ConfirmProvider'
import { useToast } from './state/ToastProvider'
import { AddVideosDialog } from './components/AddVideosDialog'
import { CollectionPage } from './components/CollectionPage'
import { CommandPalette } from './components/CommandPalette'
import { CoverDialog } from './components/CoverDialog'
import { Dashboard } from './components/Dashboard'
import { ImportDialog } from './components/ImportDialog'
import { PlaylistFormDialog } from './components/PlaylistFormDialog'
import type { PlaylistFormValues } from './components/PlaylistFormDialog'
import { SettingsPage } from './components/SettingsPage'
import { StatisticsPage } from './components/StatisticsPage'
import { Studio } from './components/Studio'
import { Topbar } from './components/Topbar'

export function App() {
  const {
    playlists,
    history,
    notes,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    togglePinned,
    setPlaylistCover,
    importLibrary,
    importExtras,
  } = useLibrary()
  const { settings, update: updateSettings } = useSettings()
  const { route, navigate } = useHashRoute()
  const confirm = useConfirm()
  const toast = useToast()

  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Playlist | null>(null)
  /** Playlist whose cover is being changed. */
  const [coverTarget, setCoverTarget] = useState<Playlist | null>(null)
  /** Playlist that should immediately prompt for videos (right after creation). */
  const [pendingAddId, setPendingAddId] = useState<string | null>(null)
  /**
   * The playlist the player view stays mounted for, even while you are on the
   * dashboard. Keeping it mounted — and merely restyling it into the mini
   * player — is what lets playback continue: an <iframe> that is moved or
   * unmounted loses its browsing context and the video dies with it.
   */
  const [lastPlaylistId, setLastPlaylistId] = useState<string | null>(null)

  const importInputRef = useRef<HTMLInputElement | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  /** Bumped to ask the open playlist to show its add-videos dialog. */
  const [addVideosRequest, setAddVideosRequest] = useState(0)
  /** A video the user asked for from a dashboard rail, applied once by Studio. */
  const [focusTarget, setFocusTarget] = useState<{
    playlistId: string
    videoId: string
  } | null>(null)
  const [pendingImport, setPendingImport] = useState<{
    data: ParsedBackup
    summary: BackupSummary
    fileName: string
  } | null>(null)

  const routePlaylistId = route.name === 'playlist' ? route.playlistId : null

  useEffect(() => {
    if (routePlaylistId) setLastPlaylistId(routePlaylistId)
  }, [routePlaylistId])

  // Falls back to the playlist we were last in, so it can stay mounted collapsed.
  const studioPlaylistId = routePlaylistId ?? lastPlaylistId
  const studioPlaylist =
    studioPlaylistId === null
      ? null
      : (playlists.find((playlist) => playlist.id === studioPlaylistId) ?? null)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [route])

  // Dropping a file anywhere outside a drop target would make the browser
  // navigate to that file and lose the app, so suppress the default for file
  // drags. The drop zones handle their own drops on top of this.
  useEffect(() => {
    const blockFileDrop = (event: DragEvent) => {
      const types = event.dataTransfer?.types
      if (types && Array.from(types).includes('Files')) event.preventDefault()
    }
    window.addEventListener('dragover', blockFileDrop)
    window.addEventListener('drop', blockFileDrop)
    return () => {
      window.removeEventListener('dragover', blockFileDrop)
      window.removeEventListener('drop', blockFileDrop)
    }
  }, [])

  // Ctrl/Cmd+K opens the palette from anywhere. PlayerPane ignores chords with a
  // modifier, so there is no conflict with the player shortcuts.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return
      if (event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      setPaletteOpen((current) => !current)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const goHome = useCallback(() => navigate({ name: 'dashboard' }), [navigate])

  const openPlaylistById = useCallback(
    (playlistId: string) => navigate({ name: 'playlist', playlistId }),
    [navigate],
  )

  /** Opens a playlist and asks it to select one particular video. */
  const openPlaylistAt = useCallback(
    (playlistId: string, videoId: string) => {
      setFocusTarget({ playlistId, videoId })
      navigate({ name: 'playlist', playlistId })
    },
    [navigate],
  )

  const clearFocusTarget = useCallback(() => setFocusTarget(null), [])

  const forgetPlaylist = useCallback((playlistId: string) => {
    setLastPlaylistId((current) => (current === playlistId ? null : current))
  }, [])

  /* ------------------------------- creating ------------------------------- */

  const handleCreateSubmit = useCallback(
    (values: PlaylistFormValues) => {
      const id = createPlaylist(values)
      setCreateOpen(false)
      navigate({ name: 'playlist', playlistId: id })
      setPendingAddId(id)
      toast.success(`Created "${values.title}".`)
    },
    [createPlaylist, navigate, toast],
  )

  /* -------------------------------- editing ------------------------------- */

  const handleEditSubmit = useCallback(
    (values: PlaylistFormValues) => {
      if (!editing) return
      updatePlaylist(editing.id, values)
      setEditing(null)
      toast.success('Playlist updated.')
    },
    [editing, toast, updatePlaylist],
  )

  /* ------------------------------- deleting ------------------------------- */

  const confirmAndDelete = useCallback(
    async (playlist: Playlist) => {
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
      forgetPlaylist(playlist.id)
      toast.success(`Deleted "${playlist.title}".`)

      // Do not leave the user staring at a deleted playlist.
      if (route.name === 'playlist' && route.playlistId === playlist.id) {
        navigate({ name: 'dashboard' })
      }
    },
    [confirm, deletePlaylist, forgetPlaylist, navigate, route, toast],
  )

  const handleStudioDeleted = useCallback(() => {
    if (studioPlaylistId) forgetPlaylist(studioPlaylistId)
    goHome()
  }, [forgetPlaylist, goHome, studioPlaylistId])

  /* ---------------------------- export / import ---------------------------- */

  const handleExport = useCallback(() => {
    if (playlists.length === 0) {
      toast.error('There is nothing to export yet.')
      return
    }
    // Everything the app persists travels together, so a restore is complete.
    downloadBackup({
      library: { version: LIBRARY_VERSION_CURRENT, playlists },
      settings,
      notes,
      history,
    })
    toast.success(
      `Exported ${playlists.length} ${pluralize(playlists.length, 'playlist')}, notes and history.`,
    )
  }, [history, notes, playlists, settings, toast])

  const handleImportFile = useCallback(
    async (file: File) => {
      let text: string
      try {
        text = await file.text()
      } catch {
        toast.error('That file could not be read.')
        return
      }
      const result = parseBackup(text)
      if (!result.ok) {
        toast.error(result.error)
        return
      }
      setPendingImport({
        data: result.data,
        summary: summarize(result.data),
        fileName: file.name,
      })
    },
    [toast],
  )

  const handleImportMerge = useCallback(() => {
    if (!pendingImport) return
    const { added, skipped } = importLibrary(pendingImport.data.library, 'merge')
    // Merge fills gaps only, so notes you have edited since are never overwritten.
    importExtras(
      { notes: pendingImport.data.notes, history: pendingImport.data.history },
      'merge',
    )
    setPendingImport(null)

    if (added === 0) {
      toast.notify(
        `Nothing new — ${skipped} ${pluralize(skipped, 'playlist')} already here.`,
        'info',
      )
      return
    }
    toast.success(
      `Imported ${added} ${pluralize(added, 'playlist')}${
        skipped > 0 ? ` · ${skipped} already present` : ''
      }.`,
    )
  }, [importExtras, importLibrary, pendingImport, toast])

  const handleImportReplace = useCallback(async () => {
    if (!pendingImport) return

    // Close the import dialog first: only one modal may be open at a time.
    const pending = pendingImport
    setPendingImport(null)

    const confirmed = await confirm({
      title: 'Replace your whole library?',
      description: `Your current playlists will be deleted and replaced by the ${pending.summary.playlists} in "${pending.fileName}". This cannot be undone.`,
      detail: `${pending.summary.playlists} playlists · ${pending.summary.videos} videos`,
      confirmLabel: 'Replace everything',
      tone: 'danger',
    })
    if (!confirmed) {
      setPendingImport(pending)
      return
    }

    const { added } = importLibrary(pending.data.library, 'replace')
    importExtras({ notes: pending.data.notes, history: pending.data.history }, 'replace')
    // Settings only travel on Replace: a merge must not silently retheme the app.
    if (pending.data.settings) updateSettings(pending.data.settings)
    toast.success(`Replaced your library with ${added} ${pluralize(added, 'playlist')}.`)
  }, [confirm, importExtras, importLibrary, pendingImport, toast, updateSettings])

  const pendingAddPlaylist =
    pendingAddId === null
      ? null
      : (playlists.find((playlist) => playlist.id === pendingAddId) ?? null)

  // Inside a playlist the sidebar says where you are and offers Back, and a
  // collection has its own Back button, so the topbar is dropped in both cases
  // and the content takes the full window height.
  const hideTopbar = route.name === 'playlist' || route.name === 'collection'

  return (
    <div className={`shell${hideTopbar ? ' shell--noheader' : ''}`}>
      {hideTopbar ? null : (
        <Topbar
          onHome={goHome}
          onExport={handleExport}
          onImport={() => importInputRef.current?.click()}
          onOpenSearch={() => setPaletteOpen(true)}
          onOpenSettings={() => navigate({ name: 'settings' })}
        />
      )}

      <input
        ref={importInputRef}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void handleImportFile(file)
        }}
      />

      {route.name === 'dashboard' ? (
        <Dashboard
          onOpen={openPlaylistById}
          onCreate={() => setCreateOpen(true)}
          onEdit={setEditing}
          onDelete={confirmAndDelete}
          onTogglePin={(playlist) => togglePinned(playlist.id)}
          onOpenCollection={(collectionId) =>
            navigate({ name: 'collection', collectionId })
          }
          onChangeCover={setCoverTarget}
        />
      ) : null}

      {route.name === 'settings' ? (
        <SettingsPage
          onBack={goHome}
          onExport={handleExport}
          onImport={() => importInputRef.current?.click()}
        />
      ) : null}

      {route.name === 'stats' ? (
        <StatisticsPage onBack={goHome} onOpenVideo={openPlaylistAt} />
      ) : null}

      {route.name === 'collection' ? (
        <CollectionPage
          collectionId={route.collectionId}
          onBack={goHome}
          onOpenVideo={openPlaylistAt}
        />
      ) : null}

      {/* Stays mounted across navigation; `collapsed` restyles it into the mini
          player instead of moving the player element anywhere. */}
      {studioPlaylist ? (
        <Studio
          playlistId={studioPlaylist.id}
          collapsed={route.name !== 'playlist'}
          onBack={goHome}
          onExpand={() => openPlaylistById(studioPlaylist.id)}
          onDeleted={handleStudioDeleted}
          focusVideoId={
            focusTarget && focusTarget.playlistId === studioPlaylist.id
              ? focusTarget.videoId
              : null
          }
          onFocusConsumed={clearFocusTarget}
          addVideosRequest={addVideosRequest}
        />
      ) : null}

      <PlaylistFormDialog
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreateSubmit}
      />

      <PlaylistFormDialog
        open={editing !== null}
        mode="edit"
        initialTitle={editing?.title ?? ''}
        initialDescription={editing?.description ?? ''}
        videoCount={editing?.videos.length ?? 0}
        onClose={() => setEditing(null)}
        onSubmit={handleEditSubmit}
      />

      {coverTarget ? (
        <CoverDialog
          open
          playlist={coverTarget}
          onClose={() => setCoverTarget(null)}
          onApply={(patch) => {
            setPlaylistCover(coverTarget.id, patch)
            setCoverTarget(null)
            toast.success('Cover updated.')
          }}
        />
      ) : null}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onGoHome={goHome}
        onCreatePlaylist={() => setCreateOpen(true)}
        onOpenPlaylist={openPlaylistById}
        onOpenVideo={openPlaylistAt}
        onAddVideos={studioPlaylist ? () => setAddVideosRequest((count) => count + 1) : null}
        onOpenSettings={() => navigate({ name: 'settings' })}
        onOpenStats={() => navigate({ name: 'stats' })}
        onOpenFavorites={() => navigate({ name: 'collection', collectionId: 'favorites' })}
      />

      <ImportDialog
        open={pendingImport !== null}
        fileName={pendingImport?.fileName ?? ''}
        summary={pendingImport?.summary ?? null}
        onClose={() => setPendingImport(null)}
        onMerge={handleImportMerge}
        onReplace={() => void handleImportReplace()}
      />

      {pendingAddPlaylist ? (
        <AddVideosDialog
          open
          playlistId={pendingAddPlaylist.id}
          playlistTitle={pendingAddPlaylist.title}
          existingYoutubeIds={
            new Set(
              pendingAddPlaylist.videos
                .filter((video) => video.kind === 'youtube')
                .map((video) => video.youtubeId),
            )
          }
          existingPlaylistIds={
            new Set(
              pendingAddPlaylist.videos
                .filter((video) => video.kind === 'youtube-playlist')
                .map((video) => video.youtubePlaylistId),
            )
          }
          onClose={() => setPendingAddId(null)}
        />
      ) : null}
    </div>
  )
}
