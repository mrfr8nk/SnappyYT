import { useEffect, useState, FormEvent } from 'react';
import { Lock, Play, Undo2, FilePlus } from 'lucide-react';

export default function Safe({ play, onLock }: { play: (f: any[]) => void; onLock: () => void }) {
  const [exists, setExists] = useState(true);
  const [list, setList] = useState<{ id: string; name: string }[] | null>(null);
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState('');
  const api = window.snappy;
  useEffect(() => { api['safe-state']().then((s: any) => { setExists(s.exists); if (s.open) api['safe-lock'](); }); }, []);
  async function run(work: () => Promise<void>) {
    setMsg('Working…');
    try { await work(); setMsg(''); } catch (e) { setMsg(String(e).replace(/^.*Error: /, '')); }
  }
  const unlock = (e: FormEvent) => { e.preventDefault(); run(async () => { setList(await api['safe-unlock'](pw)); setExists(true); setPw(''); }); };
  return <section>
    <div className="row"><h2><Lock size={18} /> Safe</h2>
      {list && <>
        <button onClick={() => run(async () => setList(await api['safe-add']()))}><FilePlus size={16} />Move files in</button>
        <button onClick={() => run(async () => { onLock(); await api['safe-lock'](); setList(null); })}><Lock size={16} />Lock</button>
      </>}</div>
    <p>{exists ? 'Files here are encrypted and hidden.' : 'Create a password (8+ characters). If you forget it, the files cannot be recovered.'}</p>
    {!list && <form className="row" onSubmit={unlock}>
      <input type="password" value={pw} onChange={e => setPw(e.target.value)} placeholder="Password" aria-label="Safe password" />
      <button className="solid">{exists ? 'Unlock' : 'Create safe'}</button></form>}
    {list?.map(f => <div className="item" key={f.id}><span>{f.name}</span>
      <button aria-label="Play" onClick={() => run(async () => play([await api['safe-open'](f.id)]))}><Play size={16} /></button>
      <button onClick={() => run(async () => setList(await api['safe-restore'](f.id)))}><Undo2 size={16} />Restore</button></div>)}
    <p role="status">{msg}</p>
  </section>;
}
