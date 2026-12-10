# VibePlay

A local-first web app for organizing and playing YouTube videos, direct video links, and videos from your computer.

**No account or backend required.** Playlists, settings, notes, and watch history are stored in your browser.

## Main features

- Create, edit, delete, pin, and reorder playlists.
- Add multiple YouTube links at once, or add a direct video-file URL (`.mp4`, `.webm`, `.mov`, etc.).
- Add local video files by selecting or dragging them into a playlist.
- Play YouTube and local videos in one player.
- Save playback position and resume later.
- Use favorites, shuffle, repeat, autoplay-next, temporary up-next queue, and playback speed.
- Add notes and timestamp bookmarks to videos.
- Search playlists, video titles, descriptions, and channel names.
- Search YouTube from inside the add-videos dialog to find and select videos (needs your own API key).
- View recently played items and playback statistics.
- Customize themes, accent colours, and queue density.
- Export and import your library as a JSON backup.
- Install the app as a standalone PWA.

## Run the app

Open PowerShell in the project folder, then run:

```powershell
npm install
npm run dev
```

Open the local URL shown in the terminal (usually `http://127.0.0.1:5173`).

For a production preview:

```powershell
npm run build
npm run preview
```

Open the preview URL shown in the terminal (usually `http://127.0.0.1:4173`). Keep the terminal open while using the app.

### Available commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start development server with hot reload |
| `npm run typecheck` | Check TypeScript |
| `npm run build` | Typecheck and create the production build |
| `npm run preview` | Preview the production build |

## Use from another device on your network

Run:

```powershell
npm run dev -- --host
```

or build and run the preview:

```powershell
npm run build
npm run preview
```

Open the **Network** address printed by Vite on the other device. Allow Node through Windows Firewall if prompted.

The other device starts with an empty library because browser data is stored separately on each device. Use **Export** on one device and **Import** on the other to transfer playlists.

## Publish with GitHub Pages

The project includes a GitHub Actions workflow that builds and publishes the app when you push to `main`.

1. Create an empty GitHub repository.
2. In PowerShell, open the project folder and run:

   ```powershell
   git init
   git add .
   git commit -m "VibePlay"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
   git push -u origin main
   ```

3. On GitHub, open **Settings → Pages**.
4. Set the source to **GitHub Actions**.
5. Check the **Actions** tab. When deployment succeeds, the site will be available at:

   `https://YOUR-USERNAME.github.io/YOUR-REPO/`

Replace the placeholders with your own GitHub username and repository name. Do not add angle brackets.

To correct the repository URL later:

```powershell
git remote set-url origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git push -u origin main
```

## Local video files

- In Chrome, Edge, and other Chromium browsers, the app can save file handles in IndexedDB and try to reopen files on a later visit.
- If permission is needed, select **Reconnect the file** and approve access.
- Files added by drag-and-drop, or used in browsers without the File System Access API, may need to be selected again after a reload.
- The app stores references to local files; it does **not** copy the video files into browser storage.

## Searching YouTube inside the app

The add-videos dialog has a **Search YouTube** field. It uses the official **YouTube Data API v3**,
because a browser cannot read YouTube's own search results page.

To enable it:

1. Open <https://console.cloud.google.com/> and create or select a project.
2. Enable **YouTube Data API v3** under **APIs & Services → Library**.
3. Under **APIs & Services → Credentials**, create an **API key**.
4. Open **Settings → YouTube search** in the app, paste the key, and press **Save**.

The key is stored only in this browser's `localStorage`; it is not part of the app's code.

Limits: each search costs 100 quota units of the default 10,000 per day (about 100 searches). Results
already in the playlist are disabled, and several results can be selected and added at once. Without
a key the field still appears and links out to YouTube search instead.

## Data and backups

All app data is stored locally in the browser:

- Playlists and video details
- Playback progress
- Settings and appearance preferences
- Watch history and statistics
- Notes and timestamp bookmarks

Use **Export playlists…** to save a JSON backup. Use **Import playlists…** to restore it:

- **Merge:** adds playlists that are not already present; existing settings stay unchanged.
- **Replace:** replaces the library and applies the imported settings.

Clearing browser site data can delete your library, so keep a backup.

## Keyboard shortcuts

| Key | Action |
|---|---|
| `Space` or `K` | Play / pause |
| `↑` / `↓` or `P` / `N` | Previous / next video |
| `←` / `→` | Seek 5 seconds |
| `M` | Mute / unmute |
| `R` | Change repeat mode |
| `S` | Toggle shuffle |
| `B` | Add timestamp bookmark |
| `F` | Toggle theater mode |
| `?` | Show shortcuts |
| `Ctrl` / `Cmd` + `K` | Open search and commands |
| `Esc` | Close dialog |

Shortcuts are paused while typing in an input field.

## Important limitations

- YouTube playlists play inside the YouTube embed. Their individual videos are not expanded into separate playlist rows.
- Facebook, Instagram, and TikTok page links are not supported. Only YouTube links and direct video-file URLs from other hosts can play.
- YouTube videos cannot be downloaded by this app.
- Picture-in-Picture is available for local videos, not YouTube embeds.
- YouTube playback speed is limited to 2×; local files can support up to 4×.
- Local files may need reconnecting if browser permission is removed, the file is moved, or its name/size changes.
- Offline use is not supported because the project does not include a service worker.
- In-app YouTube search needs a Data API key and works within a daily quota; the key is only as private as the browser profile that stores it.

## Project structure

```text
public/       PWA manifest and app icon
src/
  components/ UI components and pages
  hooks/      Player, file, drag-and-drop, and routing hooks
  lib/        YouTube, storage, backup, media, and utility functions
  state/      Library, playback, settings, toast, and dialog state
  styles/     Design tokens and application styles
```

## Notes

- The app is client-side; it does not require a database or user account.
- Browser storage is tied to the site address and browser profile. A deployed site and a local development site have separate libraries.
- The app's watch statistics reflect playback observed by VibePlay, not YouTube's official watch-time data.
