# VibePlay

A local-first web app for collecting YouTube videos and video files from your computer into
playlists, and watching them back without leaving the page.

No account, no backend, no build server — every playlist lives in your browser's `localStorage`.

---

## Features

### Dashboard

No page heading: the dashboard opens straight onto a summary row, then one collapsible section.

- **Summary row** — playlist count, video count, total runtime, then **Recently added** and
  **Favorites**. Those last two are clickable and open their collection page; the other three
  further views (*Never played*, *In progress*, *Recently played*) still exist and their pages still
  resolve, but they are no longer surfaced on the dashboard
- **My playlists** — every playlist as a card, with cover, video count, runtime and last updated.
  A **+ New playlist** button sits on the right of the section heading, level with the section title
- **Reorder the cards yourself** — drag a card by its grip handle onto another card to move it, or
  focus the grip and press <kbd>←</kbd> / <kbd>→</kbd>. The order you choose is saved and is the order
  the dashboard shows from then on
- **The section collapses** — click its heading to hide it, and click again to bring it back. The
  state is remembered per browser
- **Global search** across playlist names, descriptions, video titles and channel names, reachable
  from the topbar or with <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>K</kbd>

### Library

- Dashboard of playlist cards: cover frame, video count, total runtime, last updated
- Create, rename, edit and delete playlists
- Paste many YouTube links at once — parsed, deduplicated, and added in order. Every common shape
  works: `watch?v=`, `youtu.be`, `/shorts`, `/live`, `/embed`
- **Paste a whole YouTube playlist** — `youtube.com/playlist?list=...` is added as one entry. When it
  loads, the embed reports the list's video ids, so the sidebar shows **every video in playlist order**
  with titles fetched via oEmbed; clicking a row jumps the embed to that entry
- **Paste a direct video file link** from any host — `https://…/clip.mp4`, `.webm`, `.mov` and similar
  are streamed by the built-in player, exactly like a local file. It has to be a *file* URL: a page
  link from Facebook, Instagram or TikTok is a player wrapper, not a video file
- Add local video files, mixed freely with YouTube links in the same playlist
- Drop files straight from Explorer onto a playlist, or onto the add-videos dialog
- Real titles and channel names, fetched from YouTube's public oEmbed endpoint
- Reorder the videos in a playlist by dragging a row's handle, or focus the handle and press ↑ / ↓
- **Favorites** — star any video from the queue; the star stays visible on starred rows so they are
  scannable among the others
- **Pin playlists** — pin from a card's `⋯` menu; pinned cards show a badge. Pinning no longer adds
  a separate dashboard section, it just marks the card
- **Custom covers** — use any video's thumbnail from the playlist, or paste an image URL
- **Filter a playlist** — a filter box appears once a playlist has more than three videos
- Every destructive action goes through a custom in-app confirmation dialog —
  **there is no `window.confirm` anywhere in the codebase**

### Playback

- Embedded YouTube player on the privacy-friendly `youtube-nocookie.com` host
- One shared player and one transport for both YouTube videos and local files
- Playlist sidebar on the left, player on the right — collapse the queue into a narrow drawer rail
  from the chevron in the sidebar header, and the choice is remembered. Collapsed, the rail keeps its
  Expand and Back controls on screen, so the state is always reversible. The player's transport bar
  deliberately has no sidebar toggle: the queue is the sidebar's business
- **The topbar is hidden inside a playlist and on collection pages**, so the player gets the full
  window height and a collection gets the whole screen. The sidebar header carries the playlist name
  with its `⋯` menu beside it, collections carry their own heading and Back button, and
  <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>K</kbd> still opens search and commands from either
- **Add videos lives in the sidebar's `⋯` menu and as a row at the end of the queue** — the row is
  the same size as a video row, dashed, and sits where the videos are. The menu also holds
  **Rename / edit** and **Delete playlist**
- Previous / next, plus autoplay-next when a video finishes
- Saved playback position per video, shown as a thin bar on each sidebar thumbnail;
  resume where you left off, and finished videos start over
- Custom transport: seek, volume, mute, fullscreen
- **Repeat** — off, repeat the whole playlist, or repeat a single video
- **Shuffle** — randomises the play order without reordering the playlist itself
- **Theater mode** — <kbd>F</kbd> gives the stage the full width and hides the queue
- **A temporary queue** — "add to up next" on any row; queued videos play before the playlist order
  and are never written into the playlist itself
- **Playback speed** — 0.5× to 4×, showing the rate the player actually accepted rather than the one
  requested. A native `<video>` honours 3× and 4×; a YouTube embed reports only up to 2×, so the
  higher options appear greyed out there instead of silently doing nothing
- **Picture-in-Picture** for local files, where the browser allows it
- **Notes and timestamp bookmarks** — bookmark the current position, click a bookmark to jump to it,
  and keep a note per video
- **Persistent playback** — go back to the dashboard and the video keeps playing in a floating
  mini player; reopen the playlist and it returns to the full-size stage without dropping a frame
- **Draggable mini player** — drag it anywhere in the window by its bar or the grip, or focus the
  grip and use the arrow keys. The position is remembered, and it is always clamped fully on screen
- **Remembers your place** — each playlist restores the video you were last on, as well as the
  playback position within it
- Keyboard shortcuts throughout, with a full list under <kbd>?</kbd>

Repeat and shuffle are remembered across reloads.

### Settings, history and data

- **Settings page** (`⋯` → Settings) for autoplay-next, remember-position, queue density, four accent
  colours and **five themes** — Dark, AMOLED, Midnight, Slate and Light. All applied as CSS variables,
  so every screen follows. A **custom theme** section lets you pick any accent and any background
  colour for the whole app, player included
- **Statistics** (command palette, or `#/stats`): playlists, videos saved, videos played, and time
  recorded, plus recently-played and most-played lists
- **Watch history** recorded locally — plays and observed playback time, labelled *time recorded by
  VibePlay* rather than anything resembling YouTube's own numbers
- **Export** the whole app state to a JSON file, and import it back — merge or replace
- All imported data is re-validated, so a hand-edited or truncated file is rejected rather than
  crashing the app
- **PWA manifest** and icon, so the app can be installed as a standalone window

---

## Getting started

### Run it from PowerShell

This is the whole procedure, with this project's path:

```powershell
cd "C:\Users\quadr\OneDrive\Desktop\Herness\Play list"
npm install        # only needed if node_modules is missing
npm run build
npm run preview
```

`preview` serves the built app and prints the URL — by default <http://127.0.0.1:4173>.
Leave that terminal open while you use the app, and press <kbd>Ctrl</kbd>+<kbd>C</kbd> to stop it.

Re-run `npm run build` after any code change: `preview` serves the static `dist/` folder once, it
does not watch your sources.

### Development loop (hot reload)

While you are editing, use the dev server instead of building every time:

```powershell
cd "C:\Users\quadr\OneDrive\Desktop\Herness\Play list"
npm run dev
```

Then open <http://127.0.0.1:5173>.

### Package manager

`pnpm` works too. The repo carries a `pnpm-workspace.yaml` that sets `nodeLinker: hoisted`, because
pnpm's default symlink layout is not traversable by Node's ESM resolver on this project's path.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Vite dev server with hot reload |
| `npm run typecheck` | TypeScript only, no emit |
| `npm run build` | Typecheck, then build a production bundle into `dist/` |
| `npm run preview` | Serve the built `dist/` folder |

### Opening it from another computer on your network

The app is entirely client-side, so serving the production build is all it takes — same two
commands as above:

```powershell
cd "C:\Users\quadr\OneDrive\Desktop\Herness\Play list"
npm run build
npm run preview
```

`preview` listens on `0.0.0.0`, so Vite also prints a **Network** URL:

```
➜  Local:   http://localhost:4173/
➜  Network: http://192.168.1.42:4173/
```

Open the Network URL on the other machine. If it times out, Windows Firewall is blocking inbound
connections for Node — allow it when prompted, or add a rule from an **Administrator** terminal:

```powershell
New-NetFirewallRule -DisplayName "VibePlay preview (4173)" -Direction Inbound -Protocol TCP -LocalPort 4173 -Action Allow
```

For live reload instead, use `npm run dev -- --host` (port 5173).

Note that `0.0.0.0` means anyone on your network can open it while it runs.

**Your data does not travel with the app.** `localStorage` is keyed by origin, so the other
computer starts empty. Use **Export / Import** to move playlists across.

Do not open `dist/index.html` by double-clicking it — `file://` breaks ES modules and gives the
YouTube embed a `null` origin. Use `npm run preview`.

### Publishing it live on GitHub Pages

This repo is set up for it: `.github/workflows/deploy.yml` builds the app and publishes `dist/` on
every push to `main`, and `vite.config.ts` uses `base: './'` so the same build works from
`username.github.io/<repo>/` without editing the config.

**1. Create the repository** on GitHub (empty — no README, no .gitignore).

**2. Point it at your repository.** Replace `YOUR-USERNAME` and `YOUR-REPO` with your own — type
them **without** angle brackets around them. Wrapping the names in angle brackets sends literal
`<` and `>` characters to GitHub, which rejects the URL with **error 400**, so the placeholders below
deliberately have none.

```powershell
cd "C:\Users\quadr\OneDrive\Desktop\Herness\Play list"
git init
git add .
git commit -m "VibePlay"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git push -u origin main
```

Pushed to the wrong URL? Fix it without starting over:

```powershell
git remote set-url origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git push -u origin main
```

If git asks who you are:

```powershell
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

**3. Turn on Pages:** repository → **Settings** → **Pages** → **Build and deployment** →
**Source: GitHub Actions**. Do not pick "Deploy from a branch" — the workflow does the work.

**4. Wait for the run.** The **Actions** tab shows *Deploy to GitHub Pages*; when it goes green the
site is at:

```
https://YOUR-USERNAME.github.io/YOUR-REPO/
```

Every later `git push` re-deploys automatically.

**Things worth knowing**

- `node_modules/` and `dist/` are already in `.gitignore`, so the upload is just source.
- **The live site starts with an empty library.** `localStorage` is per-origin, so playlists made on
  `localhost` do not appear there — use **Export** here and **Import** there.
- **Local video files behave the same as on any other origin**: linked for the session, reopened by a
  stored handle in Chromium browsers.
- Pages serves over **HTTPS**, which the YouTube embed needs. `file://` and plain HTTP are the cases
  that break it.
- If an asset 404s after deploying, the cause is almost always `base` — with `./` it should not
  happen even if you rename the repository.

---

## Keyboard shortcuts

These are the same keys listed in the in-app panel, reachable by pressing **`?`**, from the help
icon in the transport bar, or from the settings page.

### Playback

| Key | Action |
| --- | --- |
| <kbd>space</kbd> or <kbd>k</kbd> | Play / pause |
| <kbd>↑</kbd> or <kbd>↓</kbd> (also <kbd>p</kbd> / <kbd>n</kbd>) | Previous / next video |
| <kbd>←</kbd> or <kbd>→</kbd> | Seek 5 seconds |
| <kbd>m</kbd> | Mute / unmute |

### Playlist

| Key | Action |
| --- | --- |
| <kbd>r</kbd> | Cycle repeat: off → all → one |
| <kbd>s</kbd> | Toggle shuffle |
| <kbd>b</kbd> | Bookmark the current timestamp |

### View and app

| Key | Action |
| --- | --- |
| <kbd>f</kbd> | Toggle theater mode |
| <kbd>?</kbd> | Show the shortcut list |
| <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>K</kbd> | Search and commands, from any screen |
| <kbd>Esc</kbd> | Close any dialog |

Shortcuts are ignored while you are typing in an input, textarea, or select, and are disabled while
the playlist view is resting as the floating player (so arrow keys still scroll the dashboard).

---

## Local videos

Add files with **Add videos → Choose video files**, or just drag them from Explorer onto an open
playlist. Dragging onto the add-videos dialog stages them in its list instead of adding immediately.

Browsers cannot store a `File` in `localStorage`, and this app deliberately does not copy your
videos into the browser profile. What it does instead depends on the browser:

**Chrome, Edge and other Chromium browsers** — the app uses the **File System Access API**. Choosing
files that way hands back a *handle*, which is stored in IndexedDB, so a later session can reopen the
same file rather than asking you to find it again:

- While the tab is open they behave exactly like YouTube videos — same player, same transport, same
  saved progress and resume.
- On a later visit the app makes **one silent attempt** to reopen stored files. That succeeds only if
  the browser still grants read access.
- If it needs permission, press **Reconnect the file** — that click is what lets the browser ask, and
  the file opens without going back to Explorer.
- Files added by **dragging** from Explorer, or in a browser without this API, still need the file
  picked again.

**Other browsers** — local videos are **linked for the current tab only**. After a reload the row
reads **Local file — needs reconnecting**; select it and press **Reconnect the file**.

Reconnecting always matches on file name (and size, when the browser reports it), and the picker
accepts several files at once, so one trip can restore a whole playlist.

---

## Export and import

The `⋯` menu at the top right has **Export playlists…**, **Import playlists…** and **Settings**.
Statistics is reachable from the command palette (<kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>K</kbd>) or
directly at `#/stats`.

- **Export** downloads `vibeplay-YYYY-MM-DD.json` containing every playlist **plus your settings,
  notes, bookmarks and watch history**. Local video entries are included as metadata only — the files
  themselves are never written into the file.
- **Import** reads such a file and offers two ways in: **Merge** adds only playlists whose id is not
  already present (re-importing the same file therefore adds nothing), or **Replace**, which swaps
  your entire library behind a confirmation.
- **Merge never touches settings.** Incoming notes and history fill gaps only, with existing records
  winning, so re-importing an old file cannot overwrite notes you have edited since. Settings are
  applied only on an explicit **Replace**.
- The importer accepts either the backup envelope or a bare library object, and re-validates every
  record on the way in. A file claiming a newer format version is refused outright rather than
  silently importing a partial library.

This is the practical way to move playlists between computers or browsers.

---

## How data is stored

Five `localStorage` keys, all namespaced under `vibeplay`:

| Key | Contents |
| --- | --- |
| `vibeplay.library.v1` | `{ version, playlists: [{ id, title, description, videos[], lastPlayedVideoId, isPinned, coverVideoId, customCoverUrl, createdAt, updatedAt }] }` |
| `vibeplay.progress.v1` | `{ [videoKey]: { seconds, duration, updatedAt } }` |
| `vibeplay.prefs.v1` | `{ repeat, shuffle, sidebarCollapsed, miniPlayerPosition, autoplayNext, rememberPosition, theme, accent, density, customAccent, customBase, collapsedSections[] }` |
| `vibeplay.history.v1` | `{ [videoKey]: { playlistId, videoId, title, playCount, watchedSeconds, lastPlayedAt } }` |
| `vibeplay.notes.v1` | `{ [videoKey]: { note, bookmarks: [{ id, seconds, label, createdAt }], updatedAt } }` |

Videos also carry `isFavorite`. A video is one of four kinds: `youtube` (a single video),
`youtube-playlist` (a whole list, played by the embed), `url` (a direct link to a video file on any
host) or `local` (a file from this computer). Everything the sanitiser encounters that predates a
field defaults safely — `isFavorite` and `isPinned` to `false`, `lastPlayedVideoId`,
`miniPlayerPosition`, `coverVideoId`, `customCoverUrl`, `customAccent` and `customBase` to `null` —
so data written by an earlier build loads unchanged.

Preferences are written as **partial patches** (`savePreferences({ ... })` merges onto what is
stored) because several places own different fields: playback owns `repeat`/`shuffle`, the player
view owns `sidebarCollapsed`, dragging owns `miniPlayerPosition`, and the settings page owns the rest.

A custom cover URL is accepted **only** if it parses as `http:` or `https:`, because it is rendered
straight into an `<img src>` — a `javascript:` or `data:` URL would be an injection vector.

`videoKey` is the YouTube id for YouTube videos, so the same video shares one position, one history
row and one set of notes across every playlist it appears in. Local videos use their own local id,
since they have no global identity.

Everything read back is run through a sanitiser in `src/lib/storage.ts` before it reaches React, so
hand-edited or stale data degrades gracefully instead of crashing the UI. Playback progress is
debounced (≈1 s), flushed on `pagehide`, and capped at 400 entries; history is debounced at 600 ms and
capped at 500 entries; notes are debounced at 800 ms.

The app was originally called Loop and used a `loop.playlists.*` namespace.
`migrateLegacyStorage()` copies any such data to the new keys once, at startup, before anything
reads storage — so the rename cannot orphan an existing library. The legacy keys are left in place
afterwards as a safety net.

Because storage is per-browser, clearing site data clears your playlists. `localStorage` being
unavailable (private window, blocked cookies) is detected and reported in a toast.

### What "time recorded by VibePlay" means

The statistics page reports playback this app observed, not YouTube watch time:

- A **play** is counted when playback actually starts, once per video until you switch away — pausing
  and resuming does not inflate it.
- **Watch time** only accumulates from real clock movement: a delta is banked only when it is between
  1 and 5 seconds forward. A forward *seek* is not viewing, so jumps are discarded.
- It includes audio playing in a background tab. It is not a measure of attention.

History is recorded independently of the *remember playback position* setting, so turning that off
stops saving resume points without erasing what you have watched.

---

## Project layout

```
public/
  manifest.webmanifest      # PWA manifest: standalone display, charcoal theme
  icon.svg                  # app icon, also the favicon
src/
  main.tsx                  # storage migration, providers, mount
  App.tsx                   # routing, layout, dialog orchestration, export/import
  types.ts                  # Video (YouTube video | YouTube playlist | direct URL | local),
                            # Playlist, PlaylistItem, Library, Progress, HistoryEntry,
                            # VideoNotes, Bookmark, RepeatMode
  lib/
    youtube.ts              # YouTube URL parsing, thumbnails, oEmbed title lookup
    mediaUrl.ts             # recognising a direct video-file link, and naming it
    localMedia.ts           # session-only registry of local files, object URLs, file→video
    fileHandles.ts          # IndexedDB store of File System Access handles, permission checks
    color.ts                # hex maths: accent and surface ramps for the custom theme
    backup.ts               # full-state JSON export/import, envelope versioning, merge
    video.ts                # progress keys, repeat labels, bytes/host/file-name formatting
    storage.ts              # localStorage access, sanitisers, legacy-key migration
    collections.ts          # five derived collection views, as pure functions
                            # (two of them are surfaced on the dashboard)
    search.ts               # weighted local search across the whole library
    format.ts               # time, count and relative-date formatting
    id.ts                   # local id generation
  hooks/
    useYouTubePlayer.ts     # IFrame API lifecycle: create, poll, controls, speed
    useLocalVideo.ts        # native <video> player, incl. Picture-in-Picture
    useFileDrop.ts          # turns any element into a file drop target
    useDraggable.ts         # drag a fixed panel around, with clamping and keyboard nudge
    useMediaQuery.ts        # viewport breakpoint, for layout decisions CSS cannot make
    playerTypes.ts          # the PlayerControls surface both players implement
    useHashRoute.ts         # tiny hash router: dashboard, playlist, collection, stats, settings
  state/
    LibraryProvider.tsx     # playlists, progress, history, notes; persistence, import/merge
    PlaybackProvider.tsx    # the single player, queue/play order, repeat, shuffle, up-next
    SettingsProvider.tsx    # user settings; mirrors theme/accent/density onto <html>
    ToastProvider.tsx       # toast stack
    ConfirmProvider.tsx     # promise-based confirmation dialogs
  components/               # Dashboard, Studio, PlayerPane, MiniPlayer, PlaylistSidebar,
                            # SidebarRail, CollapsibleSection, dialogs, CommandPalette,
                            # SettingsPage, StatisticsPage, CollectionPage, CoverDialog,
                            # ShortcutsDialog, VideoTile, icons
  styles/
    tokens.css              # every colour, radius, shadow, easing and font
    base.css                # reset, typography, scrollbars
    ui.css                  # buttons, fields, modals, toasts, menus, range inputs
    views.css               # shell, dashboard, cards, studio layout, responsive rules
```

---

## Design notes

### Visual system

Hand-written CSS driven entirely by custom properties in `tokens.css`. No framework, no component
library.

**Typography** is [Geist Sans](https://vercel.com/font) with Geist Mono for timecodes, URLs and
keyboard hints. Both are self-hosted variable fonts from Fontsource, imported in `src/main.tsx` —
so there is no third-party font request, no render-blocking stylesheet, and the UI still renders
correctly with no network at all. The fallback chain is plain system sans/mono.

They are neutral grotesques with a UI voice: no serif, no editorial tone, no decorative
letterforms. Switching families is a one-line change to `--font-sans` / `--font-mono` in
`tokens.css` — Manrope and Inter both drop in cleanly, though Inter is the more generic choice.

The styling is deliberately flat and systematic: **dark charcoal** neutral surfaces, a **single flat
purple accent** (`#7c5cff`) used only for primary actions and state, **subtle borders carrying the
separation** instead of heavy shadows, **consistent 12–16px radii** on real surfaces, and
**150–200ms transitions** with a plain `ease-out` and no overshoot.

There are no gradients in the chrome, no accent glows, no ambient background wash, and no
glassmorphism. Small chips, checkboxes and 30px icon buttons step down to 6–10px radii, because 12px
on a 22px-tall badge reads as a pill.

Every value lives in `tokens.css`, so the whole palette, radius scale, shadow scale and motion
timing can be retuned from one file without touching a component.

### Appearance settings

Theme, accent and density are applied by `SettingsProvider` as `data-theme`, `data-accent` and
`data-density` on `<html>`. They are **pure CSS variable overrides** — no component reads them, so
adding a theme is a block of token values and nothing else.

Five themes ship: **Dark** (charcoal, the default), **AMOLED** (true black), **Midnight** (cool
blue-black), **Slate** (lifted neutral greys) and **Light** (modern paper). Light is the one that does
more than swap surfaces: it also redefines the text and border ramps and sets `color-scheme: light`,
because the base tokens assume a dark surface. The browser's own `theme-color` is updated on every
theme change, so a phone's address bar matches. Each accent carries its own `--accent-contrast`, so
the lighter green and amber get dark button text instead of unreadable white.

**Custom colours** go one step further: `src/lib/color.ts` derives a full ramp from two hex values and
writes it inline on `<html>`, overriding the presets. A custom accent produces the accent, hover,
active, tint, ring and contrast tokens. A custom background produces the entire surface ladder, border
alphas and text colours — and **flips direction for a light pick**, darkening surfaces and switching
text to dark, so a pale background stays readable. Malformed stored colours are dropped by the
sanitiser and fall back to the presets rather than blanking the UI.

### Layout

The shell is **full-bleed**: `--shell-max` is `100%`, so the topbar and every page use the whole
window rather than being centred inside a fixed column. The only side spacing is `--gutter` (16px on
desktop, 10px on small screens).

The player follows the same rule but is also bounded by the window height — its width is capped at
`(100dvh - header - 190px) × 16/9`, so a full-width 16:9 stage can never push the transport off the
bottom of the screen. Content columns that would be unreadable at 1900px wide (settings, statistics)
keep their own larger cap instead of spanning edge to edge.

### Responsive layout

One breakpoint matters: below 900px the studio switches from a side-by-side grid to a stacked
column, with the player on top and the queue beneath it. That is the "collapsible queue panel for
small screens" the specification asks for. The collapsed queue is a drawer in both orientations —
a 56px vertical rail on desktop, a horizontal strip when stacked — so the expand control never
disappears. Below 620px the topbar's search control collapses to an icon and rows in the settings
page stack vertically.

**The floating player is mobile-aware.** Above 620px it is a draggable panel whose position you can
put anywhere. At 620px and below it stops being draggable and **docks to the bottom edge** instead:
full width with an 8px inset, clear of the notch via `env(safe-area-inset-bottom)`, title on its own
row and every transport control at a 44px touch target. The grip is hidden and `touch-action` is
released, so a swipe scrolls the page rather than dragging the bar. A position saved on a desktop is
ignored at this width, so the player can never reappear off-screen on a phone.

### Playback architecture

- The player is a **single persistent `YT.Player` instance**. Switching videos calls
  `loadVideoById` on the existing iframe rather than recreating it, so swaps are instant.
- **The player element never moves in the DOM.** Reparenting an `<iframe>` tears down its browsing
  context: the video stops and the player's JavaScript handle is left pointing at a dead frame —
  which is exactly why a moved player shows black, and its play button silently does nothing.
  Instead the playlist view **stays mounted** across navigation (see `lastPlaylistId` in `App.tsx`)
  and is merely restyled into the floating mini player via the `.studio--collapsed` class. Only CSS
  changes, so playback is uninterrupted in both directions.
- The player is only created once a real stage exists (`enabled: slotAttached`), never in a
  placeholder container that it would later have to be moved out of.
- **Both players share one stage.** The YouTube iframe and a native `<video>` sit in the same
  element, and only one is active at a time: the inactive player is paused, and only the *paused*
  `<video>` is hidden. The iframe is never hidden, because hiding an iframe makes browsers throttle
  or pause it.
- Repeat and shuffle are implemented as a single **play order** that next / previous / autoplay all
  walk. Shuffle does not reorder the playlist, only that order.

### Other details

- Native YouTube controls are off in favour of the custom transport; fullscreen and a
  "Watch on YouTube" link cover what the native chrome would have offered (quality, captions,
  sharing).
- Thumbnails self-heal: `maxresdefault.jpg` is missing for some videos and YouTube answers with a
  120×90 grey placeholder at HTTP 200 (not a 404), so `Thumb` also inspects `naturalWidth` on load
  and falls back to the always-present `mqdefault.jpg`.
- Modals implement their own focus trap, `Esc` handling, scroll lock and focus restoration, with
  `role="dialog"` and `aria-modal`.
- Dropdown menus measure the space around their trigger and **flip above it** when there is no room
  below. The playback-speed menu sits in the transport bar, so it now opens upward rather than
  hanging off the bottom of the player.
- `<StrictMode>` is deliberately not used: its double-invoked effects would create and immediately
  orphan a second YouTube iframe.

---

## Known limitations

- **Playlist URLs are played, not expanded.** Pasting
  `youtube.com/playlist?list=...` adds one entry that hands the list id to the embed, which plays
  through the whole playlist itself. Expanding a playlist into individual rows needs the YouTube Data
  API and a key, so that is not available yet — a playlist therefore has no per-video rows, resume
  point, duration or thumbnail in your sidebar.
- **Video titles are not editable.** If oEmbed is unreachable (offline), videos are named
  `Video <id>`; there is a "add links instantly while offline" toggle in the add-videos dialog.
- Opening a playlist _cues_ the first video rather than autoplaying, so the app never surprises you
  with sound. Autoplay-next after a video ends works normally.
- **No downloading or ripping of YouTube media, by design.** A browser cannot do it — YouTube sends
  no CORS headers and its streams are signature-protected, so extracting them needs a server
  running something like `yt-dlp`, plus `ffmpeg` for MP3. It is also against YouTube's terms of
  service. For consumption outside the app, an `.m3u` export of links is the legitimate route.
- **Local videos are reopened, not embedded.** A `File` cannot be persisted, and this app does not
  copy your videos into browser storage. Chromium browsers remember a file *handle* (File System
  Access, stored in IndexedDB) so a stored file reopens without re-picking; other browsers must be
  given the file again each session, and a handle whose permission was reset needs one click.
- Reconnecting matches on **file name and size**, so a renamed or re-encoded file will not be
  recognised.
- **Favorites are per playlist entry, not per video.** The same YouTube video favourited in two
  playlists is two independent flags, which matches how the library stores videos.
- **Opening a playlist takes over the player.** If something from another playlist is playing when
  you open one, playback switches to the playlist you opened. Two independent queues are not
  supported.
- With shuffle on, the "3 of 12" counter still reflects playlist position, not play order.
- **Picture-in-Picture only works for local files.** A cross-origin YouTube `<iframe>` cannot enter
  PiP and the IFrame API exposes no equivalent, so the button is absent for YouTube rather than
  present and inert.
- **Playback speed resets to 1× for local files when a new video loads** — the browser does that, and
  the UI reports the real rate rather than the one last requested. YouTube keeps the rate across
  switches.
- **3× and 4× cannot work on YouTube.** The IFrame API documents a 0.25×–2× range, so those rows are
  disabled for YouTube and enabled for local files, which honour them fully. This is a limit of the
  embedded player, not of this app.
- **The up-next queue is session-only** and belongs to the playlist you were in. It is dropped when
  you switch playlists, and there is no drag-reordering within it.
- **Watch history starts empty** on the build that introduced it, and is device-local. It cannot
  backfill anything watched earlier, and deleting a video leaves its history row behind (shown as
  *Removed*).
- **No service worker.** There is a manifest and an icon, so the app can be installed as a standalone
  window, but Chrome's automatic install prompt requires a fetch-handling service worker and will not
  appear. Offline use is not supported.
- **Custom covers are URL-verified, not image-verified.** A valid-but-wrong URL renders a broken
  image. Covers cannot be uploaded as files, and local videos cannot supply one.
- **Facebook, Instagram and TikTok links cannot be played.** Those pages embed a player rather than
  serving a video file, so there is nothing for the browser to stream. Extracting the stream needs the
  service's own API credentials (Facebook and Instagram both require an app token), and scraping it
  would breach their terms. Only **direct file links** work for non-YouTube sources.
- **A direct link must actually be a media file.** Signed URLs with no `.mp4`-style extension in the
  path are rejected, because there is no reliable way to tell them from a web page.
- **A YouTube playlist's contents appear only after it loads once.** A browser cannot read a playlist
  ahead of time, so the list is taken from the embed itself (`getPlaylist()`) the first time that
  entry plays; until then the row is a single line. Playlist entries still get no per-video resume
  position or progress bar, and their titles depend on oEmbed being reachable.
- **Playlist embedding can be refused.** Some playlists do not allow embedding; YouTube answers with
  an error, which is shown in the player rather than silently failing.
- **Notes are one text field per video**, not many. Bookmarks are only reachable from inside the
  player, and their labels are auto-generated (`At 1:23`).
- **The palette is not focus-trapped.** Tab can leave it; `Esc` always closes it.
- Search is substring-based, not fuzzy, so a typo will not find a close match.
- Appearance settings are applied in an effect, so a reload shows one frame of the default theme
  before your AMOLED/accent choice applies.

---

## Not built yet

The feature specification is implemented through its final section. What remains is polish rather
than missing scope:

1. **CSS architecture split** into `variables` / `global` / `typography` / `layout` / `animations`,
   with component CSS co-located beside its component. The current four-file split is coherent and
   fully token-driven; this is a refactor, not a feature.
2. **A service worker**, if genuine offline support is wanted. Deliberately omitted: a registered
   service worker is sticky and can serve stale assets after an update, which is a worse failure than
   having no install prompt.
3. **An `.m3u` export** of playlist links, for consuming playlists outside the app.
4. A per-day history chart, and pagination for collections beyond 200 items.