import { useMemo } from 'react'
import { collectionById, collectItems } from '../lib/collections'
import { pluralize } from '../lib/format'
import { useLibrary, useProgress } from '../state/LibraryProvider'
import { EmptyState } from './EmptyState'
import { VideoTile } from './VideoTile'
import { IconArrowLeft, IconList } from './Icons'

interface CollectionPageProps {
  collectionId: string
  onBack: () => void
  onOpenVideo: (playlistId: string, videoId: string) => void
}

/** A virtual view over local data. Nothing here writes back to the playlists. */
export function CollectionPage({ collectionId, onBack, onOpenVideo }: CollectionPageProps) {
  const { playlists, history } = useLibrary()
  const { progress } = useProgress()

  const definition = useMemo(() => collectionById(collectionId), [collectionId])

  const items = useMemo(
    () => (definition ? collectItems(definition.id, playlists, progress, history) : []),
    [definition, history, playlists, progress],
  )

  if (!definition) {
    return (
      <main className="page">
        <EmptyState
          icon={<IconList size={24} />}
          title="Unknown collection"
          text="That collection does not exist."
          action={
            <button type="button" className="btn btn--primary" onClick={onBack}>
              Back to all playlists
            </button>
          }
        />
      </main>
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
          <h1 className="page__title">{definition.title}</h1>
          <p className="page__desc">
            {definition.description}{' '}
            {items.length > 0
              ? `${items.length} ${pluralize(items.length, 'video')}.`
              : 'Nothing here right now.'}
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<IconList size={24} />}
          title="Nothing in this collection"
          text="It fills up as you add and watch videos."
        />
      ) : (
        <div className="v-rail v-rail--wrap">
          {items.map((item) => (
            <VideoTile
              key={`${item.playlistId}:${item.video.id}`}
              video={item.video}
              playlistTitle={item.playlistTitle}
              percent={item.percent}
              onOpen={() => onOpenVideo(item.playlistId, item.video.id)}
            />
          ))}
        </div>
      )}
    </main>
  )
}