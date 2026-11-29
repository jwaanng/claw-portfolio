// The shared crayon wall outside the machine.
// Strokes are stored in the drawing's own coordinates, so they land in the same place on every screen size.
import { shared, getUser, loadDoodles, watchDoodles, saveDoodles } from './store';

const COL = '#4A2C1F', W = 7, MAXPTS = 1500, MAXSTROKES = 250, LOCAL_KEY = 'jw-my-doodles';
// saves are batched: at most one every SAVE_GAP ms, so fast scribbling doesn't flood the database
const SAVE_GAP = 1500;

// strokes from other people are untrusted: keep only well-formed number lists
function clean(raw) {
  const out = [];
  if (!Array.isArray(raw)) return out;
  for (const p of raw.slice(-MAXSTROKES)) {
    if (!Array.isArray(p) || p.length < 2 || p.length % 2) continue;
    const q = p.slice(0, MAXPTS * 2).map(Number);
    if (q.every((v) => Number.isFinite(v) && Math.abs(v) < 5000)) out.push(q);
  }
  return out;
}

/** el: { canvas, scene }, cb: { status(text), hasMine(bool), milestone() } */
export function createDoodles(el, cb) {
  const { canvas: cv, scene } = el;
  const ctx = cv.getContext('2d');
  let dpr = 1, mine = [], others = new Map(), cur = null, drawing = false, justDrew = false, last = null, pat = null;
  let uid = null, canSave = false, timer = 0, writing = false, dirty = false, ready = false, lastTotal = 0, lastParty = 0, stop = null, gone = false;
  let lastSave = 0, retries = 0;

  // waxy grain: speckled alpha in the crayon colour, pinned to the screen like paper tooth
  const grain = document.createElement('canvas');
  grain.width = grain.height = 160;
  (() => {
    const g = grain.getContext('2d'), id = g.createImageData(160, 160), d = id.data, n = new Float32Array(160 * 160);
    for (let i = 0; i < n.length; i++) n[i] = Math.random();
    const r = parseInt(COL.slice(1, 3), 16), gg = parseInt(COL.slice(3, 5), 16), b = parseInt(COL.slice(5, 7), 16);
    for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) {
      const i = y * 160 + x, v = (n[i] + n[((y + 1) % 160) * 160 + x] + n[y * 160 + ((x + 1) % 160)] + n[((y + 159) % 160) * 160 + ((x + 2) % 160)]) / 4;
      d[i * 4] = r; d[i * 4 + 1] = gg; d[i * 4 + 2] = b; d[i * 4 + 3] = v < 0.3 ? 0 : v < 0.38 ? 120 : 235;
    }
    g.putImageData(id, 0, 0);
  })();

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
    pat = ctx.createPattern(grain, 'repeat');
    redraw();
  }
  const toScene = (e) => {
    const p = scene.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    const q = p.matrixTransform(scene.getScreenCTM().inverse());
    return [Math.round(q.x), Math.round(q.y)];
  };
  function seg(m, x0, y0, x1, y1) {
    const a = m.a * dpr, ox = m.e * dpr, oy = m.f * dpr, X0 = x0 * a + ox, Y0 = y0 * a + oy, X1 = x1 * a + ox, Y1 = y1 * a + oy, w = W * a;
    ctx.strokeStyle = pat; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.9; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(X0, Y0); ctx.lineTo(X1, Y1); ctx.stroke();
    ctx.globalAlpha = 0.55; ctx.lineWidth = w * 0.55; ctx.beginPath(); ctx.moveTo(X0 + w * 0.12, Y0 - w * 0.1); ctx.lineTo(X1 + w * 0.12, Y1 - w * 0.1); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function drawStroke(m, p) {
    if (p.length === 2) { seg(m, p[0], p[1], p[0] + 0.5, p[1] + 0.5); return; }
    for (let i = 2; i < p.length; i += 2) seg(m, p[i - 2], p[i - 1], p[i], p[i + 1]);
  }
  function redraw() {
    if (!pat) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    const m = scene.getScreenCTM();
    if (!m) return;
    others.forEach((list) => list.forEach((p) => drawStroke(m, p)));
    mine.forEach((p) => drawStroke(m, p));
    if (cur) drawStroke(m, cur);
  }

  // every time the wall passes another 20 strokes, the tomato notices
  const total = () => { let n = mine.length; others.forEach((l) => { n += l.length; }); return n; };
  function milestone() {
    const t = total();
    if (ready && t >= 20 && Math.floor(t / 20) > Math.floor(lastTotal / 20) && performance.now() - lastParty > 20000) {
      lastParty = performance.now();
      cb.milestone();
    }
    lastTotal = t;
  }

  function start(e) { drawing = true; cur = toScene(e); last = cur.slice(); drawStroke(scene.getScreenCTM(), cur); }
  function move(e) {
    if (!drawing) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e], m = scene.getScreenCTM();
    for (const ev of evs.length ? evs : [e]) {
      const [x, y] = toScene(ev);
      if (Math.hypot(x - last[0], y - last[1]) < 2.2 || cur.length >= MAXPTS * 2) continue;
      seg(m, last[0], last[1], x, y); cur.push(x, y); last = [x, y];
    }
  }
  function end() {
    if (!drawing) return;
    drawing = false; mine.push(cur); cur = null;
    if (mine.length > MAXSTROKES) mine.shift();
    justDrew = true; setTimeout(() => { justDrew = false; }, 0);
    changedMine();
    milestone();
  }
  function changedMine() { cb.hasMine(mine.length > 0); queueSave(); }

  function queueSave() {
    if (!canSave) {
      try { localStorage.setItem(LOCAL_KEY, JSON.stringify(mine)); } catch { /* storage full or blocked */ }
      if (mine.length) cb.status(shared ? 'you can see everyone\'s doodles, but yours stay on your screen' : 'your doodles stay on this screen');
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(save, Math.max(600, SAVE_GAP - (performance.now() - lastSave)));
  }
  async function save() {
    if (writing) { dirty = true; return; }
    writing = true; dirty = false; lastSave = performance.now();
    while (JSON.stringify(mine).length > 190000 && mine.length > 1) mine.shift();
    try { await saveDoodles(uid, mine); retries = 0; }
    catch (e) {
      console.warn(e.message);
      // the database asked us to slow down: try again a little later, a few times at most
      if (/slow down|busy/i.test(e.message) && retries < 3 && !gone) { retries++; writing = false; clearTimeout(timer); timer = setTimeout(save, 2500 * retries); return; }
      cb.status('couldn\'t save that doodle');
    }
    writing = false;
    if (dirty) queueSave();
  }

  async function connect() {
    if (!shared) {
      try { mine = clean(JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]')); } catch { mine = []; }
      ready = true; lastTotal = total(); cb.hasMine(mine.length > 0); redraw();
      return;
    }
    const user = await getUser();
    if (gone) return;
    uid = user?.id || null;
    canSave = !!uid;
    try {
      const rows = await loadDoodles();
      if (gone) return;
      rows.forEach((r) => { if (r.owner === uid) mine = clean(r.strokes).concat(mine); else others.set(r.owner, clean(r.strokes)); });
      cb.hasMine(mine.length > 0);
      // only count people whose wall still has something on it
      const n = [...others.values()].filter((l) => l.length).length;
      cb.status(n ? n + (n === 1 ? ' other person has' : ' other people have') + ' doodled here' : '');
    } catch (e) { cb.status('shared doodles can\'t load right now'); console.warn(e.message); }
    ready = true; lastTotal = total(); redraw();
    stop = watchDoodles((p) => {
      if (p.eventType === 'DELETE') others.delete(p.old.owner);
      else if (p.new.owner !== uid) others.set(p.new.owner, clean(p.new.strokes));
      else return;
      redraw(); milestone();
    });
  }

  resize();
  connect();
  return {
    start, move, end, resize, redraw,
    undo() { mine.pop(); redraw(); changedMine(); },
    clear() { mine = []; redraw(); changedMine(); },
    get drawing() { return drawing; },
    get justDrew() { return justDrew; },
    destroy() { gone = true; clearTimeout(timer); stop?.(); },
  };
}
