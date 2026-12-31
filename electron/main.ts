import { app, BrowserWindow, ipcMain, shell, dialog, protocol } from 'electron';
import { autoUpdater } from 'electron-updater';
import { spawn, execFile, ChildProcess } from 'child_process';
import { mkdirSync, readdirSync, statSync, readFileSync, writeFileSync, createReadStream } from 'fs';
import { Readable } from 'stream';
import path from 'path';
import { initSafe, wipeTemp } from './safe';

let win: BrowserWindow;
let job: ChildProcess | null = null;
const MEDIA = /\.(mp4|mkv|webm|mov|avi|wmv|flv|m4v|mpg|mpeg|ts|3gp|mp3|m4a|aac|flac|wav|ogg|opus|wma)$/i;
const outDir = () => { const d = path.join(app.getPath('downloads'), 'SnappyYT'); mkdirSync(d, { recursive: true }); return d; };
const bin = (f: string) => app.isPackaged ? path.join(process.resourcesPath, 'bin', f)
  : f === 'ffmpeg.exe' ? require('ffmpeg-static') : path.join(app.getAppPath(), 'bin', f);
const send = (c: string, v: unknown) => win?.webContents.send(c, v);

// Only files registered here can be read by the player.
const files: string[] = [];
const register = (p: string) => { let i = files.indexOf(p); if (i < 0) i = files.push(p) - 1; return `media://local/${i}`; };
const item = (p: string) => ({ path: p, name: path.basename(p), size: statSync(p).size, url: register(p) });
protocol.registerSchemesAsPrivileged([{ scheme: 'media', privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true } }]);
function serve(req: Request) {
  const file = files[Number(new URL(req.url).pathname.slice(1))];
  if (!file) return new Response(null, { status: 404 });
  const size = statSync(file).size;
  const m = req.headers.get('range')?.match(/bytes=(\d+)-(\d*)/);
  const start = m ? Number(m[1]) : 0, end = m?.[2] ? Number(m[2]) : size - 1;
  const headers: Record<string, string> = { 'Accept-Ranges': 'bytes', 'Content-Length': String(end - start + 1) };
  if (m) headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  return new Response(Readable.toWeb(createReadStream(file, { start, end })) as any, { status: m ? 206 : 200, headers });
}

const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
const settings = (): { autoUpdate: boolean } => {
  try { return JSON.parse(readFileSync(settingsFile(), 'utf8')); } catch { return { autoUpdate: false }; }
};
const canUpdate = () => app.isPackaged && !process.env.PORTABLE_EXECUTABLE_DIR;
async function checkUpdate() {
  if (!canUpdate()) return send('update', { text: 'Updates work in the installed (Setup) version only.' });
  autoUpdater.autoDownload = true;
  try { await autoUpdater.checkForUpdates(); } catch { send('update', { text: 'Could not check for updates.' }); }
}
autoUpdater.on('update-available', i => send('update', { text: `Downloading version ${i.version}…` }));
autoUpdater.on('update-not-available', () => send('update', { text: 'You have the latest version.' }));
autoUpdater.on('update-downloaded', i => send('update', { text: `Version ${i.version} is ready.`, ready: true }));

app.whenReady().then(() => {
  protocol.handle('media', serve);
  initSafe(() => win, item, outDir);
  win = new BrowserWindow({
    width: 1180, height: 760, minWidth: 820, minHeight: 600, backgroundColor: '#050505',
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#050505', symbolColor: '#f2f0eb', height: 52 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.loadFile(path.join(__dirname, '../dist/index.html'));
  win.webContents.once('did-finish-load', () => { if (settings().autoUpdate) checkUpdate(); });
});
app.on('window-all-closed', () => { job?.kill(); wipeTemp(); app.quit(); });

ipcMain.handle('search', async (_e, q: string) => {
  const res = await fetch('https://api.omegatech.app/api/Search/Ytmusic?action=search&filter=all&query=' + encodeURIComponent(q), { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Search failed (${res.status}). Paste a YouTube link instead.`);
  const d = (await res.json() as any).data ?? {};
  const seen = new Set<string>();
  return [d.topResult, ...(d.songs ?? []), ...(d.videos ?? [])]
    .filter(x => x?.videoId && !seen.has(x.videoId) && seen.add(x.videoId))
    .map(x => ({ id: x.videoId, title: x.title, by: x.artists?.map((a: any) => a.name).join(', ') || x.subtitle || '', thumb: x.thumbnail }));
});

ipcMain.handle('download', (_e, id: string, kind: string, quality: string) => {
  if (!['mp4', 'mkv', 'mp3', 'm4a', 'opus'].includes(kind) || !/^(\d{3,4}|0|128K|192K)$/.test(quality)) throw new Error('Unsupported format.');
  if (!/^[\w-]{11}$/.test(id)) throw new Error('That is not a valid YouTube video.');
  if (job) throw new Error('Wait for the current download to finish.');
  const format = ['mp3', 'm4a', 'opus'].includes(kind)
    ? ['-x', '--audio-format', kind, '--audio-quality', quality, '--embed-thumbnail', '--embed-metadata']
    : ['-f', 'bv*+ba/b', '-S', `res:${Number(quality)},vcodec:h264,acodec:aac`, '--merge-output-format', kind];
  const args = [...format, '--no-playlist', '--newline', '--progress', '--windows-filenames', '--encoding', 'utf-8',
    '--progress-template', 'download:P|%(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s',
    '--ffmpeg-location', bin('ffmpeg.exe'), '--js-runtimes', `deno:${bin('deno.exe')}`,
    '-o', path.join(outDir(), '%(title).150B [%(id)s].%(ext)s'), '--', `https://www.youtube.com/watch?v=${id}`];
  return new Promise<void>((resolve, reject) => {
    let err = '';
    job = spawn(bin('yt-dlp.exe'), args, { windowsHide: true });
    job.stdout!.on('data', b => {
      for (const line of String(b).split('\n')) {
        const [tag, pct, speed, eta] = line.trim().split('|');
        if (tag === 'P') send('progress', { pct: parseFloat(pct) || 0, speed: speed?.trim(), eta: eta?.trim() });
        else if (/^\[(Merger|ExtractAudio)\]/.test(line)) send('progress', { pct: 100, speed: 'Processing', eta: '' });
      }
    });
    job.stderr!.on('data', b => { err = (err + b).slice(-600); });
    job.on('error', e => { job = null; reject(e); });
    job.on('close', code => { job = null; code === 0 ? resolve() : reject(new Error(err || 'Download cancelled.')); });
  });
});
ipcMain.handle('qualities', (_e, id: string) => new Promise<number[]>((resolve, reject) => {
  if (!/^[\w-]{11}$/.test(id)) return reject(new Error('That is not a valid YouTube video.'));
  execFile(bin('yt-dlp.exe'), ['-J', '--no-playlist', '--encoding', 'utf-8', '--js-runtimes', `deno:${bin('deno.exe')}`, '--', `https://www.youtube.com/watch?v=${id}`],
    { windowsHide: true, maxBuffer: 50 * 1024 * 1024, timeout: 45000 }, (err, out) => {
      if (err) return reject(new Error('Could not read the qualities for this video.'));
      const sizes: number[] = (JSON.parse(out).formats ?? []).filter((f: any) => f.vcodec !== 'none' && f.width && f.height && f.format_note !== 'storyboard' && f.ext !== 'mhtml')
        .map((f: any) => Math.min(f.width, f.height));
      resolve([...new Set(sizes)].filter(n => n >= 144).sort((a, b) => b - a));
    });
}));
ipcMain.handle('cancel', () => { if (job?.pid) spawn('taskkill', ['/pid', String(job.pid), '/T', '/F'], { windowsHide: true }); });
ipcMain.handle('folder', () => shell.openPath(outDir()));
ipcMain.handle('library', () => readdirSync(outDir())
  .filter(f => MEDIA.test(f) && !/\.(temp|f\d+)\.\w+$/.test(f))
  .map(f => item(path.join(outDir(), f)))
  .sort((a, b) => statSync(b.path).mtimeMs - statSync(a.path).mtimeMs));
ipcMain.handle('trash', (_e, i: number) => files[i] && shell.trashItem(files[i]));
ipcMain.handle('open', async () => (await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'] })).filePaths.map(item));
ipcMain.handle('add', (_e, p: string) => item(p));
// Formats Chromium cannot decode are converted to a temporary MP4.
ipcMain.handle('convert', (_e, i: number) => new Promise<string>((resolve, reject) => {
  const out = path.join(app.getPath('temp'), `snappy-${Date.now()}.mp4`);
  const p = spawn(bin('ffmpeg.exe'), ['-y', '-i', files[i], '-map', '0:V:0?', '-map', '0:a:0?',
    '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', out], { windowsHide: true, stdio: 'ignore' });
  p.on('error', reject);
  p.on('close', c => c === 0 ? resolve(register(out)) : reject(new Error('This file cannot be played.')));
}));
ipcMain.handle('settings', (_e, next?: { autoUpdate: boolean }) => {
  if (next) { writeFileSync(settingsFile(), JSON.stringify(next)); if (next.autoUpdate) checkUpdate(); }
  return { ...settings(), version: app.getVersion() };
});
ipcMain.handle('link', (_e, u: string) => ['https://mrfrankofc.com', 'https://t.me/mrfrankofc'].concat(u.startsWith('https://github.com/mrfr8nk/SnappyYT/') ? [u] : []).includes(u) && shell.openExternal(u));
ipcMain.handle('check', checkUpdate);
ipcMain.handle('install', () => autoUpdater.quitAndInstall());
