import { useEffect, useRef } from 'react';

// The "cities" collage on the me page. Laid out on a 962 x 626 board in the same spots as
// Jessie's mockup: [x, y] is each piece's center, w/h its size, r its tilt in degrees.
// Nothing moves; hovering a piece makes it pop up.
const C = '/assets/cities/', A = '/assets/about_me_assets/';
const W = 962, H = 626;
const PIECES = [
  { kind: 'paper', src: C + 'paper.jpg', x: 487, y: 317, w: 870, h: 478, r: -1.5 },
  { src: C + 'toronto.jpg', alt: 'the toronto skyline at sunset, seen across a park', x: 171, y: 237, w: 150, h: 200, r: 3 },
  { src: A + 'red-critter.png', alt: '', x: 88, y: 316, w: 73, h: 77, r: -8 },
  { src: C + 'san-francisco.jpg', alt: "the fisherman's wharf sign and a streetcar in san francisco", x: 364, y: 432, w: 159, h: 213, r: -7 },
  { src: C + 'hangzhou-lotus.jpg', alt: 'a lotus pond and stone steps on a hangzhou campus', x: 532, y: 238, w: 156, h: 208, r: 1 },
  { src: C + 'hangzhou-lake.jpg', alt: 'jessie looking out over the lake in hangzhou at sunset', x: 635, y: 318, w: 131, h: 172, r: 18 },
  { src: C + 'strawberry-cat.png', alt: '', x: 538, y: 362, w: 100, h: 111, r: 0 },
  { src: C + 'qingyuan.jpg', alt: 'green terraced hills and rocks in qingyuan', x: 792, y: 428, w: 138, h: 184, r: 4.5 },
  // bits of tape holding the photos down
  { src: C + 'tape-smiley.png', alt: '', x: 172, y: 138, w: 90, h: 32, r: -6 },
  { src: C + 'tape-blue.png', alt: '', x: 424, y: 323, w: 70, h: 22, r: 32 },
  { src: A + 'tape.png', alt: '', x: 560, y: 138, w: 70, h: 21, r: 8 },
  { src: C + 'tape-blue.png', alt: '', x: 676, y: 414, w: 60, h: 19, r: -38 },
  { src: C + 'tape-smiley.png', alt: '', x: 796, y: 338, w: 80, h: 28, r: 4 },
  { kind: 'arrows' },
  { kind: 'text', text: 'my home, toronto', x: 264, y: 172 },
  { kind: 'text', text: 'san francisco :)', x: 130, y: 390 },
  { kind: 'text', text: 'hangzhou, where I did\nmy exchange semester!', x: 643, y: 182 },
  { kind: 'text', text: 'qingyuan, “minecraft irl”', x: 490, y: 497 },
  { src: A + 'tape.png', alt: '', x: 470, y: 60, w: 211, h: 62, r: -3 },
  { src: A + 'star.png', alt: '', x: 860, y: 111, w: 92, h: 88, r: 0 },
  { src: C + 'ticket.png', alt: 'a ticket that says good things are coming', x: 255, y: 92, w: 120, h: 75, r: -8 },
  { src: C + 'bow.png', alt: '', x: 66, y: 86, w: 78, h: 80, r: -12 },
  { src: C + 'teddy.png', alt: 'a teddy bear hugging a bunny plush', x: 352, y: 262, w: 105, h: 103, r: -4 },
  { src: C + 'cake.png', alt: 'a strawberry shortcake', x: 893, y: 548, w: 100, h: 93, r: 6 },
  { src: C + 'raspberry-cat.png', alt: '', x: 110, y: 529, w: 120, h: 140, r: 0 },
];
// hand-drawn arrows from each caption to its photo(s): cubic curves [start, ctrl1, ctrl2, tip]
const ARROWS = [
  [[322, 200], [316, 226], [280, 233], [251, 226]], // my home, toronto
  [[254, 404], [272, 404], [280, 421], [287, 436]], // san francisco
  [[662, 176], [652, 155], [630, 151], [613, 160]], // hangzhou -> lotus pond
  [[738, 231], [735, 247], [723, 255], [709, 256]], // hangzhou -> lake
  [[707, 497], [716, 489], [715, 475], [721, 463]], // qingyuan
];
function arrowPath([p0, c1, c2, p3]) {
  const a = Math.atan2(p3[1] - c2[1], p3[0] - c2[0]), L = 9, s = 0.5;
  const head = (d) => `M${p3[0]} ${p3[1]} L${(p3[0] - L * Math.cos(a + d)).toFixed(1)} ${(p3[1] - L * Math.sin(a + d)).toFixed(1)}`;
  return `M${p0} C${c1} ${c2} ${p3} ${head(s)} ${head(-s)}`;
}
const pct = (v, of) => (v / of) * 100 + '%';
const box = (p) => ({ left: pct(p.x - p.w / 2, W), top: pct(p.y - p.h / 2, H), width: pct(p.w, W), height: pct(p.h, H), '--r': p.r + 'deg' });

export default function CitiesPopup({ open, onClose }) {
  const dlg = useRef(null);
  useEffect(() => {
    const d = dlg.current;
    // focus the popup itself so the close button doesn't show a focus ring on a mouse click
    if (open && !d.open) { d.showModal(); d.focus(); }
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={dlg} className="cities" tabIndex={-1} aria-label="places i've been" onClose={onClose}
      // keep the site's own shortcuts (Escape = home, arrows = switch page) out of the popup
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => { if (e.target === dlg.current) onClose(); }}>
      <div className="cities-board">
        {PIECES.map((p, i) => {
          if (p.kind === 'text') return (
            <p key={i} className="cz ctext" style={{ left: pct(p.x, W), top: pct(p.y, H) }}>{p.text}</p>
          );
          if (p.kind === 'arrows') return (
            <svg key={i} className="carrows" viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
              {ARROWS.map((a, j) => <path key={j} d={arrowPath(a)} />)}
            </svg>
          );
          return (
            <img key={i} className={'cz' + (p.kind === 'paper' ? ' cpaper' : '')} src={p.src} alt={p.alt || ''}
              style={box(p)} draggable="false" loading="lazy" />
          );
        })}
        <p className="cities-note">photos © jessie wang · please don’t reuse without permission</p>
        <button type="button" className="cities-x" onClick={onClose} aria-label="close">×</button>
      </div>
    </dialog>
  );
}
