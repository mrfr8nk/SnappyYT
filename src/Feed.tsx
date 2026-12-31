import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';

export type Hit = { id: string; title: string; by: string; thumb?: string };
const taste = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem('taste') || '{}'); } catch { return {}; } };
export function remember(term: string, score: number) {
  try { const t = taste(); t[term] = (t[term] || 0) + score; localStorage.setItem('taste', JSON.stringify(t)); } catch { /* storage unavailable */ }
}
export const Card = ({ h, onPick }: { h: Hit; onPick: (h: Hit) => void }) => <article>
  <img src={h.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" />
  <b>{h.title}</b><small>{h.by}</small>
  <button onClick={() => onPick(h)}><Download size={16} />Download</button>
</article>;

const SEEDS = ['trending music', 'new songs', 'afrobeats', 'amapiano', 'hip hop', 'gospel', 'pop hits', 'coding tutorial', 'live performance', 'dancehall'];
const EXTRA = ['', ' new', ' mix', ' live', ' remix', ' 2026'];
function query(n: number) {
  const liked = Object.entries(taste()).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]);
  const extra = EXTRA[Math.floor(n / 10) % EXTRA.length];
  // Two of every three pages follow your taste; the third explores.
  return (liked.length && n % 3 !== 2 ? liked[n % liked.length] : SEEDS[n % SEEDS.length]) + extra;
}

export default function Feed({ onPick }: { onPick: (h: Hit) => void }) {
  const [items, setItems] = useState<Hit[]>([]);
  const [tick, setTick] = useState(0);
  const [failed, setFailed] = useState(false);
  const page = useRef(0), empty = useRef(0), busy = useRef(false), end = useRef<HTMLDivElement>(null);
  async function load() {
    if (busy.current || empty.current > 11) return;
    busy.current = true; setFailed(false);
    try {
      const found: Hit[] = await window.snappy.search(query(page.current++));
      setItems(old => {
        const fresh = found.filter(f => !old.some(o => o.id === f.id));
        empty.current = fresh.length ? 0 : empty.current + 1;
        return [...old, ...fresh];
      });
      setTick(t => t + 1);
    } catch { setFailed(true); }
    busy.current = false;
  }
  useEffect(() => {
    if (failed) return;
    const o = new IntersectionObserver(e => { if (e[0].isIntersecting) load(); }, { rootMargin: '400px' });
    o.observe(end.current!);
    return () => o.disconnect();
  }, [tick, failed]);
  return <>
    <div className="grid">{items.map(h => <Card key={h.id} h={h} onPick={onPick} />)}</div>
    <div ref={end} className="row">{failed ? <button onClick={load}>Could not load. Try again</button> : <p>{empty.current > 11 ? 'You are all caught up.' : 'Loading more…'}</p>}</div>
  </>;
}
