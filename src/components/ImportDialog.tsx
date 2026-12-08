import type { BackupSummary } from '../lib/backup'
import { Modal } from './Modal'

interface ImportDialogProps {
  open: boolean
  fileName: string
  summary: BackupSummary | null
  onClose: () => void
  onMerge: () => void
  onReplace: () => void
}

function count(value: number, singular: string): string {
  return `${value} ${singular}${value === 1 ? '' : 's'}`
}

export function ImportDialog({
  open,
  fileName,
  summary,
  onClose,
  onMerge,
  onReplace,
}: ImportDialogProps) {
  if (!open || !summary) return null

  return (
    <Modal
      open
      onClose={onClose}
      title="Import playlists"
      description={`Found ${count(summary.playlists, 'playlist')} and ${count(
        summary.videos,
        'video',
      )} in "${fileName}".`}
      footer={
        <>
          <button type="button" className="btn btn--outline" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn--danger-quiet" onClick={onReplace}>
            Replace
          </button>
          <button type="button" className="btn btn--primary" onClick={onMerge}>
            Merge
          </button>
        </>
      }
    >
      <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
        <strong style={{ color: 'var(--text-primary)' }}>Merge</strong> keeps everything you already
        have and adds only the playlists that are new, matching them by id — so importing the same
        file twice adds nothing.
      </p>
      <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
        <strong style={{ color: 'var(--text-primary)' }}>Replace</strong> deletes your current
        playlists and keeps only the ones in this file. You will be asked to confirm.
      </p>
      {summary.notes > 0 || summary.bookmarks > 0 || summary.historyEntries > 0 ? (
        <p className="field__hint">
          Also included: {count(summary.notes, 'note')}, {count(summary.bookmarks, 'bookmark')} and{' '}
          {summary.historyEntries} history {summary.historyEntries === 1 ? 'entry' : 'entries'}
          {summary.includesSettings ? ', plus your settings' : ''}.
        </p>
      ) : null}

      <p className="field__hint">
        Settings only change on <strong>Replace</strong> — merging never rethemes the app.
      </p>

      {summary.localVideos > 0 ? (
        <p className="field__hint">
          This file references {count(summary.localVideos, 'local video')}. Local files only exist on
          the computer that holds them, so those entries will need reconnecting before they play.
        </p>
      ) : null}
    </Modal>
  )
}