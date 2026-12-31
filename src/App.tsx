import { useEffect, useRef, useState, FormEvent } from 'react';
import { Zap, Search, Download, Library, Play, Settings, FolderOpen, Trash2, X, Video, Music, RefreshCw, FilePlus, House, Heart, SkipBack, SkipForward, Rewind, FastForward, Repeat, PictureInPicture2 } from 'lucide-react';

import Safe from './Safe';
import About from './About';
import Feed, { Card, Hit, remember } from './Feed';
type File_ = { path: string; name: string; size: number; url: string };
type Prog = { pct: number; speed: string; eta: string };
declare global { interface Window { snappy: any } }
const api = window.snappy;
const linkId = (s: string) => s.match(/(?:youtu\.be\/|[?&]v=|shorts\/)([\w-]{11})/)?.[1];
const clean = (e: unknown) => String(e).replace(/^.*?Error: (.*Error: )?/, '');
const mb = (n: number) => (n / 1048576).toFixed(1) + ' MB';
const idx = (f: File_) => Number(f.url.split('/').pop());
const TABS = [['Home', House], ['Downloads', Library], ['Player', Play], ['Settings', Settings], ['About', Heart]] as const;

export default function App() {
  const [tab, setTab] = useState('Home');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [kind, setKind] = useState('');
  const [heights, setHeights] = useState<number[] | null>(null);
  const [pick, setPick] = useState<Hit>();
  const [quality, setQuality] = useState('1080');
  const [job, setJob] = useState<Hit>();
  const [prog, setProg] = useState<Prog>({ pct: 0, speed: '', eta: '' });
  const [note, setNote] = useState('');
  const [lib, setLib] = useState<File_[]>([]);
  const [list, setList] = useState<File_[]>([]);
  const [at, setAt] = useState(0);
  const [src, setSrc] = useState('');
  const [loop, setLoop] = useState(false);
  const [cfg, setCfg] = useState({ autoUpdate: false, version: '' });
  const [upd, setUpd] = useState<{ text: string; ready?: boolean }>({ text: '' });
  const video = useRef<HTMLVideoElement>(null);
  const now = list[at];

  useEffect(() => {
    let live = true;
    setKind(''); setHeights(null);
    if (pick) api.qualities(pick.id).then((h: number[]) => live && setHeights(h.length ? h : [1080, 720, 480, 360]))
      .catch(() => live && setHeights([1080, 720, 480, 360]));
    return () => { live = false; };
  }, [pick]);
  const refresh = () => api.library().then(setLib);
  useEffect(() => {
    refresh(); api.settings().then(setCfg);
    const a = api.onProgress(setProg), b = api.onUpdate(setUpd);
    return () => { a(); b(); };
  }, []);
  useEffect(() => { setSrc(now?.url ?? ''); }, [now]);

  const play = (items: File_[], i = 0) => { if (items.length) { setList(items); setAt(i); setNote(''); setTab('Player'); } };
  const step = (n: number) => list.length && setAt((at + n + list.length) % list.length);
  const seek = (n: number) => { if (video.current) video.current.currentTime += n; };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const v = video.current;
      if (tab !== 'Player' || !v || (e.target as HTMLElement).closest('input,select,button,video')) return;
      if (e.code === 'Space') { e.preventDefault(); v.paused ? v.play() : v.pause(); }
      if (e.key === 'ArrowRight') seek(5);
      if (e.key === 'ArrowLeft') seek(-5);
      if (e.key === 'f') v.requestFullscreen();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [tab]);

  async function convert() {
    if (!now) return;
    setNote('Converting this format so it can play…');
    try { setSrc(await api.convert(idx(now))); setNote(''); } catch (e) { setNote(clean(e)); }
  }
  async function search(e: FormEvent) {
    e.preventDefault();
    const text = q.trim(); if (!text) return;
    const id = linkId(text);
    if (id) return setHits([{ id, title: 'Video from your link', by: text, thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` }]);
    remember(text, 1);
    setNote('Searching…');
    try { const r = await api.search(text); setHits(r); setNote(r.length ? '' : 'No results. Try other words.'); }
    catch (err) { setNote(clean(err)); }
  }
  async function download(h: Hit) {
    setPick(undefined); setJob(h); if (!h.title.startsWith('Video from')) remember(h.by.split(',')[0] || h.title, 3); setProg({ pct: 0, speed: 'Starting', eta: '' }); setNote('');
    try { await api.download(h.id, kind, quality); setNote(`Saved ${h.title}`); refresh(); }
    catch (err) { setNote(clean(err)); }
    setJob(undefined);
  }

  return <div className="app" onDragOver={e => e.preventDefault()}
    onDrop={async e => { e.preventDefault(); play(await Promise.all(Array.from(e.dataTransfer.files).map(f => api.add(f)))); }}>
    <header>
      <div className="logo"><Zap size={20} />SnappyYT</div>
      <nav>{TABS.map(([name, Icon]) => <button key={name} className={tab === name ? 'on' : ''} onClick={() => { setTab(name); if (name === 'Downloads') refresh(); }}><Icon size={16} />{name}</button>)}</nav>
    </header>
    <main>
      <div hidden={tab !== 'Home'}>
        <form className="search" onSubmit={search}>
          <Search size={20} /><input value={q} onChange={e => { setQ(e.target.value); if (!e.target.value) { setHits([]); } }} placeholder="Search or paste a YouTube link" />
          <button className="solid">Search</button>
        </form>
        {hits.length > 0 && <><div className="row"><h2>Results</h2><button onClick={() => { setHits([]); setQ(''); }}><X size={16} />Back to Home</button></div>
          <div className="grid">{hits.map(h => <Card key={h.id} h={h} onPick={setPick} />)}</div></>}
        <div hidden={hits.length > 0}><h2 className="row">For you</h2><Feed onPick={setPick} /></div>
      </div>
      {tab === 'Downloads' && <>
        <div className="row"><h2>Downloads</h2>
          <button onClick={() => api.folder()}><FolderOpen size={16} />Open folder</button>
          <button onClick={refresh}><RefreshCw size={16} />Refresh</button></div>
        {!lib.length && <p>Nothing here yet. Download something from Home.</p>}
        {lib.map((f, i) => <div className="item" key={f.path}>
          <button aria-label="Play" onClick={() => play(lib, i)}><Play size={16} /></button>
          <span>{f.name}</span><small>{mb(f.size)}</small>
          <button aria-label="Move to Recycle Bin" onClick={async () => { try { await api.trash(idx(f)); } catch (e) { setNote(clean(e)); } refresh(); }}><Trash2 size={16} /></button>
        </div>)}
      </>}
      <div className="player" hidden={tab !== 'Player'}>
        <div className="row"><h2>{now?.name ?? 'Drop any video or song here'}</h2>
          <button onClick={async () => play(await api.open())}><FilePlus size={16} />Open files</button></div>
        <video ref={video} src={src || undefined} controls autoPlay loop={loop} onError={() => now && src === now.url && convert()} onEnded={() => at < list.length - 1 && setAt(at + 1)} />
        <div className="row">
          <button aria-label="Previous" onClick={() => step(-1)}><SkipBack size={16} /></button>
          <button aria-label="Back 10 seconds" onClick={() => seek(-10)}><Rewind size={16} /></button>
          <button aria-label="Forward 10 seconds" onClick={() => seek(10)}><FastForward size={16} /></button>
          <button aria-label="Next" onClick={() => step(1)}><SkipForward size={16} /></button>
          <button className={loop ? 'on' : ''} onClick={() => setLoop(!loop)}><Repeat size={16} />Loop</button>
          <button onClick={() => video.current?.requestPictureInPicture().catch(() => setNote('Picture in picture needs a video.'))}><PictureInPicture2 size={16} />Mini player</button>
          <select aria-label="Playback speed" defaultValue="1" onChange={e => { const v = video.current; if (v) v.defaultPlaybackRate = v.playbackRate = +e.target.value; }}>{[0.5, 0.75, 1, 1.25, 1.5, 2, 3].map(s => <option key={s} value={s}>{s}×</option>)}</select>
          <button disabled={!now} onClick={convert}>No sound or picture? Convert</button>
        </div>
      </div>
      {tab === 'About' && <About version={cfg.version} />}
      {tab === 'Settings' && <>
        <h2>Settings</h2>
        <label className="item"><span>Update automatically when SnappyYT starts</span>
          <input type="checkbox" checked={cfg.autoUpdate} onChange={async e => setCfg(await api.settings({ autoUpdate: e.target.checked }))} /></label>
        <div className="item"><span>Version {cfg.version}. {upd.text}</span>
          {upd.ready ? <button className="solid" onClick={() => api.install()}>Restart and update</button>
            : <button onClick={() => api.check()}><RefreshCw size={16} />Check for updates</button>}</div>
        <div className="item"><span>Home suggestions use your searches and downloads</span>
          <button onClick={() => { localStorage.removeItem('taste'); location.reload(); }}><Trash2 size={16} />Clear history</button></div>
        <Safe play={play} onLock={() => { setList([]); setAt(0); setSrc(''); }} />
      </>}
    </main>
    {pick && <div className="shade" onClick={() => setPick(undefined)}>
      <div className="modal" role="dialog" aria-label="Download options" onClick={e => e.stopPropagation()}>
        <b>{pick.title}</b>
        <div className="row">
          <button className={kind === 'mp3' ? 'on' : ''} onClick={() => { setKind('mp3'); setQuality('0'); }}><Music size={16} />Audio</button>
          <button className={kind === 'mp4' ? 'on' : ''} onClick={() => { setKind('mp4'); setQuality(''); }}><Video size={16} />Video</button>
        </div>
        {kind === 'mp4' && !heights && <p>Checking available qualities…</p>}
        {kind && <div className="row">{(kind === 'mp3' ? [['0', 'Best MP3'], ['192K', '192 kbps'], ['128K', '128 kbps']] : (heights ?? []).map(h => [String(h), h + 'p']))
          .map(([v, l]) => <button key={v} className={quality === v ? 'on' : ''} onClick={() => setQuality(v)}>{l}</button>)}</div>}
        <div className="row"><button onClick={() => setPick(undefined)}>Cancel</button>
          <button className="solid" disabled={!!job || !kind || !quality} onClick={() => download(pick)}><Download size={16} />{job ? 'Another download is running' : 'Download'}</button></div>
      </div>
    </div>}
    {(job || note) && <footer>
      {job ? <>
        <div className="row"><span>{job.title}</span><b>{prog.pct.toFixed(1)}%</b><small>{prog.speed}{prog.eta && `, ${prog.eta} left`}</small>
          <button onClick={() => api.cancel()}><X size={16} />Cancel</button></div>
        <progress max={100} value={prog.pct} />
      </> : <div className="row"><span>{note}</span><button aria-label="Dismiss" onClick={() => setNote('')}><X size={16} /></button></div>}
    </footer>}
  </div>;
}
