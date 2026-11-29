// The tomato on top: grumpy face on hover, talks back when poked.
import { LINES, TOO_MANY_POKES } from '../data/tomatoLines';

export const onFace = (q) => q.x > 170 && q.x < 420 && q.y > 95 && q.y < 230;
export const onDome = (q) => q.x > 10 && q.x < 720 && q.y > -8 && q.y < 272;

/** el: { face (angry <image>), say (bubble div), machine (<g>), scene (<svg>) }, isOnPage() */
export function createTomato(el, isOnPage) {
  let deck = [], hov = false, talking = 0, pokes = [];
  const mood = () => el.face.setAttribute('opacity', (hov || talking) && !isOnPage() ? '1' : '0');
  function next() {
    const now = performance.now();
    pokes = pokes.filter((t) => now - t < 5000);
    pokes.push(now);
    if (pokes.length >= 6) { pokes = []; return TOO_MANY_POKES; }
    if (!deck.length) {
      deck = LINES.slice();
      for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    }
    return deck.pop();
  }
  // keep the bubble right above the tomato's head
  function place() {
    const m = el.machine.getScreenCTM();
    if (!m) return;
    const p = el.scene.createSVGPoint();
    p.x = 365; p.y = -14;
    const q = p.matrixTransform(m);
    const w = el.say.offsetWidth / 2;
    el.say.style.left = Math.max(w + 10, Math.min(innerWidth - w - 10, q.x)) + 'px';
    el.say.style.top = Math.max(el.say.offsetHeight + 20, q.y) + 'px';
  }
  function say(text, ms = 2800) {
    if (isOnPage()) return;
    el.say.textContent = text;
    place();
    el.say.classList.add('on');
    clearTimeout(talking);
    talking = setTimeout(() => { talking = 0; el.say.classList.remove('on'); mood(); }, ms);
    mood();
  }
  addEventListener('resize', place);
  return {
    poke: () => say(next()),
    say,
    hover(v) { hov = v; mood(); },
    destroy() { clearTimeout(talking); removeEventListener('resize', place); },
  };
}
