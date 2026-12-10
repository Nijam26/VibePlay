# VibePlay

A simple web app for collecting videos into playlists and watching them in one place.

It plays **YouTube videos, whole YouTube playlists, direct video-file links from any website, and video
files from your own computer** — all in the same player.

**Nothing to sign up for.** No account, no server. Your playlists, settings and watch history
are stored inside your own browser.

---

## What you can do

### Playlists

- Create as many playlists as you like, with an optional description.
- Organise them on the dashboard: each playlist is a card showing its cover, video count and total
  length.
- **Reorder cards** by dragging the little grip on the cover, or focus it and press <kbd>←</kbd> /
  <kbd>→</kbd>. The order is remembered.
- **Pin** a playlist, **rename** it, **delete** it, or give it a **custom cover** — either a video's
  thumbnail from inside the playlist, or any image link.
- **Recently added** and **Favorites** appear at the top of the dashboard as counts you can click into.

### Finding and adding videos

There are four ways to fill a playlist:

1. **Paste YouTube links** — several at once, one per line. Normal links, shortened `youtu.be` links,
   Shorts, live and embed links all work. Titles and channel names are fetched automatically.
2. **Paste a whole YouTube playlist link** — it is added as one entry that plays through the entire
   list in YouTube's own order.
3. **Paste a direct video-file link** from any website — something ending in `.mp4`, `.webm`, `.mov`,
   `.ogv` and similar. It streams in the built-in player like a local file.
4. **Add files from your computer** — pick them, or just drag them onto the playlist.

Duplicates already in the playlist are skipped automatically.

**Search YouTube from inside the app**, if you add a free API key (see below). Results show
thumbnails and can be ticked to add several at once.

### Watching

- One player for everything, with a custom control bar: play, previous, next, seek, volume, speed,
  fullscreen.
- **Repeat** off / whole playlist / one video. **Shuffle** the order without changing the playlist.
  **Autoplay next** can be turned off in Settings.
- **Theater mode** (<kbd>F</kbd>) makes the player fill the width and hides the queue.
- **Playback speed** from 0.5× to 4×. Local files reach 4×; YouTube videos stop at 2× because YouTube
  does not allow more inside an embedded player.
- **Picture-in-Picture** for files from your computer, where the browser supports it.
- Your place is remembered: reopen a playlist and it resumes the video and position you left.
- Leaving the playlist does not stop playback — the player carries on in a small floating player. On
  a phone it docks neatly to the bottom of the screen.

### The playlist queue

- Videos are listed on the left with a thumbnail, length and a progress bar.
- **Hide the queue** with the chevron in its header; it shrinks to a slim drawer and expands again
  from there.
- The **filter box** appears once a playlist has more than three videos.
- **Reorder** by dragging a row's grip, or focus the grip and use <kbd>↑</kbd> / <kbd>↓</kbd>.
- **Up next**: queue videos to play before the rest of the playlist. The queue is temporary and never
  changes the playlist itself.
- Star videos as **favorites**, remove videos, and add more with the **+ Add videos** row at the end
  of the list or the `⋯` menu.

### Search and commands

Press <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>K</kbd> anywhere to search playlist names, descriptions,
video titles and channel names — or to jump to commands like *Create a playlist* and *Open Settings*.

### Look and feel

- **Five themes:** Dark, AMOLED (true black), Midnight, Slate, and Light.
- **Accent colours:** purple, blue, green, amber — or pick **any colour** yourself.
- **Custom theme:** choose your own accent *and* background colour; the whole app follows, player
  included. Light backgrounds automatically get dark text so nothing becomes unreadable.
- **Queue density:** comfortable or compact.

### History and statistics

VibePlay records what it actually plays, so you can see videos played, time recorded, recently played
and most played. That number is **"time recorded by VibePlay"** — time this app observed while the
player was running. It is not YouTube's own watch-time figure.

### Backups

**Settings → Data** can export everything — playlists, settings and watch history — to a
single JSON file, and import it back. Importing can **merge** (add what is missing) or **replace**
(take the file completely).

---

## Using it

### Open the hosted version

```
https://nijam26.github.io/VibePlay/
```

Nothing to install. Bookmark it and you are done.

It also has a web-app manifest, so your browser's **Create shortcut** option can open it in its own
window. A full "Install app" prompt needs a service worker, which this project deliberately does not
include — that is also why there is no offline mode.

### Or run it on your own computer

Open PowerShell in the project folder:

```powershell
npm install
npm run dev
```

Then open the address printed in the terminal — usually <http://127.0.0.1:5173>.

To run the finished build instead:

```powershell
npm run build
npm run preview
```

Open <http://127.0.0.1:4173> and keep that terminal open while you use the app.

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server with live reload |
| `npm run build` | Check the code and build the final version into `dist/` |
| `npm run preview` | Serve the built version |
| `npm run typecheck` | Check the code without building |

### Use it from your phone or another computer at home

```powershell
npm run dev -- --host
```

Open the **Network** address that Vite prints on the other device. If Windows asks about the firewall,
allow Node. The other device starts with an empty library — use **Export** and **Import** to move your
playlists across.

---

## In-app YouTube search (optional)

The **Search YouTube** box in the Add videos dialog needs a free **YouTube Data API v3** key. This is
because a browser is not allowed to read YouTube's own search results; the API is the supported way.

**Getting a key** takes about three minutes and needs no payment:

1. Open <https://console.cloud.google.com/apis/library/youtube.googleapis.com> while signed in with any
   Google account, and press **Enable**.
2. Open <https://console.cloud.google.com/apis/credentials> → **Create credentials** → **API key**.
3. Copy the key (it starts `AIza…`).
4. In VibePlay open **Settings → YouTube search**, paste it, and press **Save**.

A few things to know:

- Each search costs 100 of a free daily allowance of 10,000, so about **100 searches a day**.
- The key is stored **only in your browser**, never in the app's code. That also means **each person
  needs their own key** — one cannot be shared safely.
- Optional hardening: in Google Cloud, restrict the key to **YouTube Data API v3** and to your site
  address. Then a leaked key cannot be used elsewhere.
- Without a key the box still appears and offers a link to YouTube search instead.

---

## Video files from your computer

- Files are **not copied** into the browser — the app only remembers where they are.
- In Chrome and Edge, VibePlay can remember a file and reopen it on a later visit. After a refresh you
  may need to press **Reconnect the file** once and allow access.
- Files added by dragging, or in browsers without that feature (Firefox, Safari), need to be picked
  again after a reload.
- Matching uses file name and size, so a renamed or re-encoded file is treated as a new one.

---

## Keyboard shortcuts

| Key | Action |
|---|---|
| <kbd>Space</kbd> or <kbd>K</kbd> | Play / pause |
| <kbd>↑</kbd> / <kbd>↓</kbd> or <kbd>P</kbd> / <kbd>N</kbd> | Previous / next video |
| <kbd>←</kbd> / <kbd>→</kbd> | Seek 5 seconds |
| <kbd>M</kbd> | Mute / unmute |
| <kbd>R</kbd> | Change repeat mode |
| <kbd>S</kbd> | Toggle shuffle |
| <kbd>F</kbd> | Theater mode |
| <kbd>?</kbd> | Show the shortcut list |
| <kbd>Ctrl</kbd>/<kbd>Cmd</kbd>+<kbd>K</kbd> | Search and commands |
| <kbd>Esc</kbd> | Close a dialog |

Shortcuts pause while you are typing in a text box.

---

## Good to know

- **Facebook, Instagram and TikTok page links cannot play.** Those pages wrap a player rather than
  serving a video file. Only YouTube links and direct video-file links work.
- **YouTube playlists play as one entry** inside YouTube's player, in YouTube's order. Their videos
  are not split into separate rows.
- **Videos cannot be downloaded** by this app.
- **Picture-in-Picture** works for local files, not YouTube embeds.
- **Speed above 2×** is not possible on YouTube — that limit belongs to YouTube, not to VibePlay.
- **No offline mode.** The app is not installed with an offline cache, so it needs the internet.
- **Clearing your browser's site data deletes your library.** Keep an occasional export.
- **Each browser and each web address keeps its own library.** Your local copy and the hosted site are
  separate; use Export/Import to move between them.

---

## Publishing your own copy

The project is ready to publish with GitHub Pages: a workflow builds and deploys it on every push to
`main`.

```powershell
git init
git add .
git commit -m "VibePlay"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git push -u origin main
```

Replace `YOUR-USERNAME` and `YOUR-REPO` with your own — **do not add angle brackets**, or GitHub
rejects the address with error 400.

Then on GitHub open **Settings → Pages** and set the source to **GitHub Actions**. The **Actions** tab
shows the deployment; when it finishes the site is at
`https://YOUR-USERNAME.github.io/YOUR-REPO/`.

If the address is wrong later:

```powershell
git remote set-url origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
```

---

## How it is built

VibePlay is a React + TypeScript app built with Vite. There is no backend and no database.

```text
public/       PWA manifest and app icon
src/
  components/ screens and UI pieces
  hooks/      player, drag-and-drop, file and routing hooks
  lib/        YouTube, storage, backups, media and helpers
  state/      playlists, playback, settings, toasts and dialogs
  styles/     design tokens and stylesheets
```

All data lives in the browser's `localStorage`, so nothing is uploaded anywhere.
