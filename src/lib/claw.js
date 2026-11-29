// The claw machine's moving parts. React draws the SVG once; this engine moves the claw,
// capsules and labels every frame by setting attributes directly (much smoother than re-rendering).
import { reduce, sleep, clamp, lerp, easeOut, tween } from './anim';

export const CR = 37, RAIL = 318, REST = 380, HOLD = 44, CS = 0.34, OUT = '#392214';
// capsule homes inside the glass (machine-drawing units); index 4 is the golden capsule
export const CAPX = [214, 318, 420, 522, 368];
export const CAPY = [612, 630, 610, 628, 566];
export const ROT = [-14, 10, -6, 16, -10];
export const TAGY = [-66, -66, -66, -66, -72];

export const capArtString = (cap) =>
  cap === 'coin'
    ? '<g><circle r="34" fill="#F2C14E" stroke="#4A2C1F" stroke-width="5"/><circle r="23" fill="none" stroke="#C27A12" stroke-width="3"/><text y="11" text-anchor="middle" font-family="Be Vietnam Pro, sans-serif" font-weight="800" font-size="30" fill="#4A2C1F">1</text></g>'
    : '<image href="/assets/cap-' + cap + '.png" x="-38" y="-37" width="76" height="74"/>';
const heldSvg = (cap, rot) => '<g transform="translate(0,' + HOLD + ') rotate(' + rot + ')">' + capArtString(cap) + '</g>';

/**
 * el: DOM nodes { clawG, pl, pr, str, trolley, burst, bubble, held, caps:[{g, body, tag, tw, spark}] }
 * defs: [{id, cap}] one per capsule in the machine
 * cb: { cover(), uncover(), openPage(i), onGold() }
 */
export function createClaw(el, defs, cb) {
  const claw = { x: 350, y: REST, open: 0.6, sw: 0 };
  const caps = defs.map((d, i) => ({ ...d, hx: CAPX[i], hy: CAPY[i], rot: ROT[i], w: 0, lw: 0, sc: 1, vis: true }));
  const s = { busy: false, onPage: false, held: -1, sel: -1, hover: -1, demoing: false, kbd: false, ptr: null };
  let raf = 0, vx = 0, lastX = claw.x;

  function burst(x, y) {
    tween(450, (k) => {
      el.burst.setAttribute('opacity', (1 - k).toFixed(2));
      el.burst.setAttribute('transform', 'translate(' + x + ',' + y + ') scale(' + (0.6 + k * 0.7) + ')');
    }, easeOut);
  }
  const showBubble = () => el.bubble.setAttribute('opacity', '1');
  const hideBubble = () => tween(250, (k) => el.bubble.setAttribute('opacity', (1 - k).toFixed(2)));

  async function emptyGrab() {
    s.busy = true;
    const y0 = claw.y;
    await tween(220, (k) => { claw.y = y0 + k * 70; claw.open = lerp(0.6, 1, k); });
    await tween(140, (k) => { claw.open = lerp(1, 0, k); });
    await tween(260, (k) => { claw.y = y0 + 70 - k * 70; claw.open = lerp(0, 0.6, k); });
    s.busy = false;
  }
  async function pickUp(i) {
    const c = caps[i], sx = claw.x, sy = claw.y;
    await tween(500, (k) => { claw.x = lerp(sx, c.hx, k); claw.y = lerp(sy, REST, k); claw.open = lerp(claw.open, 1, k); });
    await tween(420, (k) => { claw.y = lerp(REST, c.hy - HOLD, k); }, (k) => k * k * (3 - 2 * k));
    await tween(160, (k) => { claw.open = lerp(1, 0, k); });
    burst(c.hx, c.hy);
    s.held = i;
    c.vis = false;
    el.held.innerHTML = heldSvg(c.cap, c.rot);
    await sleep(110);
  }
  // little "your turn!" demo when the page loads
  async function demo(i) {
    if (s.busy || s.onPage) return;
    s.busy = true; s.demoing = true;
    await pickUp(i);
    const c = caps[i];
    await tween(560, (k) => { claw.y = lerp(c.hy - HOLD, c.hy - 170, k); }, easeOut);
    showBubble();
    await sleep(1000);
    await tween(480, (k) => { claw.y = lerp(c.hy - 170, c.hy - HOLD, k); });
    await tween(160, (k) => { claw.open = lerp(0, 1, k); });
    s.held = -1; el.held.innerHTML = ''; c.vis = true;
    await tween(420, (k) => { claw.y = lerp(c.hy - HOLD, REST, k); });
    s.busy = false; s.demoing = false;
    setTimeout(() => { if (!s.busy) hideBubble(); }, reduce ? 1 : 2400);
  }
  async function grab(i) {
    if (s.onPage || (s.busy && !s.demoing)) return;
    if (s.demoing) await new Promise((r) => { const w = () => (s.demoing ? requestAnimationFrame(w) : r()); w(); });
    if (s.busy) return;
    s.busy = true; s.sel = i; hideBubble();
    if (caps[i].id === 'gold') {
      await pickUp(i);
      el.caps[i].spark?.remove();
      await tween(520, (k) => { claw.y = lerp(caps[i].hy - HOLD, RAIL + 80, k); }, easeOut);
      burst(claw.x, claw.y + HOLD);
      await sleep(250);
      s.held = -1; el.held.innerHTML = ''; s.sel = -1;
      cb.onGold();
      s.busy = false;
      return;
    }
    await pickUp(i);
    // up to the top, then the claw swings down with it as crayon scribbles fill the screen
    await tween(520, (k) => { claw.y = lerp(caps[i].hy - HOLD, RAIL + 40, k); }, easeOut);
    const down = tween(900, (k) => { claw.y = lerp(RAIL + 40, 800, k * k); claw.sw = Math.sin(k * 9) * 0.2 * (1 - k); });
    await sleep(200);
    await cb.cover();
    await down;
    cb.openPage(i);
    await cb.uncover();
    s.busy = false;
  }

  // called while the screen is covered on the way home
  function resetForHome() {
    claw.y = REST; claw.open = 0.6; claw.sw = 0;
    if (s.held < 0) return null;
    const c = caps[s.held];
    c.vis = true; c.sc = 0.05; claw.x = c.hx;
    s.held = -1; el.held.innerHTML = '';
    return c;
  }
  async function popBack(c) {
    if (!c) return;
    await tween(420, (k) => { c.sc = Math.max(0.05, 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2)); }, (k) => k);
    c.sc = 1;
  }
  // switching pages from the menu: the claw "holds" the new page's capsule instead
  function switchHeld(i) {
    if (s.held >= 0) caps[s.held].vis = true;
    s.held = i < caps.length ? i : -1;
    if (s.held >= 0) caps[s.held].vis = false;
    s.sel = i;
  }

  function hitCapsule(q, r = CR + 12) {
    let h = -1;
    caps.forEach((c, i) => { if (c.vis && Math.hypot(q.x - c.hx, q.y - c.hy) < r) h = i; });
    return h;
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    t = (t || 0) / 1000;
    if (!s.busy && !s.onPage && s.held < 0) {
      let tx = 350, ty = REST;
      if (s.ptr && !s.kbd) { tx = clamp(s.ptr.x, 190, 520); ty = clamp(s.ptr.y - 60, REST - 20, 500); }
      else if (s.sel >= 0 && s.kbd) { tx = caps[s.sel].hx; ty = caps[s.sel].hy - 160; }
      else if (!reduce) { tx = 380 + Math.sin(t * 0.5) * 140; ty = REST + Math.sin(t * 1.1) * 10; }
      claw.x += (tx - claw.x) * 0.14; claw.y += (ty - claw.y) * 0.14; claw.open += (0.6 - claw.open) * 0.1;
    }
    vx = lerp(vx, claw.x - lastX, 0.3); lastX = claw.x;
    const sw = s.busy ? claw.sw : clamp(-vx * 0.025, -0.3, 0.3);
    el.clawG.setAttribute('transform', 'translate(' + claw.x.toFixed(1) + ',' + claw.y.toFixed(1) + ') rotate(' + (sw * 57).toFixed(1) + ')');
    const pa = ((1 - claw.open) * 12).toFixed(1);
    el.pl.setAttribute('transform', 'rotate(-' + pa + ' -31 -2)');
    el.pr.setAttribute('transform', 'rotate(' + pa + ' 47 -2)');
    el.str.setAttribute('x1', claw.x.toFixed(1)); el.str.setAttribute('x2', claw.x.toFixed(1)); el.str.setAttribute('y2', (claw.y - 12).toFixed(1));
    el.trolley.setAttribute('transform', 'translate(' + claw.x.toFixed(1) + ',' + (RAIL - 36) + ') scale(' + CS + ')');
    if (el.bubble.getAttribute('opacity') !== '0') el.bubble.setAttribute('transform', 'translate(' + claw.x.toFixed(1) + ',' + (claw.y - 30).toFixed(1) + ')');
    const active = s.hover >= 0 ? s.hover : s.kbd ? s.sel : -1;
    caps.forEach((c, i) => {
      const n = el.caps[i];
      const on = i === active && !s.busy && !reduce;
      c.w += ((on ? 1 : 0) - c.w) * 0.15;
      const lift = c.w * (10 + Math.sin(t * 8) * 3), wig = c.w * Math.sin(t * 12) * 6;
      const tr = 'translate(' + c.hx + ',' + (c.hy - lift).toFixed(1) + ')';
      n.g.setAttribute('transform', tr); n.tw.setAttribute('transform', tr);
      n.body.setAttribute('transform', 'rotate(' + (c.rot + wig).toFixed(1) + ') scale(' + c.sc.toFixed(3) + ')');
      n.body.style.opacity = c.vis ? 1 : 0;
      c.lw += ((i === active && !s.busy && c.vis && !s.onPage ? 1 : 0) - c.lw) * 0.2;
      n.tag.setAttribute('opacity', c.lw.toFixed(2));
      n.tag.setAttribute('transform', 'translate(0,' + (TAGY[i] + (1 - c.lw) * 10).toFixed(1) + ')');
    });
  }
  raf = requestAnimationFrame(loop);
  const demoTimer = setTimeout(() => { if (!s.busy && !s.onPage) demo(1); }, reduce ? 1 : 1200);

  return {
    state: s,
    caps,
    grab,
    emptyGrab,
    hideBubble,
    resetForHome,
    popBack,
    switchHeld,
    hitCapsule,
    destroy() { cancelAnimationFrame(raf); clearTimeout(demoTimer); },
  };
}
