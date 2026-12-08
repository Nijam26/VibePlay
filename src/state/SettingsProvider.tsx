import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { DEFAULT_PREFERENCES, loadPreferences, savePreferences } from '../lib/storage'
import { ACCENT_VAR_NAMES, BASE_VAR_NAMES, accentVars, baseVars } from '../lib/color'
import type { Preferences, SectionId } from '../lib/storage'

interface SettingsApi {
  settings: Preferences
  /** Merges a patch, persists it, and applies appearance immediately. */
  update: (patch: Partial<Preferences>) => void
  /** True when the dashboard section is collapsed. */
  isSectionCollapsed: (id: SectionId) => boolean
  toggleSection: (id: SectionId) => void
}

const SettingsContext = createContext<SettingsApi | null>(null)

/**
 * Owns the user-facing settings (spec §7) and mirrors the appearance ones onto
 * the document root, so the theme, accent and density are pure CSS.
 *
 * Repeat and shuffle stay in PlaybackProvider: they are playback state rather
 * than settings, and both writers persist through the same merging
 * `savePreferences`, so neither can clobber the other's fields.
 */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Preferences>(() => loadPreferences())

  const update = useCallback((patch: Partial<Preferences>) => {
    setSettings((current) => ({ ...current, ...patch }))
    savePreferences(patch)
  }, [])

  const isSectionCollapsed = useCallback(
    (id: SectionId) => settings.collapsedSections.includes(id),
    [settings.collapsedSections],
  )

  const toggleSection = useCallback((id: SectionId) => {
    setSettings((current) => {
      const collapsed = current.collapsedSections.includes(id)
      const collapsedSections = collapsed
        ? current.collapsedSections.filter((entry) => entry !== id)
        : [...current.collapsedSections, id]
      savePreferences({ collapsedSections })
      return { ...current, collapsedSections }
    })
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = settings.theme
    // "custom" has no stylesheet rules: the values are set inline below, which
    // wins over the preset blocks anyway.
    root.dataset.accent = settings.customAccent ? 'custom' : settings.accent
    root.dataset.density = settings.density

    const applyVars = (names: string[], vars: Record<string, string> | null) => {
      for (const name of names) {
        if (vars) root.style.setProperty(name, vars[name])
        else root.style.removeProperty(name)
      }
    }

    applyVars(
      ACCENT_VAR_NAMES,
      settings.customAccent ? accentVars(settings.customAccent) : null,
    )
    applyVars(BASE_VAR_NAMES, settings.customBase ? baseVars(settings.customBase) : null)

    // Keep the browser's own chrome (address bar on a phone) in step with the
    // theme. Read back the resolved value so presets and custom colours both work.
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (meta) {
      const resolved = getComputedStyle(root).getPropertyValue('--bg-base').trim()
      if (resolved) meta.content = resolved
    }
  }, [
    settings.theme,
    settings.accent,
    settings.density,
    settings.customAccent,
    settings.customBase,
  ])

  const api = useMemo<SettingsApi>(
    () => ({ settings, update, isSectionCollapsed, toggleSection }),
    [settings, update, isSectionCollapsed, toggleSection],
  )

  return <SettingsContext.Provider value={api}>{children}</SettingsContext.Provider>
}

export function useSettings(): SettingsApi {
  const context = useContext(SettingsContext)
  if (!context) throw new Error('useSettings must be used inside <SettingsProvider>')
  return context
}

export { DEFAULT_PREFERENCES }