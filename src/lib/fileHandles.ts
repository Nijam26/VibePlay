/**
 * Persistent file handles for local videos (File System Access API).
 *
 * A `File` cannot be stored, and localStorage cannot hold a file handle, so the
 * handles live in IndexedDB. That lets a returning session reopen a video it was
 * given before, instead of asking the user to find the file again.
 *
 * Chromium-only. Every call degrades to "not available" elsewhere, and the
 * existing re-pick flow stays as the fallback.
 */

const DB_NAME = 'vibeplay-handles'
const DB_VERSION = 1
const STORE = 'files'

/** The subset of the File System Access handle we need, typed locally. */
export interface FileHandleLike {
  name?: string
  queryPermission?: (options: { mode: 'read' }) => Promise<PermissionState>
  requestPermission?: (options: { mode: 'read' }) => Promise<PermissionState>
  getFile: () => Promise<File>
}

interface PickerOptions {
  multiple?: boolean
  excludeAcceptAllOption?: boolean
  types?: Array<{ description?: string; accept: Record<string, string[]> }>
}

type PickerWindow = Window & {
  showOpenFilePicker?: (options?: PickerOptions) => Promise<FileHandleLike[]>
}

export function supportsFileHandles(): boolean {
  return typeof window !== 'undefined' && 'showOpenFilePicker' in window
}

/**
 * Identity used to match a stored handle to a library entry.
 *
 * The same name + size pair is what `fileMatchesVideo` uses, so the two stay
 * consistent: a renamed or re-encoded file is treated as a different file.
 */
export function handleKey(fileName: string, sizeBytes: number): string {
  return `${fileName}::${sizeBytes}`
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB unavailable'))
  })
}

/** All handle calls are best-effort: a failure must never block playback. */
export async function saveFileHandle(key: string, handle: FileHandleLike): Promise<void> {
  try {
    const db = await openDatabase()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(handle, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error ?? new Error('write failed'))
    })
    db.close()
  } catch {
    /* storage may be blocked; the fallback picker still works */
  }
}

export async function loadFileHandle(key: string): Promise<FileHandleLike | null> {
  try {
    const db = await openDatabase()
    const value = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly')
      const request = tx.objectStore(STORE).get(key)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('read failed'))
    })
    db.close()
    return value && typeof value === 'object' ? (value as FileHandleLike) : null
  } catch {
    return null
  }
}

export async function forgetFileHandle(key: string): Promise<void> {
  try {
    const db = await openDatabase()
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    })
    db.close()
  } catch {
    /* ignore */
  }
}

/**
 * Asks for read permission on a stored handle.
 *
 * `requestPermission` needs a user gesture, so callers pass `prompt: false` for
 * the automatic attempt on load and `prompt: true` from a click.
 */
export async function ensureReadPermission(
  handle: FileHandleLike,
  prompt: boolean,
): Promise<boolean> {
  try {
    if (handle.queryPermission) {
      const state = await handle.queryPermission({ mode: 'read' })
      if (state === 'granted') return true
      if (state === 'denied') return false
    }
    if (!prompt) return false
    if (handle.requestPermission) {
      return (await handle.requestPermission({ mode: 'read' })) === 'granted'
    }
    // No permission API: the handle was granted when it was created.
    return true
  } catch {
    return false
  }
}

/** Opens the OS file picker and returns each picked file with its handle. */
export async function showVideoFilePicker(): Promise<
  Array<{ file: File; handle: FileHandleLike }> | null
> {
  const picker = (window as PickerWindow).showOpenFilePicker
  if (!picker) return null
  try {
    const handles = await picker({
      multiple: true,
      types: [
        {
          description: 'Video',
          accept: {
            'video/*': ['.mp4', '.m4v', '.webm', '.ogv', '.mov', '.mkv', '.avi'],
          },
        },
      ],
    })
    const out: Array<{ file: File; handle: FileHandleLike }> = []
    for (const handle of handles) {
      try {
        out.push({ file: await handle.getFile(), handle })
      } catch {
        /* skip an unreadable pick */
      }
    }
    return out
  } catch {
    // Includes the user cancelling the dialog.
    return null
  }
}