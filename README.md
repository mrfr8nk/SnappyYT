# SnappyYT

**Snappy. Simple. Yours.** — a Windows YouTube downloader and library by **Mr Frank**.

Paste a link (or search inside the app), pick your format, and grab it. Stream it right in the app while it downloads, organise everything in your Library, and let Safe Mode wipe traces when you're done.

| | |
|---|---|
| ⬇️ Download | Latest release: **[Releases](https://github.com/mrfr8nk/SnappyYT/releases)** — `SnappyYT-Setup-x.x.x.exe` (installer) or `SnappyYT-Portable-x.x.x.exe` (no install) |
| 🪟 Platform | Windows 10 / 11 (x64) |
| ⚡ Auto-updates | Built-in — the app checks GitHub releases and updates itself |
| 📜 License | [Apache 2.0](./LICENSE) |
| 🔗 Author | [Mr Frank](https://mrfrankofc.com) |

---

## Features

- **⚡ One-click downloads** — paste any YouTube link or search inside the app. Video (`mp4`, `mkv`) and audio (`mp3`, `m4a`, `opus`) with quality selection, embedded thumbnail and metadata.
- **▶️ Stream in-app** — plays back your downloads right inside SnappyYT, with hardware-friendly MP4 transcoding where needed. No browser tab hunting.
- **📚 Library** — everything you grab lands in `Downloads\SnappyYT`, browsable and playable from the app.
- **🔍 YouTube search & Feed** — find videos without leaving the app, with a feed of recommendations.
- **🛡️ Safe Mode** — temp files and processing traces are wiped automatically when you exit.
- **🔄 Self-updating** — built on `electron-updater`; new releases are detected and installed in-app.
- **📦 No bloat** — portable build is a single .exe, no installer required.

---

## Getting started

1. Download either file from the [releases page](https://github.com/mrfr8nk/SnappyYT/releases/latest):
   - **Setup .exe** — classic installer (choose your install folder).
   - **Portable .exe** — no installation; run it from anywhere.
2. Paste a YouTube link (or use search) and pick your format.
3. Your files land in `Downloads\SnappyYT` — and in the Library.

> Updates: the app checks GitHub releases automatically. When one is available it downloads it in the background and prompts you to restart.

---

## Building from source

Prerequisites: **Windows**, **Node.js 22+**, npm.

```powershell
git clone https://github.com/mrfr8nk/SnappyYT.git
cd SnappyYT
npm install
powershell -ExecutionPolicy Bypass -File scripts/get-bins.ps1   # fetches yt-dlp + deno
npm start                                                       # run locally
```

Package installers (same as CI):

```powershell
npm run dist
```

### CI / releases

Releases are built on **GitHub Actions** ([.github/workflows/build.yml](./.github/workflows/build.yml)) on Windows runners:

- Push a tag `vX.Y.Z` → CI builds and **auto-publishes a GitHub release** with both .exe files attached.
- Or run the workflow manually via **Actions → "Build SnappyYT for Windows" → Run workflow** to get the `SnappyYT-windows` artifact.

---

## Tech stack

- **Electron 39** + **React 19** + **TypeScript 5.9** + **Vite 7**
- [**yt-dlp**](https://github.com/yt-dlp/yt-dlp) (with bundled Deno for JS-runtime extraction) + **ffmpeg-static** for audio extraction/transcoding
- `electron-builder` (NSIS + Portable) and `electron-updater` for releases & auto-update

---

## Legal

Only download content you own or have permission to save. Respect copyright and the YouTube Terms of Service in your jurisdiction. SnappyYT is provided as-is, no warranty of any kind.

## License

Apache License 2.0 — see [LICENSE](./LICENSE).

Made with ⚡ by [Mr Frank](https://mrfrankofc.com)
