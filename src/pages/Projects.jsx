import { useEffect, useRef, useState } from 'react';
import { PROJECTS, KIND_LABEL, P, SOON_LINES, READY } from '../data/projects';
import Spread from '../components/ProjectSpread';
import DesignShowcase, { WIDGETS } from '../components/DesignShowcase';

// coding (jessiewang.me/coding): every coding project is a creature standing on a tile of an
// isometric map. Hover a tile (or walk the red cat onto it) for a speech bubble, click it to open
// the scrapbook popup. Design pieces (a `widget`) play a preview in their bubble and open on their own, big.
// Dotted arcs join projects that share a tool.
// Design projects live on their own page (src/pages/Design.jsx), so they're left off the map.

// one tile: TW wide, TH tall (a 30 degree diamond). Tile (i, j) sits at x = (i - j) * TW/2, y = (i + j) * TH/2
const TW = 168, TH = 97, TOP = 190;
const at = ([i, j]) => ({ x: (i - j) * TW / 2, y: TOP + (i + j) * TH / 2 });
// which tile each project stands on, [i, j] (same order as src/data/projects.js)
// (design projects aren't on the map, so their spots, 4 and 7, sit empty)
const CELLS = [[2, 0], [2, 3], [4, 1], [0, 2], [6, 0], [0, 5], [6, 1], [5, 4], [3, 5]];
const cellOf = (k) => CELLS[k] || [k + 1, k + 1];
const CRITTER = (p, k) => P + 'critter-' + (p.critter || (k % 8) + 1) + '.png';
const TINT = { technical: '#9CC3DD', design: '#F4A6A0', case: '#93AE6A', play: '#F2C14E' };
// the red cat visitors can walk around with the arrow keys (or WASD). Arrows follow the grid lines:
// ↑ up-left, → up-right, ↓ down-right, ← down-left. Standing on a project shows its bubble; Enter opens it.
const CAT_START = [1, 1];
// the four arrows drawn around the cat (rot = which way the arrow points on screen)
const DIRS = [
  { d: [1, 0], key: 'down-right', rot: 30 }, { d: [-1, 0], key: 'up-left', rot: 210 },
  { d: [0, 1], key: 'down-left', rot: 150 }, { d: [0, -1], key: 'up-right', rot: -30 },
];
// the phone d-pad: same directions as the arrow keys
const PAD = [
  { k: 'up', d: [-1, 0], label: 'walk up' }, { k: 'right', d: [0, -1], label: 'walk right' },
  { k: 'down', d: [1, 0], label: 'walk down' }, { k: 'left', d: [0, 1], label: 'walk left' },
];
const STEP = { ArrowUp: [-1, 0], w: [-1, 0], ArrowRight: [0, -1], d: [0, -1], ArrowDown: [1, 0], s: [1, 0], ArrowLeft: [0, 1], a: [0, 1] };

// pairs of projects that share a tool, for the dotted arcs
const ON_MAP = (p) => p.kind !== 'design';
const LINKS = [];
PROJECTS.forEach((a, x) => PROJECTS.forEach((b, y) => {
  if (y > x && ON_MAP(a) && ON_MAP(b) && a.tech && b.tech && a.tech.some((t) => b.tech.includes(t))) LINKS.push([x, y]);
}));

export default function Projects() {
  const cells = PROJECTS.map((p, k) => (ON_MAP(p) ? cellOf(k) : null)); // null = not on the map
  const [open, setOpen] = useState(null);
  const [show, setShow] = useState(null); // the design piece open big
  const [peek, setPeek] = useState(-1); // the tile under the mouse or keyboard focus (its bubble plays a design preview)
  const [chat, setChat] = useState(() => PROJECTS.map((_, k) => k % SOON_LINES.length)); // which line each ??? creature says
  const [poke, setPoke] = useState(-1); // the ??? creature that was just poked (wiggles)
  const visit = (k, el) => {
    if (PROJECTS[k].soon) {
      setChat((c) => c.map((x, n) => (n === k ? (x + 1) % SOON_LINES.length : x)));
      setPoke(k); setTimeout(() => setPoke((q) => (q === k ? -1 : q)), 450);
      return;
    }
    opener.current = el || null;
    if (PROJECTS[k].widget) setShow(k); else setOpen(k);
  };
  const [cat, setCat] = useState({ c: CAT_START, flip: false, n: 0 });
  const [hello, setHello] = useState(true); // the cat's "hi!" bubble until it first moves
  const catEl = useRef(null);
  const opener = useRef(null);
  // phones: shrink the whole map so it fits the screen width
  const fit = () => Math.min(1, (innerWidth - 16) / 1060);
  const [zoom, setZoom] = useState(fit);
  useEffect(() => {
    const f = () => setZoom(fit());
    addEventListener('resize', f);
    return () => removeEventListener('resize', f);
  }, []);

  const rows = Math.max(...cells.filter(Boolean).map(([i, j]) => i + j));
  const visiting = cells.findIndex((c) => c && c[0] === cat.c[0] && c[1] === cat.c[1]);
  // when the cat walks up to a project: 0 = its creature says its line, 1 = the overview, then Enter opens it
  const [step, setStep] = useState(0);
  useEffect(() => setStep(0), [cat.n]);
  const arrived = visiting >= 0 && cat.n > 0;
  const next = (k) => {
    if (!PROJECTS[k].soon && PROJECTS[k].greet && live.current.step === 0) setStep(1);
    else live.current.visit(k);
  };
  const live = useRef({});
  // one step in direction d, unless that's off the edge of the map
  const canGo = (c, d, r) => {
    const n = [c[0] + d[0], c[1] + d[1]];
    return n[0] >= 0 && n[1] >= 0 && Math.abs(n[0] - n[1]) <= 7 && n[0] + n[1] <= r + 1;
  };
  function walk(d, ct = live.current.cat, r = live.current.rows) {
    if (!canGo(ct.c, d, r)) return;
    setHello(false);
    setCat({ c: [ct.c[0] + d[0], ct.c[1] + d[1]], flip: d[0] - d[1] < 0, n: ct.n + 1 }); // face left when walking left on screen
  }
  live.current = { cat, visiting, rows, open: open ?? show, visit, step, next };
  // d-pad: a step on press, then keep walking while it's held down
  const holdTimer = useRef(0);
  const stopHold = () => clearInterval(holdTimer.current);
  const hold = (d) => { stopHold(); walk(d); holdTimer.current = setInterval(() => walk(d), 260); };
  useEffect(() => stopHold, []);
  useEffect(() => {
    const onKey = (e) => {
      const { cat: ct, visiting: v, rows: r, open: o } = live.current;
      if (o != null || e.metaKey || e.ctrlKey || e.altKey) return; // popup open, or a shortcut
      if (e.target.closest?.('input,textarea,dialog')) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if ((k === 'Enter' || k === ' ') && v >= 0 && !e.target.closest?.('button,a')) {
        e.preventDefault(); live.current.next(v); return;
      }
      const d = STEP[k];
      if (!d) return;
      e.preventDefault(); // keeps the page from scrolling or switching pages
      walk(d, ct, r);
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  }, []);
  // keep the cat on screen as it walks
  useEffect(() => { if (cat.n) catEl.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [cat]);
  const height = TOP + (rows + 3) * TH / 2;
  // phones: the map is shrunk, so stretch the grid down to fill the screen (just scenery, the cat stays on the map)
  const gridH = zoom < 1 ? Math.max(height, (innerHeight - 250) / zoom) : height;
  const shown = cells.map((c) => c && at(c));

  return (
    <div className="pm">
      <div className="pm-head wide">
        <h3 className="pm-title"><img src={P + 'things-ive-made.png'} alt="things i've made" width="1400" height="329" /></h3>
        <p className="pm-sub"><span className="on-keys">hint: walk around using <kbd>arrow keys</kbd> and press <kbd>enter</kbd> on a project · or just click one!</span><span className="on-pad">hint: walk around with the arrows below · or just tap a project!</span></p>
      </div>
      <div className="pm-stage" style={{ height: gridH * zoom }}>
        <div className="pm-plane" style={{ transform: `scale(${zoom})` }}>
          <svg className="pm-grid" style={{ height: gridH }} aria-hidden="true">
            <defs>
              <pattern id="pm-tile" width={TW} height={TH} patternUnits="userSpaceOnUse" x={2000 - TW / 2} y={TOP - TH / 2}>
                <path d={`M0 ${TH / 2} L${TW / 2} 0 L${TW} ${TH / 2} L${TW / 2} ${TH} Z`} />
              </pattern>
              <radialGradient id="pm-fade" cx="50%" cy="40%" r="60%">
                <stop offset="55%" stopColor="#fff" /><stop offset="100%" stopColor="#000" />
              </radialGradient>
              <mask id="pm-mask"><rect width="100%" height="100%" fill="url(#pm-fade)" /></mask>
            </defs>
            <rect width="100%" height="100%" fill="url(#pm-tile)" mask="url(#pm-mask)" />
          </svg>
          <svg className="pm-arcs" style={{ height }} aria-hidden="true">
            <g transform="translate(2000 0)">
              {LINKS.map(([a, b]) => {
                const p = shown[a], q = shown[b], lift = 110 + Math.hypot(q.x - p.x, q.y - p.y) * 0.18;
                const y1 = p.y - 46, y2 = q.y - 46;
                return <path key={a + '-' + b} d={`M${p.x} ${y1} Q${(p.x + q.x) / 2} ${Math.min(y1, y2) - lift} ${q.x} ${y2}`} />;
              })}
            </g>
          </svg>
          {PROJECTS.map((p, k) => {
            const pos = shown[k];
            if (!pos) return null;
            return (
              <div key={k} className={'pm-tile' + (p.soon ? ' soon' : '') + (poke === k ? ' poked' : '') + (k === visiting ? ' visit' : '')} style={{ left: pos.x, top: pos.y, zIndex: Math.round(pos.y), '--tint': TINT[p.kind] || '#e8d9c6', '--d': k * 70 + 'ms' }}
                onPointerEnter={() => setPeek(k)} onPointerLeave={() => setPeek((q) => (q === k ? -1 : q))}
                onFocus={() => setPeek(k)} onBlur={() => setPeek((q) => (q === k ? -1 : q))}>
                <svg className="pm-floor" viewBox={`0 0 ${TW} ${TH}`} aria-hidden="true"><path d={`M2 ${TH / 2} L${TW / 2} 2 L${TW - 2} ${TH / 2} L${TW / 2} ${TH - 2} Z`} /></svg>
                <p className="pm-label" aria-hidden="true"><small>{p.soon ? 'coming soon!' : KIND_LABEL[p.kind]}</small>{p.soon ? '???' : p.title}</p>
                <button type="button" className="pm-hit" aria-label={p.soon ? 'a project coming soon' : 'open ' + p.title} aria-haspopup={p.soon ? undefined : 'dialog'}
                  onClick={(e) => visit(k, e.currentTarget)}>
                  <span className="pm-shadow" />
                  <img className="pm-critter" src={p.icon || CRITTER(p, k)} alt="" draggable="false" />
                </button>
                {p.soon && <div className="pm-bub talk" role="tooltip" aria-live="polite"><span>{SOON_LINES[chat[k]]}</span></div>}
                {!p.soon && (k === visiting && arrived && step === 0 && p.greet ? (
                  // the cat just walked up: the creature says its line first
                  <div className="pm-bub talk step" onClick={() => next(k)}>
                    <span>{p.greet}</span>
                    <em className="pm-next"><span className="on-keys">press enter ✿</span><span className="on-pad">tap here ✿</span></em>
                  </div>
                ) : (
                  <div className={'pm-bub' + (p.widget ? ' peek' : '') + (k === visiting && arrived ? ' step' : '')} role="tooltip" onClick={k === visiting && arrived ? () => next(k) : undefined}>
                    {/* a design piece plays itself here, only while its bubble is showing */}
                    {p.widget && WIDGETS[p.widget] && (peek === k || (k === visiting && arrived)) && (() => { const Wg = WIDGETS[p.widget]; return <span className="pm-peek"><Wg preview /></span>; })()}
                    <b>{p.title}</b>
                    <span>{p.line}</span>
                    {!p.widget && <ul>{p.tech.slice(0, 5).map((t) => <li key={t}>{t}</li>)}</ul>}
                    {k === visiting && arrived && <em className="pm-next"><span className="on-keys">press enter to open ✿</span><span className="on-pad">tap here to open ✿</span></em>}
                  </div>
                ))}
              </div>
            );
          })}
          <div ref={catEl} className={'pm-cat' + (visiting >= 0 ? ' on' : '') + (cat.flip ? ' flip' : '')} aria-hidden="true"
            style={{ left: at(cat.c).x, top: at(cat.c).y, zIndex: Math.round(at(cat.c).y) + 1 }}>
            <span className="pm-shadow" />
            <img key={cat.n} className="pm-cat-img" src={P + 'red-cat.png'} alt="" draggable="false" />
            <span className="pm-dirs">
              {DIRS.map(({ d, key: kk, rot }) => canGo(cat.c, d, rows) && (
                <button key={kk} type="button" tabIndex={-1} className="pm-dir" aria-label={'walk ' + kk}
                  style={{ '--x': d[0] - d[1], '--y': d[0] + d[1], '--rot': rot + 'deg' }} onClick={() => walk(d)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12 H18 M12 6 L18 12 L12 18" /></svg>
                </button>
              ))}
            </span>
            {hello && <span className="pm-cat-hi"><span className="on-keys">hi! use the arrow keys to walk me around</span><span className="on-pad">hi! use the arrows below to walk me around</span></span>}
          </div>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{visiting >= 0 ? (PROJECTS[visiting].soon ? 'a project coming soon says: ' + SOON_LINES[chat[visiting]] : 'the cat is visiting ' + PROJECTS[visiting].title + '. press enter to open it.') : ''}</p>
      {open == null && show == null && (
        <div className="pm-pad" role="group" aria-label="walk the cat">
          {PAD.map(({ k: kk, d, label }) => (
            <button key={kk} type="button" className={'pm-pad-' + kk} aria-label={label}
              onPointerDown={(e) => { e.preventDefault(); hold(d); }} onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold}
              onClick={(e) => { if (e.detail === 0) walk(d); }} onContextMenu={(e) => e.preventDefault()}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14 L12 9 L17 14" /></svg>
            </button>
          ))}
          <span className="pm-pad-mid" aria-hidden="true" />
        </div>
      )}
      <Spread list={READY} at={open} onMove={setOpen}
        onClose={() => { setOpen(null); opener.current?.focus({ preventScroll: true }); }} />
      <DesignShowcase at={show} onClose={() => { setShow(null); opener.current?.focus({ preventScroll: true }); }} />
    </div>
  );
}
