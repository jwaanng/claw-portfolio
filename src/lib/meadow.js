// The guest book meadow: every note is one of Jessie's creatures, walking around on a canvas.
import { reduce } from './anim';
import { META, HIP, COLS, MAX_CREATURES } from '../data/creatures';

const SC = 0.25, ONSCREEN = MAX_CREATURES;

/* --- sprites: her line art on top, a colour poured into the fill mask underneath --- */
const imgs = [];
const sprites = new Map();
function load(k) {
  if (!imgs[k]) {
    const ink = new Image(), fill = new Image();
    ink.src = '/assets/critters/c' + k + '-ink.png';
    fill.src = '/assets/critters/c' + k + '-fill.png';
    imgs[k] = { ink, fill, ok: false };
    Promise.all([ink.decode(), fill.decode()]).then(() => { imgs[k].ok = true; sprites.clear(); }).catch(() => {});
  }
  return imgs[k];
}
function sprite(k, c, dpr) {
  const key = k + '/' + c + '/' + dpr;
  let s = sprites.get(key);
  if (s) return s;
  const im = load(k);
  if (!im.ok) return null;
  const [w, h] = META[k], cv = document.createElement('canvas');
  cv.width = Math.ceil(w * SC * dpr); cv.height = Math.ceil(h * SC * dpr);
  const g = cv.getContext('2d');
  g.drawImage(im.fill, 0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = COLS[c]; g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'source-over'; g.drawImage(im.ink, 0, 0, cv.width, cv.height);
  sprites.set(key, cv);
  return cv;
}
export const preloadCreatures = () => META.forEach((_, k) => load(k));

const popEase = (k) => (k <= 0 ? 0 : 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2));

/** el: { canvas, bubble (div with .m and .n spans), form } */
export function createMeadow(el) {
  const cv = el.canvas, ctx = cv.getContext('2d'), bub = el.bubble;
  let W = 0, H = 0, dpr = 1, FLOOR = 0, raf = 0, last = 0, hover = null, pin = null, pinUntil = 0, fx = [];
  const crs = new Map();

  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    // creatures walk above the form, which floats over the bottom of the meadow
    const cr = cv.getBoundingClientRect(), fr = el.form?.getBoundingClientRect();
    FLOOR = fr && fr.top < cr.bottom && fr.top > cr.top ? fr.top - cr.top - 12 : H - 14;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    sprites.clear();
  }
  const ro = new ResizeObserver(size);
  ro.observe(cv);

  function make(e, isNew) {
    return {
      e, x: isNew ? W * (0.12 + Math.random() * 0.76) : 30 + Math.random() * Math.max(1, W - 60),
      y: isNew ? 0.4 + Math.random() * 0.4 : Math.random(), ty: Math.random(), dir: Math.random() < 0.5 ? -1 : 1,
      sp: 22 + Math.random() * 16, ph: Math.random() * 6, amp: 0, state: 'walk', t: Math.random() * 3, pop: isNew ? 0 : 1, box: null, cool: 0, jx: 0,
    };
  }

  function step(c, dt) {
    const still = c === hover || c === pin || reduce;
    if (c.cool > 0) c.cool -= dt;
    c.jx = 0;
    if (c.react) {
      const r = c.react;
      r.t -= dt; c.state = 'idle'; c.dir = c.partner.x > c.x ? 1 : -1;
      if (r.kind === 'fight') c.jx = Math.sin(performance.now() / 28 + c.ph) * 2.2;
      if (r.lead && (r.emit -= dt) <= 0) { r.emit = r.kind === 'love' ? 0.28 : 0.5; emitFx(r.kind, c, c.partner); }
      if (r.t <= 0) {
        // done: turn around and walk away from each other
        c.react = null; c.cool = 7; c.dir = c.partner.x > c.x ? -1 : 1; c.state = 'walk'; c.t = 2 + Math.random() * 2;
        if (r.kind === 'fight') { c.sp *= 1.25; setTimeout(() => { c.sp = 22 + Math.random() * 16; }, 2500); }
      }
      c.amp += (0 - c.amp) * Math.min(1, dt * 6);
      if (c.pop < 1) c.pop = Math.min(1, c.pop + dt * 1.8);
      return;
    }
    if (still) c.state = 'idle';
    else {
      c.t -= dt;
      if (c.t <= 0) {
        if (c.state === 'walk' && Math.random() < 0.45) { c.state = 'idle'; c.t = 0.8 + Math.random() * 2.4; }
        else { c.state = 'walk'; c.t = 2 + Math.random() * 5; if (Math.random() < 0.35) c.dir *= -1; c.ty = Math.random(); }
      }
    }
    c.amp += ((c.state === 'walk' ? 1 : 0) - c.amp) * Math.min(1, dt * 6);
    if (c.state === 'walk') { c.x += c.dir * c.sp * dt; c.y += (c.ty - c.y) * dt * 0.25; c.ph += c.sp * dt * 0.11; }
    const m = 26;
    if (c.x < m) { c.x = m; c.dir = 1; }
    if (c.x > W - m) { c.x = W - m; c.dir = -1; }
    if (c.pop < 1) c.pop = Math.min(1, c.pop + dt * 1.8);
  }

  function draw(c, big) {
    const { k, c: col } = c.e, sp = sprite(k, col, dpr);
    if (!sp) return;
    const sw = sp.width / dpr, sh = sp.height / dpr, foot = META[k][2] * SC,
      top = Math.min(H * 0.22, FLOOR * 0.4) + foot * big,
      fy = top + c.y * Math.max(0, (FLOOR || H - 14) - top), s = (0.82 + 0.26 * c.y) * big * popEase(c.pop);
    c.box = { l: c.x - (sw * s) / 2, r: c.x + (sw * s) / 2, t: fy - foot * s, b: fy + 4, fy };
    ctx.save();
    ctx.translate((c.x + c.jx) * dpr, fy * dpr);
    ctx.fillStyle = 'rgba(74,44,31,.13)';
    ctx.beginPath(); ctx.ellipse(0, 2 * dpr, sw * s * 0.3 * dpr, 4 * s * dpr, 0, 0, Math.PI * 2); ctx.fill();
    ctx.scale(c.dir * s * dpr, s * dpr);
    const sn = Math.sin(c.ph), bob = Math.abs(sn) * 2.4 * c.amp, P = sp.width / sw;
    if (!HIP[k]) {
      // no legs: waddle side to side
      ctx.rotate(sn * 0.09 * c.amp);
      ctx.drawImage(sp, -sw / 2, -foot - bob, sw, sh);
    } else {
      const hip = HIP[k] * sh, N = 10, stride = sh * 0.07 * c.amp;
      ctx.drawImage(sp, 0, 0, sp.width, hip * P, -sw / 2, -foot - bob, sw, hip);
      // legs stretch from the bobbing hip down to feet that stay planted, and swing in opposite directions
      const leg = foot - hip, k2 = (leg + bob) / leg, t0 = -leg - bob;
      for (let j = 0; j < N; j++) {
        const y0 = hip + ((sh - hip) * j) / N, hh = (sh - hip) / N, t = (j + 0.5) / N, sx = sn * stride * t, dy = t0 + (y0 - hip) * k2, dh = hh * k2 + 0.6;
        ctx.drawImage(sp, 0, y0 * P, sp.width / 2, hh * P, -sw / 2 + sx, dy, sw / 2, dh);
        ctx.drawImage(sp, sp.width / 2, y0 * P, sp.width / 2, hh * P, -sx, dy, sw / 2, dh);
      }
    }
    ctx.restore();
    // the sender's name floats above the head (hidden while this creature's speech bubble is showing)
    if (c !== (hover || pin)) {
      const fs = Math.round(12 * Math.min(1.15, big)), tx = (c.x + c.jx) * dpr, ty = (c.box.t - bob * s - 7) * dpr;
      ctx.save();
      ctx.globalAlpha = Math.min(1, Math.max(0, c.pop));
      ctx.font = '600 ' + fs * dpr + 'px "Be Vietnam Pro",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.lineJoin = 'round';
      ctx.lineWidth = 4 * dpr; ctx.strokeStyle = 'rgba(251,244,230,.92)';
      ctx.strokeText(c.e.n, tx, ty);
      ctx.fillStyle = '#C8473A';
      ctx.fillText(c.e.n, tx, ty);
      ctx.restore();
    }
  }

  /* --- bumping: two walkers that meet either fall in love or argue --- */
  function bumps(list) {
    if (reduce) return;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.box || a.react || a.cool > 0 || a.state !== 'walk' || a === hover || a === pin || a.pop < 1) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.box || b.react || b.cool > 0 || b === hover || b === pin || b.pop < 1) continue;
        const reach = (a.box.r - a.box.l + (b.box.r - b.box.l)) * 0.36;
        if (Math.abs(a.x - b.x) < reach && Math.abs(a.box.fy - b.box.fy) < 18) {
          const kind = Math.random() < 0.6 ? 'love' : 'fight';
          a.react = { kind, t: 2, lead: true, emit: 0 };
          b.react = { kind, t: 2, lead: false, emit: 0 };
          a.partner = b; b.partner = a;
          break;
        }
      }
    }
  }
  function emitFx(kind, a, b) {
    if (!a.box || !b.box) return;
    const mx = (a.x + b.x) / 2, top = Math.min(a.box.t, b.box.t);
    if (kind === 'love') {
      fx.push({ k: 'heart', x: mx + (Math.random() - 0.5) * 20, y: top + 6, vx: (Math.random() - 0.5) * 14, vy: -34, life: 1.3, max: 1.3, sz: 7 + Math.random() * 4, c: Math.random() < 0.5 ? '#E24B3B' : '#F4A6A0' });
    } else {
      fx.push({ k: 'cloud', x: mx, y: (a.box.t + a.box.fy) / 2 + 10, life: 0.55, max: 0.55, sz: 22 + Math.random() * 8, rot: Math.random() * 6 });
      [a, b].forEach((c) => fx.push({ k: 'vein', x: c.x + (c === a ? -1 : 1) * 8, y: c.box.t - 8, vx: 0, vy: -10, life: 0.9, max: 0.9, sz: 7 }));
    }
  }
  function heart(x, y, r) {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.6, y - r * 0.1, x - r * 0.7, y - r * 1.3, x, y - r * 0.35);
    ctx.bezierCurveTo(x + r * 0.7, y - r * 1.3, x + r * 1.6, y - r * 0.1, x, y + r * 0.9);
    ctx.closePath();
  }
  function drawFx(dt) {
    ctx.save(); ctx.scale(dpr, dpr); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    fx = fx.filter((f) => (f.life -= dt) > 0);
    fx.forEach((f) => {
      const k = f.life / f.max;
      ctx.globalAlpha = Math.min(1, k * 2);
      if (f.vy != null) { f.x += (f.vx || 0) * dt; f.y += f.vy * dt; }
      if (f.k === 'heart') {
        heart(f.x, f.y, f.sz * (1.15 - k * 0.3));
        ctx.fillStyle = f.c; ctx.fill(); ctx.strokeStyle = '#4A2C1F'; ctx.lineWidth = 1.6; ctx.stroke();
      } else if (f.k === 'vein') {
        ctx.strokeStyle = '#E24B3B'; ctx.lineWidth = 2.4;
        const r = f.sz;
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
          ctx.beginPath(); ctx.moveTo(f.x + sx * r * 0.35, f.y + sy * r);
          ctx.quadraticCurveTo(f.x + sx * r * 0.4, f.y + sy * r * 0.4, f.x + sx * r, f.y + sy * r * 0.35); ctx.stroke();
        });
      } else {
        ctx.strokeStyle = 'rgba(74,44,31,.55)'; ctx.fillStyle = '#FBF4E6'; ctx.lineWidth = 2;
        for (let q = 0; q < 6; q++) {
          const a = f.rot + (q / 6) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * f.sz * 0.7, f.y + Math.sin(a) * f.sz * 0.45, f.sz * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.beginPath(); ctx.ellipse(f.x, f.y, f.sz * 0.8, f.sz * 0.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4A2C1F'; ctx.font = '800 13px "Be Vietnam Pro",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(['#@!', '!?', 'grr', '>:('][Math.floor(f.rot * 10) % 4], f.x, f.y);
      }
    });
    ctx.restore();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (!W) size();
    ctx.clearRect(0, 0, cv.width, cv.height);
    const big = Math.max(0.8, Math.min(1.35, W / 900));
    if (pin && pinUntil && now > pinUntil) { pin = null; pinUntil = 0; }
    const list = [...crs.values()];
    bumps(list);
    list.sort((a, b) => a.y - b.y).forEach((c) => { step(c, dt); draw(c, big); });
    drawFx(dt);
    const who = hover || pin;
    if (who && who.box) {
      bub.querySelector('.m').textContent = who.e.m;
      bub.querySelector('.n').textContent = who.e.n;
      const bw = bub.offsetWidth / 2, x = Math.max(bw + 6, Math.min(W - bw - 6, (who.box.l + who.box.r) / 2));
      bub.style.left = x + 'px';
      bub.style.top = Math.max(who.box.t, bub.offsetHeight + 16) + 'px';
      bub.classList.add('on');
    } else bub.classList.remove('on');
  }

  function hit(e) {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null;
    crs.forEach((c) => { const b = c.box; if (b && x >= b.l && x <= b.r && y >= b.t && y <= b.b && (!best || c.y > best.y)) best = c; });
    return best;
  }
  const area = cv.parentElement;
  const onMove = (e) => { if (e.pointerType === 'mouse') { hover = hit(e); area.style.cursor = hover ? 'pointer' : ''; } };
  const onLeave = () => { hover = null; };
  const onDown = (e) => { if (e.pointerType !== 'mouse') { const c = hit(e); pin = c === pin ? null : c; pinUntil = 0; } };
  area.addEventListener('pointermove', onMove);
  area.addEventListener('pointerleave', onLeave);
  area.addEventListener('pointerdown', onDown);
  raf = requestAnimationFrame(frame);

  return {
    /** list: [[key, note]] newest first. Keeps creatures that are already walking. */
    sync(list) {
      const keep = new Set();
      list.slice(0, ONSCREEN).forEach(([key, e]) => { keep.add(key); if (!crs.has(key)) crs.set(key, make(e, false)); });
      [...crs.keys()].forEach((k) => { if (!keep.has(k)) crs.delete(k); });
    },
    /** a brand-new note: pops in and shows its bubble for a few seconds */
    spawn(key, e) {
      const c = make(e, true);
      crs.set(key, c);
      pin = c; pinUntil = performance.now() + 4000;
    },
    rekey(from, to) { const c = crs.get(from); if (c) { crs.delete(from); crs.set(to, c); } },
    has: (key) => crs.has(key),
    get count() { return crs.size; },
    destroy() {
      cancelAnimationFrame(raf); ro.disconnect();
      area.removeEventListener('pointermove', onMove); area.removeEventListener('pointerleave', onLeave); area.removeEventListener('pointerdown', onDown);
    },
  };
}
