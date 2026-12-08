import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ConfirmProvider } from './state/ConfirmProvider'
import { LibraryProvider } from './state/LibraryProvider'
import { PlaybackProvider } from './state/PlaybackProvider'
import { SettingsProvider } from './state/SettingsProvider'
import { ToastProvider } from './state/ToastProvider'
import { migrateLegacyStorage } from './lib/storage'

// Self-hosted variable fonts (Fontsource) — no third-party font request, and the
// UI still renders correctly with no network at all.
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'

import './styles/tokens.css'
import './styles/base.css'
import './styles/ui.css'
import './styles/views.css'

const container = document.getElementById('root')
if (!container) throw new Error('Root container #root was not found in index.html')

// Must run before any provider reads storage, so a rename cannot orphan data.
migrateLegacyStorage()

// Deliberately not wrapped in <StrictMode>: its double-invoked effects would
// create (and immediately orphan) a second YouTube iframe on every mount.
createRoot(container).render(
  <ToastProvider>
    <ConfirmProvider>
      <LibraryProvider>
        <SettingsProvider>
          <PlaybackProvider>
            <App />
          </PlaybackProvider>
        </SettingsProvider>
      </LibraryProvider>
    </ConfirmProvider>
  </ToastProvider>,
)
