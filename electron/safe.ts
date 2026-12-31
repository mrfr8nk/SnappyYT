import { app, ipcMain, dialog, BrowserWindow } from 'electron';
import { randomBytes, randomUUID, scryptSync, createCipheriv, createDecipheriv } from 'crypto';
import * as fs from 'fs';
import { pipeline } from 'stream/promises';
import { execFile } from 'child_process';
import path from 'path';

type Entry = { id: string; name: string; size: number };
let key: Buffer | null = null;
const dir = () => path.join(app.getPath('userData'), '.safe');
const temp = () => path.join(app.getPath('temp'), 'snappy-safe');
const at = (n: string) => path.join(dir(), n);
export const wipeTemp = () => { try { fs.rmSync(temp(), { recursive: true, force: true }); } catch { /* file in use: retried next launch */ } };

async function encrypt(src: string, out: string) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key!, iv);
  await pipeline(fs.createReadStream(src), async function* (s) {
    yield iv;
    for await (const chunk of s) yield c.update(chunk as Buffer);
    yield c.final(); yield c.getAuthTag();
  }, fs.createWriteStream(out));
}
async function decrypt(src: string, out: string) {
  const size = fs.statSync(src).size, iv = Buffer.alloc(12), tag = Buffer.alloc(16);
  const fd = fs.openSync(src, 'r');
  fs.readSync(fd, iv, 0, 12, 0); fs.readSync(fd, tag, 0, 16, size - 16); fs.closeSync(fd);
  const d = createDecipheriv('aes-256-gcm', key!, iv); d.setAuthTag(tag);
  try {
    if (size === 28) { d.final(); fs.writeFileSync(out, ''); return; }
    await pipeline(fs.createReadStream(src, { start: 12, end: size - 17 }), d, fs.createWriteStream(out));
  } catch (e) { fs.rmSync(out, { force: true }); throw e; }
}
async function readIndex(): Promise<Entry[]> {
  fs.mkdirSync(temp(), { recursive: true });
  const out = path.join(temp(), randomUUID());
  await decrypt(at('index'), out);
  const list = JSON.parse(fs.readFileSync(out, 'utf8'));
  fs.rmSync(out);
  return list;
}
async function writeIndex(list: Entry[]) {
  fs.mkdirSync(temp(), { recursive: true });
  const plain = path.join(temp(), randomUUID());
  fs.writeFileSync(plain, JSON.stringify(list));
  await encrypt(plain, at('index.tmp'));
  fs.renameSync(at('index.tmp'), at('index'));
  fs.rmSync(plain);
}
// Run one safe operation at a time so the index is never overwritten.
let chain: Promise<unknown> = Promise.resolve();
const handle = (name: string, fn: (...a: any[]) => unknown) => ipcMain.handle('safe-' + name, (_e, ...a) => {
  const run = chain.then(() => fn(...a));
  chain = run.catch(() => {});
  return run;
});
const need = () => { if (!key) throw new Error('Unlock the safe first.'); };

export function initSafe(win: () => BrowserWindow, item: (p: string) => unknown, outDir: () => string) {
  wipeTemp();
  handle('state', () => ({ exists: fs.existsSync(at('index')), open: !!key }));
  handle('unlock', async (password: string) => {
    const exists = fs.existsSync(at('index'));
    if (!exists && password.length < 8) throw new Error('Use at least 8 characters.');
    fs.mkdirSync(dir(), { recursive: true });
    if (process.platform === 'win32') execFile('attrib', ['+h', dir()]);
    if (!exists) fs.writeFileSync(at('salt'), randomBytes(16));
    key = scryptSync(password, fs.readFileSync(at('salt')), 32);
    try { if (!exists) await writeIndex([]); return await readIndex(); }
    catch { key = null; throw new Error('Wrong password.'); }
  });
  handle('lock', () => { key = null; wipeTemp(); });
  handle('add', async () => {
    need();
    const { filePaths } = await dialog.showOpenDialog(win(), { defaultPath: outDir(), properties: ['openFile', 'multiSelections'] });
    const list = await readIndex();
    for (const src of filePaths) {
      const e = { id: randomUUID(), name: path.basename(src), size: fs.statSync(src).size };
      await encrypt(src, at(e.id));
      list.push(e);
      await writeIndex(list);
      fs.rmSync(src); // only after the encrypted copy and index are saved
    }
    return list;
  });
  const find = async (id: string) => {
    need();
    const list = await readIndex(), e = list.find(x => x.id === id);
    if (!e) throw new Error('File not found.');
    return { list, e };
  };
  handle('open', async (id: string) => {
    const { e } = await find(id);
    const folder = path.join(temp(), e.id);
    fs.mkdirSync(folder, { recursive: true });
    const out = path.join(folder, e.name);
    await decrypt(at(e.id), out);
    return item(out);
  });
  handle('restore', async (id: string) => {
    const { list, e } = await find(id);
    let out = path.join(outDir(), e.name);
    if (fs.existsSync(out)) out = path.join(outDir(), `${e.id.slice(0, 6)}-${e.name}`);
    await decrypt(at(e.id), out);
    const rest = list.filter(x => x.id !== id);
    await writeIndex(rest); fs.rmSync(at(e.id));
    return rest;
  });
}
