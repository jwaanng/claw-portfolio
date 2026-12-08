import { useEffect, useRef } from 'react';
import { PROJECTS, KIND_LABEL, TILT, A } from '../data/projects';
import { WIDGETS } from './DesignShowcase';

// the popup's scrapbook bits (same stickers and tapes as the cities collage), changing per project
const C = '/assets/cities/';
const BUDDIES = [C + 'raspberry-cat.png', C + 'strawberry-cat.png', A + 'red-critter.png', C + 'teddy.png', C + 'cake.png'];
const PIC_TAPES = [C + 'tape-smiley.png', C + 'tape-blue.png', A + 'tape.png'];

// a project's picture: a live widget, the real photo, or a doodle on a coloured square while it's a placeholder
export function Photo({ p, cls }) {
  return (
    <span className={cls} style={{ background: p.bg }}>
      {p.widget && WIDGETS[p.widget] ? <span className="pol-widget">{(() => { const Wg = WIDGETS[p.widget]; return <Wg />; })()}</span>
        : p.photo ? <img className="pol-img" src={p.photo} alt="" draggable="false" />
        : <img className="pol-doodle" src={A + p.doodle} alt="" draggable="false" />}
    </span>
  );
}

// the scrapbook spread: big taped photo on the left, the story on the right. ‹ › flip through the wall.
export default function Spread({ list, at, onMove, onClose }) {
  const dlg = useRef(null);
  const open = at != null;
  useEffect(() => {
    const d = dlg.current;
    if (open && !d.open) { d.showModal(); d.focus(); }
    if (!open && d.open) d.close();
  }, [open]);
  // start each project at the top (opening focuses the link at the bottom, which scrolls down on phones)
  useEffect(() => { if (open) dlg.current.scrollTop = 0; }, [open, at]);
  const pos = open ? list.indexOf(at) : -1;
  const p = open ? PROJECTS[at] : null;
  const step = (d) => onMove(list[(pos + d + list.length) % list.length]);
  const key = (e) => {
    e.stopPropagation(); // keep the site's own shortcuts (Escape = home, arrows = switch page) out of here
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  };

  return (
    <dialog ref={dlg} className="spread" tabIndex={-1} aria-label={p ? p.title : 'project'} onClose={onClose} onKeyDown={key}
      onClick={(e) => { if (e.target === dlg.current) onClose(); }}>
      {p && (
        <div className="sp-book" key={at}>
          <img className="sp-tape" src={A + 'tape.png'} alt="" draggable="false" />
          <img className="sp-star" src={A + 'star.png'} alt="" draggable="false" />
          <img className={'sp-buddy b' + (at % BUDDIES.length)} src={BUDDIES[at % BUDDIES.length]} alt="" draggable="false" />
          <div className="sp-left">
            <div className="sp-pic" style={{ '--r': TILT[at % 10] * 0.8 + 'deg' }}>
              <img className="sp-pic-tape" src={PIC_TAPES[at % PIC_TAPES.length]} alt="" draggable="false" />
              <Photo p={p} cls="sp-photo" />
            </div>
            <p className="sp-cap">
              <svg className="sp-arrow" viewBox="0 0 60 50" aria-hidden="true"><path d="M8 44 C 10 22, 30 10, 52 8 M52 8 l-10 -4 M52 8 l-7 8" /></svg>
              {p.tagline || p.line}
            </p>
          </div>
          <div className="sp-right">
            <p className="sp-meta">{[KIND_LABEL[p.kind], p.where].filter(Boolean).join(' · ')}</p>
            <h3 className="sp-title">{p.title}</h3>
            {p.win && <p className="sp-win">★ {p.win}</p>}
            {p.why ? (
              <dl className="sp-story">
                <dt>the problem</dt><dd>{p.why}</dd>
                <dt>what we built</dt><dd>{p.what}</dd>
                <dt>the fun part</dt><dd>{p.fun}</dd>
              </dl>
            ) : <p className="sp-soon">{p.line} the full story is coming soon ✿</p>}
            <ul className="sp-tools" aria-label="tools">
              {p.tech.map((t, k) => <li key={t} style={{ '--sr': [-5, 4, -2, 6, -4, 3][k % 6] + 'deg' }}>{t}</li>)}
            </ul>
            {p.link
              ? <a className="sp-go" href={p.link.href} target="_blank" rel="noopener noreferrer">{p.link.label} →</a>
              : <span className="sp-go off">write-up coming soon</span>}
          </div>
          {list.length > 1 && <>
            <button type="button" className="sp-nav prev" onClick={() => step(-1)} aria-label="previous project">‹</button>
            <button type="button" className="sp-nav next" onClick={() => step(1)} aria-label="next project">›</button>
          </>}
          <button type="button" className="sp-x" onClick={onClose} aria-label="close">×</button>
        </div>
      )}
    </dialog>
  );
}
