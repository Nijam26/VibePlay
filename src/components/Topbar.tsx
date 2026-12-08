import { DropdownMenu } from './DropdownMenu'
import { IconDownload, IconLogo, IconSearch, IconSettings, IconUpload } from './Icons'

interface TopbarProps {
  onHome: () => void
  onExport: () => void
  onImport: () => void
  onOpenSearch: () => void
  onOpenSettings: () => void
}

export function Topbar({
  onHome,
  onExport,
  onImport,
  onOpenSearch,
  onOpenSettings,
}: TopbarProps) {
  const shortcutLabel =
    typeof navigator !== 'undefined' && navigator.userAgent.includes('Mac') ? '⌘K' : 'Ctrl K'

  return (
    <header className="topbar">
      <div className="topbar__inner">
        <button
          type="button"
          className="brand"
          onClick={onHome}
          aria-label="VibePlay — go to all playlists"
        >
          <span className="brand__mark">
            <IconLogo size={17} />
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
            <span className="brand__name">VibePlay</span>
            <span className="brand__tag">Playlists</span>
          </span>
        </button>

        {/* The open playlist's name lives in its own sidebar header, so the
            topbar stays brand-only rather than repeating it here. */}

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="topbar__search"
            onClick={onOpenSearch}
            aria-label="Search playlists and videos"
          >
            <IconSearch size={14} />
            <span>Search</span>
            <kbd className="topbar__kbd">{shortcutLabel}</kbd>
          </button>

          <DropdownMenu
            label="Library actions"
            triggerClassName="btn btn--icon"
            items={[
              {
                label: 'Export playlists…',
                icon: <IconDownload size={15} />,
                onSelect: onExport,
              },
              {
                label: 'Import playlists…',
                icon: <IconUpload size={15} />,
                onSelect: onImport,
              },
              {
                label: 'Settings',
                icon: <IconSettings size={15} />,
                onSelect: onOpenSettings,
              },
            ]}
          />
        </div>
      </div>
    </header>
  )
}