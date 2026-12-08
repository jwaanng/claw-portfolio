import { useEffect, useRef, useState } from 'react';
import { makeDraggable } from '../lib/stickers';
import CitiesPopup from '../components/CitiesPopup';

const A = '/assets/about_me_assets/';
// The collage, laid out on a 400 x 460 board in the same spots as the mockup (x, y, width in px).
// Everything except the polaroid can be dragged; later items sit on top.
const W = 400, H = 460;
const POLAROID = { x: 51, y: 52, w: 277 };
const STICKERS = [
  { src: 'tape.png', alt: 'red gingham washi tape', x: 118, y: 19, w: 157 },
  { src: 'cat-photo.png', alt: 'a white cartoon cat about to eat a bowl of noodles', x: 280, y: 88, w: 109 },
  { src: 'purple-critter.png', alt: 'a little purple critter doodle', x: 285, y: 3, w: 61 },
  { src: 'sword-cat-photo.png', alt: 'a cat standing up holding a diamond sword', x: 5, y: 311, w: 113 },
  { src: 'apple-roll.png', alt: 'an apple-shaped roll cake with a tiny face', x: 62, y: 352, w: 107 },
  { src: 'price-tag.png', alt: 'a 1.50 price tag', x: 288, y: 344, w: 83 },
  { src: 'star.png', alt: 'a red felt star patch', x: 300, y: 287, w: 99 },
  { src: 'red-critter.png', alt: 'a little red critter doodle', x: 234, y: 367, w: 83 },
  { src: 'cactus.png', alt: 'a little cactus critter doodle', x: 4, y: 12, w: 76 },
];
const at = ({ x, y, w }) => ({ left: (x / W) * 100 + '%', top: (y / H) * 100 + '%', width: (w / W) * 100 + '%' });

export default function About() {
  const board = useRef(null);
  const [cities, setCities] = useState(false);
  const citiesBtn = useRef(null);
  const closeCities = () => { setCities(false); citiesBtn.current?.focus({ preventScroll: true }); };
  useEffect(() => makeDraggable(board.current), []);

  return (
    <div className="ab-wrap">
      <div className="board" ref={board}>
        <img className="ab-pol" src={A + 'Frame%202.png'} style={at(POLAROID)} draggable="false"
          alt="jessie holding a cake on a balcony at night, with the city lights behind her" />
        {STICKERS.map((s) => (
          <img key={s.src} className="stk" src={A + s.src} style={at(s)} draggable="false" tabIndex={0}
            alt={s.alt} />
        ))}
      </div>
      <div className="ab-text">
        <h3 className="ab-hi"><img src={A + 'hi-im-jessie.png'} alt="hi! i'm jessie" width="359" height="109" /></h3>
        <p>i’m a student studying computer science at the university of toronto who is passionate about building things at the intersection of technology, human, and art!</p>
        <p>i love exploring new <button type="button" className="ab-link" ref={citiesBtn} onClick={() => setCities(true)} aria-haspopup="dialog">cities</button>, discovering good food, playing badminton, and finding inspiration in the little things along the way.</p>
        <p>a motto i live by is, “everyone knows something you don’t”</p>
      </div>
      <p className="ab-hint">hint: drag the stickers around!</p>
      <CitiesPopup open={cities} onClose={closeCities} />
    </div>
  );
}
