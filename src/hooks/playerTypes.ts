/**
 * The control surface every player implementation exposes. The YouTube iframe
 * player and the native <video> player both satisfy this, which is what lets the
 * transport UI stay identical for both kinds of video.
 */
export interface PlayerControls {
  ready: boolean
  /** True when the player implementation itself could not start. */
  unavailable: boolean
  error: string | null
  playing: boolean
  buffering: boolean
  currentTime: number
  duration: number
  /** 0-100 */
  volume: number
  muted: boolean
  play: () => void
  pause: () => void
  toggle: () => void
  seekTo: (seconds: number) => void
  changeVolume: (volume: number) => void
  toggleMute: () => void
  isFullscreen: boolean
  toggleFullscreen: () => void
  /** Current playback rate, e.g. 1, 1.5, 2. Reflects the real rate. */
  rate: number
  setRate: (rate: number) => void
  /**
   * Speeds this player actually accepts. The menu is built from it, so it never
   * offers something the underlying player would silently ignore.
   */
  availableRates: number[]
  /** Index of the current entry in a loaded YouTube playlist, or -1. */
  playlistIndex: number
  /** Jump to an entry of the loaded playlist. No-op for other sources. */
  playAt: (index: number) => void
  /**
   * True only where the platform allows it. A cross-origin `<iframe>` embed
   * cannot enter Picture-in-Picture, so this is false for YouTube.
   */
  canPictureInPicture: boolean
  togglePictureInPicture: () => void
}
