/** Collision-resistant local ids. Falls back when crypto.randomUUID is absent. */
export function createId(prefix: string): string {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') {
    return `${prefix}_${c.randomUUID()}`
  }
  const rand = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6)
  return `${prefix}_${Date.now().toString(36)}_${rand}`
}
