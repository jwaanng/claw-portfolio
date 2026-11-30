// The shared crayon wall outside the machine.
// Strokes are stored in the drawing's own coordinates, so they land in the same place on every screen size.
import { shared, getUser, loadDoodles, watchDoodles, saveDoodles, adminSetWall, adminDeleteWall, adminBlock, doodlerCount } from './store';

const COL = '#4A2C1F', W = 7, MAXPTS = 1500, MAXSTROKES = 250, LOCAL_KEY = 'jw-my-doodles', DRAFT_KEY = 'jw-doodle-drafts';
// saves are batched: at most one every SAVE_GAP ms, so fast scribbling doesn't flood the database
const SAVE_GAP = 1500;
// each visitor gets 10 new strokes a day (the database enforces this too; see supabase/daily_strokes.sql)
const DAILY = 10, USE_KEY = 'jw-strokes-today';
const today = () => new Date().toISOString().slice(0, 10);
const usedToday = () => { try { const u = JSON.parse(localStorage.getItem(USE_KEY) || '{}'); return u.day === today() ? u.n : 0; } catch { return 0; } };
const setUsed = (n) => { try { localStorage.setItem(USE_KEY, JSON.stringify({ day: today(), n })); } catch { /* blocked */ } };
const STUCK_MSG = 'stuck it on the wall! everyone can see it now ✿';
const OUT_MSG = "you've used your 10 crayon strokes for today! come back tomorrow";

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
  let lastSave = 0, retries = 0, lastSent = '', lastGood = '[]';
  // drafts: new strokes stay on this screen (lighter) until the visitor sticks them on the wall
  let drafts = [], ghost = 1;
  try { drafts = clean(JSON.parse(localStorage.getItem(DRAFT_KEY) || '[]')); } catch { drafts = []; }
  const keepDrafts = () => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts)); } catch { /* blocked */ } cb.hasDraft?.(drafts.length); };
  const left = () => DAILY - usedToday() - drafts.length;
  // "N people have doodled here": everyone ever (from the database), refreshed when someone new draws
  let ever = null, everMe = false;
  const seen = new Set();
  const showCount = () => {
    if (ever == null) { const n = [...others.values()].filter((l) => l.length).length; cb.status(n ? n + (n === 1 ? ' other person has' : ' other people have') + ' doodled here' : ''); return; }
    cb.status(ever ? ever + (ever === 1 ? ' person has' : ' people have') + ' doodled here' : '');
  };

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
  function seg(m, x0, y0, x1, y1, style) {
    const a = m.a * dpr, ox = m.e * dpr, oy = m.f * dpr, X0 = x0 * a + ox, Y0 = y0 * a + oy, X1 = x1 * a + ox, Y1 = y1 * a + oy, w = W * a;
    ctx.strokeStyle = style || pat; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.9 * ghost; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(X0, Y0); ctx.lineTo(X1, Y1); ctx.stroke();
    ctx.globalAlpha = 0.55 * ghost; ctx.lineWidth = w * 0.55; ctx.beginPath(); ctx.moveTo(X0 + w * 0.12, Y0 - w * 0.1); ctx.lineTo(X1 + w * 0.12, Y1 - w * 0.1); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function drawStroke(m, p, style) {
    if (p.length === 2) { seg(m, p[0], p[1], p[0] + 0.5, p[1] + 0.5, style); return; }
    for (let i = 2; i < p.length; i += 2) seg(m, p[i - 2], p[i - 1], p[i], p[i + 1], style);
  }
  function redraw() {
    if (!pat) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    const m = scene.getScreenCTM();
    if (!m) return;
    others.forEach((list) => list.forEach((p) => drawStroke(m, p)));
    mine.forEach((p) => drawStroke(m, p));
    ghost = 0.55; drafts.forEach((p) => drawStroke(m, p)); if (cur) drawStroke(m, cur); ghost = 1;
    // admin: the picked stroke (or whole wall) glows tomato red
    if (sel) {
      const list = wallOf(sel.owner);
      (sel.whole ? list : [list[sel.i]]).forEach((p) => p && drawStroke(m, p, '#E24B3B'));
    }
  }
  const wallOf = (owner) => (owner === uid ? mine : others.get(owner) || []);

  /* --- admin: find the stroke under the pointer, then erase it, the whole wall, or block the visitor --- */
  let sel = null;
  function pick(e) {
    const [x, y] = toScene(e);
    let best = null, bd = 16; // within about two crayon widths
    const near = (p, owner, i) => {
      for (let j = 0; j < p.length; j += 2) {
        const ax = p[j], ay = p[j + 1], bx = p[j + 2] ?? ax, by = p[j + 3] ?? ay;
        const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
        const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
        const d = Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
        if (d < bd) { bd = d; best = { owner, i }; }
      }
    };
    others.forEach((list, owner) => list.forEach((p, i) => near(p, owner, i)));
    mine.forEach((p, i) => near(p, uid, i));
    sel = best ? { ...best, whole: false } : null;
    redraw();
    return best ? { owner: best.owner, i: best.i, count: wallOf(best.owner).length } : null;
  }
  function preview(whole) { if (sel) { sel.whole = whole; redraw(); } }
  function unpick() { sel = null; redraw(); }
  async function erase(whole) {
    if (!sel) return;
    const { owner, i } = sel, list = wallOf(owner);
    if (whole) await adminDeleteWall(owner);
    else await adminSetWall(owner, list.filter((_, j) => j !== i));
    if (owner === uid) { mine = whole ? [] : mine.filter((_, j) => j !== i); cb.hasMine(mine.length > 0); }
    else if (whole) others.delete(owner);
    else others.set(owner, list.filter((_, j) => j !== i));
    sel = null; redraw();
  }
  async function block() {
    if (!sel) return;
    const { owner } = sel;
    await adminBlock(owner);
    if (owner !== uid) others.delete(owner);
    sel = null; redraw();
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

  function start(e) {
    if (usedToday() >= DAILY) { cb.status(OUT_MSG); return; }
    if (left() <= 0) { cb.status('that\'s all your crayon for today! stick it on the wall, or undo a line to redraw it'); return; }
    drawing = true; cur = toScene(e); last = cur.slice(); ghost = 0.55; drawStroke(scene.getScreenCTM(), cur); ghost = 1; }
  function move(e) {
    if (!drawing) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e], m = scene.getScreenCTM();
    for (const ev of evs.length ? evs : [e]) {
      const [x, y] = toScene(ev);
      if (Math.hypot(x - last[0], y - last[1]) < 2.2 || cur.length >= MAXPTS * 2) continue;
      ghost = 0.55; seg(m, last[0], last[1], x, y); ghost = 1; cur.push(x, y); last = [x, y];
    }
  }
  function end() {
    if (!drawing) return;
    drawing = false; drafts.push(cur); cur = null;
    justDrew = true; setTimeout(() => { justDrew = false; }, 0);
    keepDrafts();
    const n = left();
    cb.status(n <= 0 ? 'that\'s all your crayon for today. stick it on the wall when you\'re happy with it ✿'
      : 'only you can see this for now · ' + n + (n === 1 ? ' line' : ' lines') + ' left today');
  }
  // "stick it on the wall": drafts become part of this visitor's shared wall
  function publish() {
    if (!drafts.length) return;
    const n = drafts.length;
    mine.push(...drafts);
    while (mine.length > MAXSTROKES) mine.shift();
    setUsed(usedToday() + n);
    drafts = []; keepDrafts();
    changedMine(); redraw(); milestone();
    cb.status(canSave || !shared ? STUCK_MSG : 'you can see everyone\'s doodles, but yours stay on your screen');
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
    lastSent = JSON.stringify(mine);
    try {
      await saveDoodles(uid, mine); retries = 0; lastGood = lastSent;
      // my first ever stroke: the total now includes me
      if (!everMe && mine.length && ever != null) { everMe = true; doodlerCount().then((n) => { if (n != null) { ever = n; showCount(); } }); }
    }
    catch (e) {
      console.warn(e.message);
      // the database asked us to slow down: try again a little later, a few times at most
      if (/slow down|busy/i.test(e.message) && retries < 3 && !gone) { retries++; writing = false; clearTimeout(timer); timer = setTimeout(save, 2500 * retries); return; }
      // over today's limit (e.g. drawn in another browser): take back the strokes that didn't save
      if (/daily stroke limit|strokes_not_too_many/i.test(e.message)) {
        if (/daily/i.test(e.message)) setUsed(DAILY);
        mine = clean(JSON.parse(lastGood)); lastSent = lastGood; cb.hasMine(mine.length > 0); redraw();
        cb.status(/daily/i.test(e.message) ? OUT_MSG : 'your wall is full! undo or clear some strokes first');
      } else cb.status('couldn\'t save that doodle');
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
      lastGood = lastSent = JSON.stringify(mine);
      cb.hasMine(mine.length > 0);
      // only count people whose wall still has something on it
      others.forEach((l, o) => { if (l.length) seen.add(o); });
      ever = await doodlerCount();
      everMe = mine.length > 0;
      showCount();
    } catch (e) { cb.status('shared doodles can\'t load right now'); console.warn(e.message); }
    ready = true; lastTotal = total(); redraw();
    stop = watchDoodles((p) => {
      const owner = p.eventType === 'DELETE' ? p.old.owner : p.new.owner;
      if (owner === uid) {
        // my own wall changed on the server: either the echo of my own save (ignore it),
        // or it was changed somewhere else (take the server's version so we don't save over it)
        if (p.eventType === 'DELETE') mine = [];
        else if (JSON.stringify(p.new.strokes) !== lastSent && !drawing) mine = clean(p.new.strokes);
        else return;
        lastSent = JSON.stringify(mine); cb.hasMine(mine.length > 0);
      } else if (p.eventType === 'DELETE') others.delete(owner);
      else {
        const list = clean(p.new.strokes);
        others.set(owner, list);
        // someone new just drew for the first time this visit: count them live
        if (list.length && !seen.has(owner)) { seen.add(owner); if (ever != null) doodlerCount().then((n) => { if (n != null) { ever = n; showCount(); } }); }
      }
      redraw(); milestone();
    });
  }

  resize();
  connect();
  setTimeout(() => cb.hasDraft?.(drafts.length), 0);
  return {
    start, move, end, resize, redraw, pick, preview, unpick, erase, block,
    admin: false,
    publish,
    undo() { if (drafts.length) { drafts.pop(); keepDrafts(); redraw(); } },
    clear() { drafts = []; keepDrafts(); redraw(); },
    takeDown() { mine = []; redraw(); changedMine(); },
    get drawing() { return drawing; },
    get justDrew() { return justDrew; },
    destroy() { gone = true; clearTimeout(timer); stop?.(); },
  };
}
