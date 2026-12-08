import { useMemo } from 'react'
import type { HistoryEntry } from '../types'
import { formatRelative, formatTotal, pluralize } from '../lib/format'
import { useLibrary } from '../state/LibraryProvider'
import { useConfirm } from '../state/ConfirmProvider'
import { useToast } from '../state/ToastProvider'
import { EmptyState } from './EmptyState'
import { IconArrowLeft, IconFilm, IconList, IconMonitor, IconPlay } from './Icons'

interface StatisticsPageProps {
  onBack: () => void
  onOpenVideo: (playlistId: string, videoId: string) => void
}

const LIST_LIMIT = 10

export function StatisticsPage({ onBack, onOpenVideo }: StatisticsPageProps) {
  const { playlists, history, resetHistory } = useLibrary()
  const confirm = useConfirm()
  const toast = useToast()

  const entries = useMemo<HistoryEntry[]>(() => Object.values(history), [history])

  /** Only offer Play when the playlist still holds that video. */
  const playable = useMemo(() => {
    const set = new Set<string>()
    for (const playlist of playlists) {
      for (const video of playlist.videos) set.add(`${playlist.id}:${video.id}`)
    }
    return set
  }, [playlists])

  const totals = useMemo(() => {
    let videos = 0
    for (const playlist of playlists) videos += playlist.videos.length
    const seconds = entries.reduce((sum, entry) => sum + entry.watchedSeconds, 0)
    return { videos, played: entries.length, seconds }
  }, [entries, playlists])

  const recentlyPlayed = useMemo(
    () => [...entries].sort((a, b) => b.lastPlayedAt - a.lastPlayedAt).slice(0, LIST_LIMIT),
    [entries],
  )

  const mostPlayed = useMemo(
    () =>
      [...entries]
        .sort((a, b) => b.playCount - a.playCount || b.lastPlayedAt - a.lastPlayedAt)
        .slice(0, LIST_LIMIT),
    [entries],
  )

  const handleClearHistory = async () => {
    const confirmed = await confirm({
      title: 'Clear playback history?',
      description:
        'Every recorded play and the time logged against it will be deleted. Your playlists and videos are not affected.',
      confirmLabel: 'Clear history',
      tone: 'danger',
    })
    if (!confirmed) return
    resetHistory()
    toast.success('Playback history cleared.')
  }

  const renderRow = (entry: HistoryEntry) => {
    const canPlay = playable.has(`${entry.playlistId}:${entry.videoId}`)

    return (
      <li className="history-row" key={entry.videoKey}>
        <div className="history-row__body">
          <span className="history-row__title truncate">{entry.title}</span>
          <span className="history-row__meta">
            {entry.playCount}× played · {formatRelative(entry.lastPlayedAt)}
            {entry.watchedSeconds > 0 ? ` · ${formatTotal(entry.watchedSeconds)} recorded` : ''}
          </span>
        </div>
        {canPlay ? (
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={() => onOpenVideo(entry.playlistId, entry.videoId)}
          >
            <IconPlay size={13} />
            Play
          </button>
        ) : (
          <span className="history-row__gone">Removed</span>
        )}
      </li>
    )
  }

  return (
    <main className="page">
      <div className="page__head">
        <div>
          <button type="button" className="btn btn--ghost btn--sm settings__back" onClick={onBack}>
            <IconArrowLeft size={15} />
            Back
          </button>
          <h1 className="page__title">Statistics</h1>
          <p className="page__desc">
            Recorded on this device. Nothing here is sent anywhere.
          </p>
        </div>
      </div>

      <div className="stat-row">
        <div className="stat">
          <span className="stat__icon">
            <IconList size={16} />
          </span>
          <span className="stat__value">{playlists.length}</span>
          <span className="stat__label">{pluralize(playlists.length, 'playlist')}</span>
        </div>
        <div className="stat">
          <span className="stat__icon">
            <IconFilm size={16} />
          </span>
          <span className="stat__value">{totals.videos}</span>
          <span className="stat__label">{pluralize(totals.videos, 'video')} saved</span>
        </div>
        <div className="stat">
          <span className="stat__icon">
            <IconPlay size={16} />
          </span>
          <span className="stat__value">{totals.played}</span>
          <span className="stat__label">videos played</span>
        </div>
        <div className="stat">
          <span className="stat__icon">
            <IconMonitor size={16} />
          </span>
          <span className="stat__value">{formatTotal(totals.seconds)}</span>
          <span className="stat__label">recorded by VibePlay</span>
        </div>
      </div>

      <p className="statistics__note">
        <strong>Time recorded by VibePlay</strong> is playback this app observed while the player was
        running. It is not YouTube watch time, and it includes audio playing in a background tab.
      </p>

      {entries.length === 0 ? (
        <EmptyState
          icon={<IconPlay size={24} />}
          title="Nothing played yet"
          text="Statistics appear once you start watching something."
        />
      ) : (
        <>
          <section className="settings__section">
            <h2 className="settings__heading">Recently played</h2>
            <ol className="history-list">{recentlyPlayed.map(renderRow)}</ol>
          </section>

          <section className="settings__section">
            <h2 className="settings__heading">Most played</h2>
            <ol className="history-list">{mostPlayed.map(renderRow)}</ol>
          </section>

          <section className="settings__section">
            <h2 className="settings__heading">History</h2>
            <div className="settings__row">
              <span className="settings__row-text">
                <span className="settings__row-label">Clear playback history</span>
                <span className="settings__row-hint">
                  Deletes every recorded play and its logged time. Playlists are untouched.
                </span>
              </span>
              <button
                type="button"
                className="btn btn--danger-quiet btn--sm"
                onClick={handleClearHistory}
              >
                Clear history
              </button>
            </div>
          </section>
        </>
      )}
    </main>
  )
}