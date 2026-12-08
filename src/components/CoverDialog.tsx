import { useState } from 'react'
import type { Playlist } from '../types'
import { Modal } from './Modal'
import { Thumb } from './Thumb'
import { IconFilm, IconList } from './Icons'

interface CoverDialogProps {
  open: boolean
  playlist: Playlist
  onClose: () => void
  onApply: (patch: { coverVideoId: string | null; customCoverUrl: string | null }) => void
}

export function CoverDialog(props: CoverDialogProps) {
  if (!props.open) return null
  return <CoverDialogInner {...props} />
}

function CoverDialogInner({ playlist, onClose, onApply }: CoverDialogProps) {
  const [url, setUrl] = useState(playlist.customCoverUrl ?? '')
  const [error, setError] = useState<string | null>(null)

  const applyUrl = () => {
    const value = url.trim()
    if (!value) {
      setError('Paste an image URL, or pick a video below.')
      return
    }
    // Match the storage rule: only real web URLs survive a reload anyway, so
    // refuse anything else here rather than accepting it and losing it later.
    try {
      const parsed = new URL(value)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setError('The URL must start with http:// or https://')
        return
      }
    } catch {
      setError('That does not look like a valid URL.')
      return
    }
    setError(null)
    onApply({ coverVideoId: null, customCoverUrl: value })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Playlist cover"
      description="Use a video's thumbnail from this playlist, or paste an image URL."
      size="wide"
      footer={
        <>
          <button
            type="button"
            className="btn btn--outline"
            onClick={() => onApply({ coverVideoId: null, customCoverUrl: null })}
          >
            Use first video
          </button>
          <button type="button" className="btn btn--outline" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={applyUrl}>
            Use image URL
          </button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="cover-url">
          Image URL
        </label>
        <input
          id="cover-url"
          className={`input${error ? ' input--invalid' : ''}`}
          data-autofocus
          value={url}
          spellCheck={false}
          placeholder="https://example.com/cover.jpg"
          onChange={(event) => {
            setUrl(event.target.value)
            setError(null)
          }}
        />
        {error ? <p className="field__error">{error}</p> : null}
      </div>

      <div className="field">
        <span className="field__label">Or pick a video</span>
        {playlist.videos.length === 0 ? (
          <p className="field__hint">
            This playlist has no videos yet, so there is nothing to choose from.
          </p>
        ) : (
          <div className="cover-picker">
            {playlist.videos.map((video) => (
              <button
                key={video.id}
                type="button"
                className={`cover-picker__item${
                  playlist.coverVideoId === video.id ? ' is-active' : ''
                }`}
                aria-pressed={playlist.coverVideoId === video.id}
                title={video.title}
                onClick={() => onApply({ coverVideoId: video.id, customCoverUrl: null })}
              >
                {video.kind === 'youtube' ? (
                  <Thumb youtubeId={video.youtubeId} alt="" quality="mq" />
                ) : (
                  <span className="cover-picker__local" aria-hidden="true">
                    <IconFilm size={16} />
                  </span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      <p className="field__hint">
        <IconList size={13} /> Covers are stored as metadata only — no images are uploaded
        anywhere.
      </p>
    </Modal>
  )
}
