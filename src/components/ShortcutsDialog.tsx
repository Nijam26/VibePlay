import { Modal } from './Modal'

interface ShortcutsDialogProps {
  open: boolean
  onClose: () => void
}

interface Shortcut {
  keys: string
  action: string
}

interface ShortcutGroup {
  title: string
  items: Shortcut[]
}

/**
 * The single source of truth for what the keyboard does.
 *
 * The player binds these keys and the transport shows a "? all shortcuts" link,
 * so keeping the list here means the panel can never drift from the bindings.
 */
const GROUPS: ShortcutGroup[] = [
  {
    title: 'Playback',
    items: [
      { keys: 'Space or K', action: 'Play or pause' },
      { keys: '↑ or ↓', action: 'Previous or next video' },
      { keys: '← or →', action: 'Seek 5 seconds' },
      { keys: 'M', action: 'Mute or unmute' },
    ],
  },
  {
    title: 'Playlist',
    items: [
      { keys: 'R', action: 'Cycle repeat: off, all, one' },
      { keys: 'S', action: 'Toggle shuffle' },
      { keys: 'B', action: 'Bookmark the current timestamp' },
    ],
  },
  {
    title: 'View and app',
    items: [
      { keys: 'F', action: 'Toggle theater mode' },
      { keys: '?', action: 'Show this list' },
      { keys: 'Ctrl or Cmd + K', action: 'Search and commands' },
      { keys: 'Esc', action: 'Close any dialog' },
    ],
  },
]

export function ShortcutsDialog({ open, onClose }: ShortcutsDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts"
      description="These work while a playlist is open, and are ignored while you are typing."
      footer={
        <button type="button" className="btn btn--outline" onClick={onClose}>
          Close
        </button>
      }
    >
      {GROUPS.map((group) => (
        <section className="shortcut-group" key={group.title}>
          <h3 className="shortcut-group__title">{group.title}</h3>
          <dl className="shortcut-list">
            {group.items.map((item) => (
              <div className="shortcut-list__row" key={item.keys}>
                <dt>
                  <kbd>{item.keys}</kbd>
                </dt>
                <dd>{item.action}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </Modal>
  )
}