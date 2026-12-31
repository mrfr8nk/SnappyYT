import { useEffect, useState, FormEvent } from 'react';
type Item = { id: string; title: string; by: string; thumb?: string };
declare global { interface Window { snappy: {
  search(q: string): Promise<Item[]>; download(id: string, k: string, q: number): Promise<void>;
  cancel(): void; folder(): void; onProgress(cb: (p: number) => void): () => void;
} } }
const linkId = (s: string) => s.match(/(?:youtu\.be\/|[?&]v=|shorts\/)([\w-]{11})/)?.[1];
const clean = (e: unknown) => String(e).replace(/^.*?Error: (.*Error: )?/, '');

export default function App() {
  const [q, setQ] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [sel, setSel] = useState<Item>();
  const [kind, setKind] = useState<'mp3' | 'mp4'>('mp4');
  const [quality, setQuality] = useState(1080);
  const [pct, setPct] = useState(0);
  const [busy, setBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [note, setNote] = useState('Search for a song or video, or paste a YouTube link.');
  useEffect(() => window.snappy.onProgress(setPct), []);

  async function search(e: FormEvent) {
    e.preventDefault();
    const text = q.trim(); if (!text) return;
    const id = linkId(text);
    if (id) {
      const it = { id, title: 'Video from your link', by: text, thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
      setItems([it]); setSel(it); return;
    }
    setSearching(true); setNote('Searching…');
    try {
      const r = await window.snappy.search(text);
      setItems(r); setNote(r.length ? '' : 'No results. Try other words.');
    } catch (err) { setNote(clean(err)); }
    setSearching(false);
  }
  async function download() {
    if (!sel) return;
    setBusy(true); setPct(0); setNote(`Downloading ${sel.title}`);
    try { await window.snappy.download(sel.id, kind, quality); setPct(100); setNote('Saved to Downloads\\SnappyYT.'); }
    catch (err) { setNote(clean(err)); }
    setBusy(false);
  }
  return <>
    <div className="orbs"><i /><i /><i /></div>
    <header><b>SnappyYT</b><span>by Mr Frank</span></header>
    <main>
      <form className="glass search" onSubmit={search}>
        <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Song, video or YouTube link" />
        <button className="primary" disabled={searching}>Search</button>
      </form>
      <section className="grid">
        {items.map(i => <button key={i.id} className={'glass card' + (sel?.id === i.id ? ' on' : '')} onClick={() => setSel(i)}>
          <img src={i.thumb} alt="" referrerPolicy="no-referrer" />
          <strong>{i.title}</strong><small>{i.by}</small>
        </button>)}
      </section>
    </main>
    <footer className="glass">
      <div className="bar"><div style={{ width: pct + '%' }} /></div>
      <p role="status">{note || sel?.title || 'Pick a result.'}</p>
      <div className="seg">{(['mp4', 'mp3'] as const).map(k =>
        <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{k === 'mp4' ? 'Video' : 'Audio'}</button>)}</div>
      {kind === 'mp4' && <select value={quality} onChange={e => setQuality(+e.target.value)}>
        {[2160, 1440, 1080, 720, 480, 360].map(v => <option key={v} value={v}>{v}p</option>)}</select>}
      <button onClick={() => window.snappy.folder()}>Open folder</button>
      {busy ? <button onClick={() => window.snappy.cancel()}>Cancel</button>
        : <button className="primary" disabled={!sel} onClick={download}>Download</button>}
    </footer>
  </>;
}
