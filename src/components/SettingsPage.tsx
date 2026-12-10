import { useState } from 'react'
import type { AccentName, DensityName, ThemeName } from '../lib/storage'
import { clearAllData } from '../lib/storage'
import { useProgress } from '../state/LibraryProvider'
import { useSettings } from '../state/SettingsProvider'
import { useConfirm } from '../state/ConfirmProvider'
import { useToast } from '../state/ToastProvider'
import { ShortcutsDialog } from './ShortcutsDialog'
import { IconArrowLeft, IconDownload, IconHelp, IconUpload } from './Icons'

interface SettingsPageProps {
  onBack: () => void
  onExport: () => void
  onImport: () => void
}

const THEMES: Array<{ value: ThemeName; label: string }> = [
  { value: 'dark', label: 'Dark' },
  { value: 'amoled', label: 'AMOLED' },
  { value: 'midnight', label: 'Midnight' },
  { value: 'slate', label: 'Slate' },
  { value: 'light', label: 'Light' },
]

const DENSITIES: Array<{ value: DensityName; label: string }> = [
  { value: 'comfortable', label: 'Comfortable' },
  { value: 'compact', label: 'Compact' },
]

const ACCENTS: AccentName[] = ['purple', 'blue', 'green', 'amber']

/** Shown in the colour pickers when no custom value is set. */
const PRESET_ACCENT_HEX: Record<AccentName, string> = {
  purple: '#7c5cff',
  blue: '#4f8cff',
  green: '#3fae6f',
  amber: '#d9a441',
}

const PRESET_BASE_HEX: Record<ThemeName, string> = {
  dark: '#17171a',
  amoled: '#000000',
  midnight: '#0d1117',
  slate: '#1b1d21',
  light: '#f4f5f7',
}

export function SettingsPage({ onBack, onExport, onImport }: SettingsPageProps) {
  const { settings, update } = useSettings()
  const { resetProgress } = useProgress()
  const confirm = useConfirm()
  const toast = useToast()
  const [helpOpen, setHelpOpen] = useState(false)
  // Draft so the key is only written on Save, not on every keystroke.
  const [apiKeyDraft, setApiKeyDraft] = useState(settings.youtubeApiKey ?? '')

  const handleClearHistory = async () => {
    const confirmed = await confirm({
      title: 'Clear playback history?',
      description:
        'Saved positions and resume points are deleted. Your playlists and videos are not affected.',
      confirmLabel: 'Clear history',
      tone: 'danger',
    })
    if (!confirmed) return
    resetProgress()
    toast.success('Playback history cleared.')
  }

  const handleClearAll = async () => {
    const confirmed = await confirm({
      title: 'Delete all VibePlay data?',
      description:
        'Every playlist, video, saved position and setting in this browser is deleted. This cannot be undone.',
      confirmLabel: 'Delete everything',
      tone: 'danger',
    })
    if (!confirmed) return
    clearAllData()
    window.location.reload()
  }

  return (
    <main className="page page--settings">
      <div className="page__head">
        <div>
          <button type="button" className="btn btn--ghost btn--sm settings__back" onClick={onBack}>
            <IconArrowLeft size={15} />
            Back
          </button>
          <h1 className="page__title">Settings</h1>
          <p className="page__desc">Stored in this browser, alongside your playlists.</p>
        </div>
      </div>

      <section className="settings__section">
        <h2 className="settings__heading">Playback</h2>

        <label className="settings__row">
          <span className="settings__row-text">
            <span className="settings__row-label">Autoplay next video</span>
            <span className="settings__row-hint">
              Continue to the next video when one finishes. Turning this off stops at the end of
              each video.
            </span>
          </span>
          <input
            type="checkbox"
            className="settings__toggle"
            checked={settings.autoplayNext}
            onChange={(event) => update({ autoplayNext: event.target.checked })}
          />
        </label>

        <label className="settings__row">
          <span className="settings__row-text">
            <span className="settings__row-label">Remember playback position</span>
            <span className="settings__row-hint">
              Resume videos where you left off. Turning this off also stops recording positions.
            </span>
          </span>
          <input
            type="checkbox"
            className="settings__toggle"
            checked={settings.rememberPosition}
            onChange={(event) => update({ rememberPosition: event.target.checked })}
          />
        </label>

        <div className="settings__row">
          <span className="settings__row-text">
            <span className="settings__row-label">Keyboard shortcuts</span>
            <span className="settings__row-hint">See every shortcut the player responds to.</span>
          </span>
          <button
            type="button"
            className="btn btn--outline btn--sm"
            onClick={() => setHelpOpen(true)}
          >
            <IconHelp size={15} />
            View
          </button>
        </div>
      </section>

      <section className="settings__section">
        <h2 className="settings__heading">Appearance</h2>

        <div className="settings__row">
          <span className="settings__row-text">
            <span className="settings__row-label">Theme</span>
            <span className="settings__row-hint">
              AMOLED uses true black, for OLED screens and low-light use.
            </span>
          </span>
          <div className="segmented" role="group" aria-label="Theme">
            {THEMES.map((theme) => (
              <button
                key={theme.value}
                type="button"
                className={`segmented__item${settings.theme === theme.value ? ' is-active' : ''}`}
                aria-pressed={settings.theme === theme.value}
                // Choosing a preset clears the custom background, so the change
                // is visible instead of being silently overridden.
                onClick={() => update({ theme: theme.value, customBase: null })}
              >
                {theme.label}
              </button>
            ))}
          </div>
        </div>

        <div className="settings__row">
          <span className="settings__row-text">
            <span className="settings__row-label">Accent colour</span>
            <span className="settings__row-hint">Used for primary actions and active state.</span>
          </span>
          <div className="settings__swatches" role="group" aria-label="Accent colour">
            {ACCENTS.map((accent) => (
              <button
                key={accent}
                type="button"
                className={`settings__swatch settings__swatch--${accent}${
                  settings.accent === accent ? ' is-active' : ''
                }`}
                aria-pressed={settings.accent === accent}
                aria-label={`${accent} accent`}
                title={accent}
                onClick={() => update({ accent, customAccent: null })}
              />
            ))}
          </div>
        </div>

        <div className="settings__row">
          <span className="settings__row-text">
            <span className="settings__row-label">Queue density</span>
            <span className="settings__row-hint">How tightly the video list is packed.</span>
          </span>
          <div className="segmented" role="group" aria-label="Queue density">
            {DENSITIES.map((density) => (
              <button
                key={density.value}
                type="button"
                className={`segmented__item${
                  settings.density === density.value ? ' is-active' : ''
                }`}
                aria-pressed={settings.density === density.value}
                onClick={() => update({ density: density.value })}
              >
                {density.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="settings__section">
        <h2 className="settings__heading">Custom theme</h2>

        <div className="settings__row">
          <span className="settings__row-text">
            <span className="settings__row-label">Your own colours</span>
            <span className="settings__row-hint">
              Pick any accent and background. They apply everywhere — dashboard, playlist and
              player — and override the presets above while they are set.
            </span>
          </span>
          <div className="theme-picker">
            <label className="theme-picker__field">
              <input
                type="color"
                className="theme-picker__input"
                value={settings.customAccent ?? PRESET_ACCENT_HEX[settings.accent]}
                aria-label="Custom accent colour"
                onChange={(event) => update({ customAccent: event.target.value })}
              />
              <span className="theme-picker__label">Accent</span>
            </label>

            <label className="theme-picker__field">
              <input
                type="color"
                className="theme-picker__input"
                value={settings.customBase ?? PRESET_BASE_HEX[settings.theme]}
                aria-label="Custom background colour"
                onChange={(event) => update({ customBase: event.target.value })}
              />
              <span className="theme-picker__label">Background</span>
            </label>

            {settings.customAccent || settings.customBase ? (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => update({ customAccent: null, customBase: null })}
              >
                Reset
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <section className="settings__section">
        <h2 className="settings__heading">YouTube search</h2>

        <div className="settings__row">
          <span className="settings__row-text">
            <span className="settings__row-label">Data API key</span>
            <span className="settings__row-hint">
              Lets you search YouTube from inside the add-videos dialog. It is stored only in this
              browser — never in the app's code. Each search costs 100 of the default 10,000 daily
              quota units, so roughly 100 searches a day.{' '}
              <a
                className="player__link"
                href="https://console.cloud.google.com/apis/library/youtube.googleapis.com"
                target="_blank"
                rel="noreferrer noopener"
              >
                Get a key
              </a>{' '}
              — enable <strong>YouTube Data API v3</strong>, then create an API key under
              Credentials.
            </span>
          </span>
          <div className="settings__key">
            <input
              type="password"
              className="input settings__key-input"
              value={apiKeyDraft}
              placeholder="AIza…"
              spellCheck={false}
              autoComplete="off"
              aria-label="YouTube Data API key"
              onChange={(event) => setApiKeyDraft(event.target.value)}
            />
            <button
              type="button"
              className="btn btn--outline btn--sm"
              onClick={() => {
                update({ youtubeApiKey: apiKeyDraft.trim() || null })
                toast.success(apiKeyDraft.trim() ? 'Search key saved.' : 'Search key removed.')
              }}
            >
              Save
            </button>
            {settings.youtubeApiKey ? (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  setApiKeyDraft('')
                  update({ youtubeApiKey: null })
                  toast.notify('Search key removed.', 'info')
                }}
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <section className="settings__section">
        <h2 className="settings__heading">Data</h2>

        <div className="settings__row">
          <span className="settings__row-text">
            <span className="settings__row-label">Export playlists</span>
            <span className="settings__row-hint">
              Download every playlist as a JSON file you can import elsewhere.
            </span>
          </span>
          <button type="button" className="btn btn--outline btn--sm" onClick={onExport}>
            <IconDownload size={15} />
            Export
          </button>
        </div>

        <div className="settings__row">
          <span className="settings__row-text">
            <span className="settings__row-label">Import playlists</span>
            <span className="settings__row-hint">
              Merge or replace your library from a backup file.
            </span>
          </span>
          <button type="button" className="btn btn--outline btn--sm" onClick={onImport}>
            <IconUpload size={15} />
            Import
          </button>
        </div>

        <div className="settings__row">
          <span className="settings__row-text">
            <span className="settings__row-label">Clear playback history</span>
            <span className="settings__row-hint">
              Deletes saved positions and resume points. Playlists are untouched.
            </span>
          </span>
          <button type="button" className="btn btn--danger-quiet btn--sm" onClick={handleClearHistory}>
            Clear history
          </button>
        </div>

        <div className="settings__row">
          <span className="settings__row-text">
            <span className="settings__row-label">Delete all data</span>
            <span className="settings__row-hint">
              Removes every playlist, video and setting from this browser.
            </span>
          </span>
          <button type="button" className="btn btn--danger btn--sm" onClick={handleClearAll}>
            Delete all
          </button>
        </div>
      </section>

      <ShortcutsDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
    </main>
  )
}