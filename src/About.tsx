import { useState } from 'react';
import { Globe, Send, Bug, Copy, History } from 'lucide-react';

const REPO = 'https://github.com/mrfr8nk/SnappyYT';
const FAQ = [
  ['A download fails', 'Check your internet connection and try again. YouTube changes often, so install the latest SnappyYT. If it still fails, report a bug with the error message.'],
  ['Where are my files?', 'In Downloads\\SnappyYT. Open the Downloads tab and press Open folder.'],
  ['A file has no sound or picture', 'In the Player, press Convert.'],
  ['Windows shows a warning', 'The app is not code signed yet. Only install copies from the official GitHub releases page.'],
  ['I forgot my Safe password', 'It cannot be recovered. The password is never stored.'],
  ['Updates do not install', 'Automatic updates work with the Setup version, not the Portable one.']
];
const KEYS = [['Space', 'Play or pause'], ['← →', 'Skip 5 seconds'], ['F', 'Full screen']];

export default function About({ version }: { version: string }) {
  const [copied, setCopied] = useState('');
  const link = (u: string) => window.snappy.link(u);
  const info = `SnappyYT ${version}\n${navigator.userAgent}`;
  return <div className="about">
    <div className="credits">
      <div className="avatar">MF</div>
      <h1>Mr Frank OFC</h1>
      <p>Darrell Mucheri, developer of SnappyYT {version}</p>
    </div>
    <h2>Developer support</h2>
    <div className="row">
      <button className="solid" onClick={() => link('https://t.me/mrfrankofc')}><Send size={16} />Message on Telegram</button>
      <button onClick={() => link('https://mrfrankofc.com')}><Globe size={16} />mrfrankofc.com</button>
      <button onClick={() => link(`${REPO}/issues/new?body=${encodeURIComponent('What happened:\n\n\n' + info)}`)}><Bug size={16} />Report a bug</button>
      <button onClick={() => link(`${REPO}/releases`)}><History size={16} />Release notes</button>
      <button onClick={() => navigator.clipboard.writeText(info).then(() => setCopied('Copied'), () => setCopied('Could not copy'))}><Copy size={16} />{copied || 'Copy system info'}</button>
    </div>
    <h2>Help</h2>
    {FAQ.map(([q, a]) => <details className="item" key={q}><summary>{q}</summary><p>{a}</p></details>)}
    <h2 className="row">Player shortcuts</h2>
    {KEYS.map(([k, what]) => <div className="item" key={k}><kbd>{k}</kbd><span>{what}</span></div>)}
    <h2 className="row">Privacy and fair use</h2>
    <p>Searches, including those that fill your Home feed, are sent to the Omegatech API. Downloads and thumbnails come from YouTube's servers. Your suggestion history and Safe stay on this PC. Download only content you own or have permission to save.</p>
    <p className="row">SnappyYT is not affiliated with YouTube or Google. Built with Electron, React, yt-dlp, FFmpeg and Deno. © 2026 Darrell Mucheri.</p>
  </div>;
}
