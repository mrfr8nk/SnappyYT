import { app, BrowserWindow, ipcMain, shell } from 'electron';
import { spawn, ChildProcess } from 'child_process';
import { mkdirSync } from 'fs';
import path from 'path';

let win: BrowserWindow;
let job: ChildProcess | null = null;
const outDir = () => path.join(app.getPath('downloads'), 'SnappyYT');
const bin = (f: string) => app.isPackaged
  ? path.join(process.resourcesPath, 'bin', f)
  : f === 'ffmpeg.exe' ? require('ffmpeg-static') : path.join(app.getAppPath(), 'bin', f);

app.whenReady().then(() => {
  win = new BrowserWindow({
    width: 980, height: 720, minWidth: 700, minHeight: 560,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#00000000', symbolColor: '#ffffff', height: 40 },
    backgroundColor: '#14103a',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.loadFile(path.join(__dirname, '../dist/index.html'));
});
app.on('window-all-closed', () => { job?.kill(); app.quit(); });

ipcMain.handle('search', async (_e, q: string) => {
  const url = 'https://api.omegatech.app/api/Search/Ytmusic?action=search&filter=all&query=' + encodeURIComponent(q);
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Search failed (${res.status}). Paste a YouTube link instead.`);
  const d = (await res.json() as any).data ?? {};
  const seen = new Set<string>();
  return [d.topResult, ...(d.songs ?? []), ...(d.videos ?? [])]
    .filter(x => x?.videoId && !seen.has(x.videoId) && seen.add(x.videoId))
    .map(x => ({ id: x.videoId, title: x.title,
      by: x.artists?.map((a: any) => a.name).join(', ') || x.subtitle || '', thumb: x.thumbnail }));
});

ipcMain.handle('download', (_e, id: string, kind: 'mp3' | 'mp4', quality: number) => {
  if (!/^[\w-]{11}$/.test(id)) throw new Error('That is not a valid YouTube video.');
  if (job) throw new Error('Wait for the current download to finish.');
  mkdirSync(outDir(), { recursive: true });
  const format = kind === 'mp3'
    ? ['-x', '--audio-format', 'mp3', '--audio-quality', '0', '--embed-thumbnail', '--embed-metadata']
    : ['-f', 'bv*+ba/b', '-S', `res:${Number(quality)},vcodec:h264,acodec:aac`, '--merge-output-format', 'mp4'];
  const args = [...format, '--no-playlist', '--newline', '--progress', '--windows-filenames', '--encoding', 'utf-8',
    '--ffmpeg-location', bin('ffmpeg.exe'), '--js-runtimes', `deno:${bin('deno.exe')}`,
    '-o', path.join(outDir(), '%(title).150B [%(id)s].%(ext)s'),
    '--', `https://www.youtube.com/watch?v=${id}`];
  return new Promise<void>((resolve, reject) => {
    let err = '';
    job = spawn(bin('yt-dlp.exe'), args, { windowsHide: true });
    job.stdout!.on('data', b => {
      const m = String(b).match(/(\d+(?:\.\d+)?)%/);
      if (m) win.webContents.send('progress', Number(m[1]));
    });
    job.stderr!.on('data', b => { err = (err + b).slice(-600); });
    job.on('error', e => { job = null; reject(e); });
    job.on('close', code => { job = null; code === 0 ? resolve() : reject(new Error(err || 'Download cancelled.')); });
  });
});
ipcMain.handle('cancel', () => {
  if (job?.pid) spawn('taskkill', ['/pid', String(job.pid), '/T', '/F'], { windowsHide: true });
});
ipcMain.handle('folder', () => { mkdirSync(outDir(), { recursive: true }); return shell.openPath(outDir()); });
