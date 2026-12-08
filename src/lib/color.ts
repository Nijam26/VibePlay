/**
 * Small colour helpers for the custom theme.
 *
 * Everything works on `#rrggbb` strings so the result can be written straight
 * into a CSS custom property. Nothing here throws: an unreadable value returns a
 * sane default, because a malformed stored colour must never blank the UI.
 */

const HEX_RE = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

export function normalizeHex(value: string): string | null {
  const match = HEX_RE.exec(value.trim())
  if (!match) return null
  const raw = match[1]
  const full =
    raw.length === 3
      ? raw
          .split('')
          .map((character) => character + character)
          .join('')
      : raw
  return `#${full.toLowerCase()}`
}

export function isHexColor(value: string): boolean {
  return normalizeHex(value) !== null
}

function channels(hex: string): [number, number, number] {
  const normalized = normalizeHex(hex) ?? '#000000'
  return [
    parseInt(normalized.slice(1, 3), 16),
    parseInt(normalized.slice(3, 5), 16),
    parseInt(normalized.slice(5, 7), 16),
  ]
}

function toHex(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = channels(hex)
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`
}

/** Mixes `a` towards `b` by `ratio` (0 keeps a, 1 becomes b). */
export function mix(a: string, b: string, ratio: number): string {
  const [ar, ag, ab] = channels(a)
  const [br, bg, bb] = channels(b)
  const t = Math.max(0, Math.min(1, ratio))
  return `#${toHex(ar + (br - ar) * t)}${toHex(ag + (bg - ag) * t)}${toHex(ab + (bb - ab) * t)}`
}

/** WCAG relative luminance, used to decide whether text should be light or dark. */
export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => {
    const channel = value / 255
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function isLightColor(hex: string): boolean {
  return luminance(hex) > 0.5
}

/** Picks readable text for a filled accent button. */
export function contrastOn(hex: string): string {
  return luminance(hex) > 0.3 ? '#101014' : '#ffffff'
}

export type ThemeVars = Record<string, string>

/** Accent ramp derived from one custom colour. */
export function accentVars(accent: string): ThemeVars {
  const base = normalizeHex(accent) ?? '#7c5cff'
  const light = isLightColor(base)
  return {
    '--accent': base,
    '--accent-hover': mix(base, light ? '#000000' : '#ffffff', 0.16),
    '--accent-active': mix(base, '#000000', light ? 0.22 : 0.14),
    '--accent-contrast': contrastOn(base),
    '--accent-tint': rgba(base, 0.14),
    '--accent-tint-strong': rgba(base, 0.28),
    '--accent-ring': rgba(base, 0.55),
  }
}

/**
 * Surface, border and text ramp derived from one background colour.
 *
 * The direction flips for a light background: surfaces get darker as they layer
 * upward, borders switch to black alpha, and text becomes dark. Without that a
 * light pick would produce pale text on a pale panel.
 */
export function baseVars(background: string): ThemeVars {
  const base = normalizeHex(background) ?? '#17171a'
  const light = isLightColor(base)
  const toward = light ? '#000000' : '#ffffff'
  const step = (amount: number) => mix(base, toward, amount)

  return {
    '--bg-base': base,
    '--bg-deep': mix(base, '#000000', light ? 0.06 : 0.24),
    '--surface-1': step(0.06),
    '--surface-2': step(0.1),
    '--surface-3': step(0.15),
    '--surface-hover': step(0.2),
    '--surface-glass': rgba(base, 0.86),
    '--text-primary': light ? '#14141a' : '#e9e9ec',
    '--text-secondary': light ? '#3d3d47' : '#a4a4ac',
    '--text-tertiary': light ? '#5c5c68' : '#74747e',
    '--text-disabled': light ? '#83838f' : '#55555f',
    '--border-subtle': light ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)',
    '--border': light ? 'rgba(0, 0, 0, 0.12)' : 'rgba(255, 255, 255, 0.12)',
    '--border-strong': light ? 'rgba(0, 0, 0, 0.2)' : 'rgba(255, 255, 255, 0.2)',
  }
}

export const ACCENT_VAR_NAMES = Object.keys(accentVars('#7c5cff'))
export const BASE_VAR_NAMES = Object.keys(baseVars('#17171a'))