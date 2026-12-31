import { contextBridge, ipcRenderer, webUtils } from 'electron';
const call = (c: string) => (...a: unknown[]) => ipcRenderer.invoke(c, ...a);
const on = (c: string) => (cb: (v: unknown) => void) => {
  const f = (_: unknown, v: unknown) => cb(v);
  ipcRenderer.on(c, f);
  return () => { ipcRenderer.removeListener(c, f); };
};
contextBridge.exposeInMainWorld('snappy', {
  ...Object.fromEntries(['search', 'download', 'cancel', 'folder', 'library', 'trash', 'open', 'convert', 'settings', 'check', 'install', 'link', 'qualities', 'safe-state', 'safe-unlock', 'safe-lock', 'safe-add', 'safe-open', 'safe-restore'].map(c => [c, call(c)])),
  add: (f: File) => ipcRenderer.invoke('add', webUtils.getPathForFile(f)),
  onProgress: on('progress'), onUpdate: on('update')
});
