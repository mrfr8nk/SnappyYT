import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('snappy', {
  search: (q: string) => ipcRenderer.invoke('search', q),
  download: (id: string, kind: string, quality: number) => ipcRenderer.invoke('download', id, kind, quality),
  cancel: () => ipcRenderer.invoke('cancel'),
  folder: () => ipcRenderer.invoke('folder'),
  onProgress: (cb: (p: number) => void) => {
    const f = (_: unknown, p: number) => cb(p);
    ipcRenderer.on('progress', f);
    return () => { ipcRenderer.removeListener('progress', f); };
  }
});
