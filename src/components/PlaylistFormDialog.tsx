import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { Modal } from './Modal'
import { clampTitle } from '../lib/format'

export interface PlaylistFormValues {
  title: string
  description: string
}

interface PlaylistFormDialogProps {
  open: boolean
  mode: 'create' | 'edit'
  initialTitle?: string
  initialDescription?: string
  videoCount?: number
  onClose: () => void
  onSubmit: (values: PlaylistFormValues) => void
}

/** Outer shell exists purely to reset the form state on every open. */
export function PlaylistFormDialog(props: PlaylistFormDialogProps) {
  if (!props.open) return null
  return <PlaylistFormDialogInner {...props} />
}

function PlaylistFormDialogInner({
  mode,
  initialTitle = '',
  initialDescription = '',
  videoCount = 0,
  onClose,
  onSubmit,
}: PlaylistFormDialogProps) {
  const [title, setTitle] = useState(initialTitle)
  const [description, setDescription] = useState(initialDescription)
  const [submitted, setSubmitted] = useState(false)

  // Unique per instance: the submit button reaches its form by id, so two open
  // dialogs must not share one.
  const formId = useId()
  const titleId = useId()
  const titleErrorId = useId()
  const descriptionId = useId()

  const isEdit = mode === 'edit'
  const titleError = title.trim().length === 0 ? 'Give your playlist a name.' : null
  const showTitleError = submitted && titleError !== null

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitted(true)
    if (titleError) return
    onSubmit({
      title: clampTitle(title, 120),
      description: clampTitle(description, 400),
    })
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isEdit ? 'Edit playlist' : 'New playlist'}
      description={
        isEdit
          ? videoCount > 0
            ? `Renaming keeps all ${videoCount} video${videoCount === 1 ? '' : 's'} in place.`
            : 'Update the name or description.'
          : 'Name it now — you can add videos straight after.'
      }
      footer={
        <>
          <button type="button" className="btn btn--outline" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form={formId} className="btn btn--primary">
            {isEdit ? 'Save changes' : 'Create playlist'}
          </button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={handleSubmit}
        style={{ display: 'contents' }}
        noValidate
      >
        <div className="field">
          <label className="field__label" htmlFor={titleId}>
            Name
          </label>
          <input
            id={titleId}
            className={`input${showTitleError ? ' input--invalid' : ''}`}
            data-autofocus
            value={title}
            maxLength={120}
            placeholder="Late night coding"
            autoComplete="off"
            aria-invalid={showTitleError}
            aria-describedby={showTitleError ? titleErrorId : undefined}
            onChange={(event) => setTitle(event.target.value)}
            onBlur={() => setSubmitted(true)}
          />
          {showTitleError ? (
            <p className="field__error" id={titleErrorId}>
              {titleError}
            </p>
          ) : (
            <p className="field__hint">Shown on the dashboard card.</p>
          )}
        </div>

        <div className="field">
          <label className="field__label" htmlFor={descriptionId}>
            Description <span style={{ color: 'var(--text-disabled)' }}>— optional</span>
          </label>
          <textarea
            id={descriptionId}
            className="textarea"
            value={description}
            maxLength={400}
            rows={3}
            placeholder="What is this collection for?"
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>

        {!isEdit ? (
          <p className="field__hint">
            Next you will paste links or choose files to fill it.
          </p>
        ) : null}
      </form>
    </Modal>
  )
}
