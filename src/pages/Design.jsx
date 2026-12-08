import { useRef, useState } from 'react';
import { PROJECTS, P } from '../data/projects';
import DesignShowcase, { WIDGETS } from '../components/DesignShowcase';

// design (jessiewang.me/design): a sentence with live design pieces tucked into it, then big tiles
// for design projects. Clicking a piece opens it big over the blurred page (DesignShowcase).
// Coding projects have their own page: the map in src/pages/Projects.jsx.

const SUN = PROJECTS.findIndex((p) => p.widget === 'sun');
const STAMP = PROJECTS.findIndex((p) => p.widget === 'stamp');
// the intro: plain text, with a project number where its live piece sits inline
const INTRO = [
  'i play around with making fun features. for those who', SUN, 'like sunlight. for those who', STAMP, 'send snailmail.',
  'lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. ut enim ad minim veniam',
];
// the design tiles under the intro. Empty for now: 'wide' and 'tall' sit side by side, 'full' spans the row
const DESIGN_TILES = ['wide', 'tall', 'full'];

export default function Design() {
  const [show, setShow] = useState(null);
  const opener = useRef(null);
  const open = (k, el) => { opener.current = el; setShow(k); };

  return (
    <div className="pm">
      <div className="pm-head">
        <h3 className="pm-title"><img src={P + 'peak-in-my-mind.png'} alt="peak in my mind" width="1400" height="357" /></h3>
      </div>
      <div className="pg">
        <p className="pg-lede">
          {INTRO.map((part, n) => {
            if (typeof part === 'string') return <span key={n}>{part} </span>;
            const p = PROJECTS[part], Wg = p && WIDGETS[p.widget];
            return Wg ? (
              <button key={n} type="button" className={'pg-chip ' + p.widget} aria-label={'open ' + p.title + ': ' + (p.blurb || p.line)} aria-haspopup="dialog"
                onClick={(e) => open(part, e.currentTarget)}>
                <Wg preview />
              </button>
            ) : null;
          })}
        </p>
        <div className="pg-tiles">
          {DESIGN_TILES.map((size, n) => (
            <div key={n} className={'pg-tile ' + size}><span>design project coming soon ✿</span></div>
          ))}
        </div>
      </div>
      <DesignShowcase at={show} onClose={() => { setShow(null); opener.current?.focus({ preventScroll: true }); }} />
    </div>
  );
}
