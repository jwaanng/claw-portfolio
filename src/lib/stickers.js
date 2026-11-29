// Draggable stickers on the "me" page. Plain DOM like the claw: React renders the board once,
// this moves things. Positions are stored in % of the board so they hold their place on resize.
import { clamp } from './anim';

export function makeDraggable(board) {
  const page = board.closest('.page') || document.documentElement;
  const stickers = [...board.querySelectorAll('.stk')];
  let top = stickers.length;
  let drag = null;

  // put a sticker at x,y (px from the board's corner), never letting it leave the visible page
  const place = (el, x, y) => {
    const b = board.getBoundingClientRect(), p = page.getBoundingClientRect();
    x = clamp(x, p.left - b.left, p.left + page.clientWidth - b.left - el.offsetWidth);
    y = clamp(y, p.top - b.top, p.top + page.clientHeight - b.top - el.offsetHeight);
    el.style.left = (x / b.width) * 100 + '%';
    el.style.top = (y / b.height) * 100 + '%';
  };
  const lift = (el) => { el.style.zIndex = ++top; };

  const down = (e) => {
    if (e.button > 0 || drag) return;
    const el = e.currentTarget;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    lift(el);
    el.classList.add('held');
    const b = board.getBoundingClientRect();
    drag = { el, id: e.pointerId, dx: e.clientX - b.left - el.offsetLeft, dy: e.clientY - b.top - el.offsetTop };
  };
  const move = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const b = board.getBoundingClientRect();
    place(drag.el, e.clientX - b.left - drag.dx, e.clientY - b.top - drag.dy);
  };
  const up = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.el.classList.remove('held');
    drag = null;
  };
  // keyboard: arrow keys nudge the focused sticker (hold shift for bigger steps)
  const key = (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const el = e.currentTarget, step = e.shiftKey ? 30 : 8;
    lift(el);
    place(el, el.offsetLeft + d[0] * step, el.offsetTop + d[1] * step);
  };

  const evs = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up, lostpointercapture: up, keydown: key };
  for (const el of stickers) for (const [k, fn] of Object.entries(evs)) el.addEventListener(k, fn);
  return () => {
    for (const el of stickers) for (const [k, fn] of Object.entries(evs)) el.removeEventListener(k, fn);
  };
}
