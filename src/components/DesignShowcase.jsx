import { useEffect, useRef } from 'react';
import { PROJECTS } from '../data/projects';
import SunArcWidget from './SunArcWidget';
import StampStudio from './StampStudio';

// live design pieces, by the project field `widget`
export const WIDGETS = { sun: SunArcWidget, stamp: StampStudio };

// a design project opened from the map: just the live piece, big, over the blurred page,
// with one quiet line under it. No scrapbook: the design speaks for itself.
export default function DesignShowcase({ at, onClose }) {
  const dlg = useRef(null);
  const open = at != null;
  useEffect(() => {
    const d = dlg.current;
    if (open && !d.open) { d.showModal(); d.focus(); }
    if (!open && d.open) d.close();
  }, [open]);
  const p = open ? PROJECTS[at] : null;
  const Wg = p && WIDGETS[p.widget];

  return (
    <dialog ref={dlg} className="showcase" tabIndex={-1} aria-label={p ? p.title : 'design'} onClose={onClose}
      onKeyDown={(e) => e.stopPropagation()} // keep the site's shortcuts (Escape = home, arrows = switch page) out of here
      onClick={(e) => { if (e.target === dlg.current || e.target.classList.contains('sc-stage')) onClose(); }}>
      {p && (
        <div className="sc-stage" key={at}>
          <div className={'sc-piece ' + p.widget}>{Wg && <Wg />}</div>
          <p className="sc-blurb">{p.blurb || p.line}</p>
          <button type="button" className="sc-x" onClick={onClose} aria-label="close">×</button>
        </div>
      )}
    </dialog>
  );
}
