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

/* --- food (only on this visitor's screen): drag it onto a creature to feed it --- */
const FOOD = ['tomato', 'onigiri', 'dango'];
const foodImg = {};
FOOD.forEach((f) => { const im = new Image(); im.src = '/assets/food/' + f + '.png'; foodImg[f] = im; });

const popEase = (k) => (k <= 0 ? 0 : 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2));

/** el: { canvas, bubble (div with .m and .n spans), form } */
export function createMeadow(el) {
  const cv = el.canvas, ctx = cv.getContext('2d'), bub = el.bubble;
  let W = 0, H = 0, dpr = 1, FLOOR = 0, raf = 0, last = 0, hover = null, pin = null, pinUntil = 0, fx = [];
  const crs = new Map();
  let foods = [], held = null, press = null;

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
    c.jx = 0; c.lift = 0;
    if (c.land > 0) c.land = Math.max(0, c.land - dt);
    if (c === held?.c) { c.state = 'idle'; c.amp += (0 - c.amp) * Math.min(1, dt * 6); return; }
    // food powers
    if (c.buff) {
      const b = c.buff;
      b.t -= dt;
      if (b.kind === 'dance') {
        c.react = null; c.state = 'idle';
        c.lift = Math.abs(Math.sin(b.t * 11)) * 12;
        if ((b.flip -= dt) <= 0) { b.flip = 0.22; c.dir *= -1; }
        if ((b.emit -= dt) <= 0) { b.emit = 0.12; sparkle(c); }
      } else if (b.kind === 'zoom') {
        c.react = null; c.state = 'walk'; c.t = 1;
        if ((b.emit -= dt) <= 0) { b.emit = 0.07; puff(c); }
      }
      if (b.t <= 0) c.buff = null;
      if (b.kind === 'dance') { if (c.pop < 1) c.pop = Math.min(1, c.pop + dt * 1.8); return; }
    }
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
    const speed = c.sp * (c.buff?.kind === 'zoom' ? 3.6 : 1);
    if (c.state === 'walk') { c.x += c.dir * speed * dt; c.y += (c.ty - c.y) * dt * 0.25; c.ph += speed * dt * 0.11; }
    const m = 26;
    if (c.x < m) { c.x = m; c.dir = 1; }
    if (c.x > W - m) { c.x = W - m; c.dir = -1; }
    if (c.pop < 1) c.pop = Math.min(1, c.pop + dt * 1.8);
  }

  function draw(c, big) {
    const { k, c: col } = c.e, sp = sprite(k, col, dpr);
    if (!sp) return;
    const sw = sp.width / dpr, sh = sp.height / dpr, foot = META[k][2] * SC,
      top = Math.min(H * 0.22, FLOOR * 0.4) + foot * big, range = Math.max(0, (FLOOR || H - 14) - top);
    // tomato: twice the size for a few seconds (eases in and out)
    let grow = 1;
    if (c.buff?.kind === 'big') { const b = c.buff, e = Math.min(1, (b.max - b.t) / 0.4, b.t / 0.4); grow = 1 + Math.max(0, e); }
    const squash = c.land > 0 ? 1 - Math.sin((c.land / 0.35) * Math.PI) * 0.18 : 1;
    let fy = top + c.y * range, s = (0.82 + 0.26 * c.y) * big * popEase(c.pop) * grow;
    c.geo = { top, range, foot: foot * s };
    const isHeld = c === held?.c;
    if (isHeld) fy = held.y + foot * s * 0.55; // dangling from the cursor
    c.box = { l: c.x - (sw * s) / 2, r: c.x + (sw * s) / 2, t: fy - foot * s - c.lift, b: fy + 4, fy };
    ctx.save();
    ctx.translate((c.x + c.jx) * dpr, (fy - c.lift) * dpr);
    if (!isHeld) {
      ctx.fillStyle = 'rgba(74,44,31,.13)';
      ctx.beginPath(); ctx.ellipse(0, (2 + c.lift) * dpr, sw * s * 0.3 * dpr, 4 * s * dpr, 0, 0, Math.PI * 2); ctx.fill();
    } else ctx.rotate(Math.sin(performance.now() / 90) * 0.12); // wiggle while held
    ctx.scale(c.dir * s * dpr / squash, s * dpr * squash);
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
      if (!a.box || a.react || a.buff || a === held?.c || a.cool > 0 || a.state !== 'walk' || a === hover || a === pin || a.pop < 1) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.box || b.react || b.buff || b === held?.c || b.cool > 0 || b === hover || b === pin || b.pop < 1) continue;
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
  function sparkle(c) {
    if (!c.box) return;
    fx.push({ k: 'star', x: c.x + (Math.random() - 0.5) * (c.box.r - c.box.l), y: c.box.t + Math.random() * (c.box.fy - c.box.t) * 0.6,
      vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 20, life: 0.8, max: 0.8, sz: 4 + Math.random() * 4, c: Math.random() < 0.5 ? '#F2C14E' : '#FFF8EC' });
  }
  function puff(c) {
    if (!c.box) return;
    fx.push({ k: 'puff', x: c.x - c.dir * (c.box.r - c.box.l) * 0.35, y: c.box.fy - 6 - Math.random() * 10, vx: -c.dir * 8, vy: -6,
      life: 0.7, max: 0.7, sz: 5 + Math.random() * 4, c: ['#A8E39A', '#EEE5CC', '#EFA9BC'][Math.floor(Math.random() * 3)] });
  }
  function star(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rr = i % 2 ? r * 0.38 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath();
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
      } else if (f.k === 'star') {
        star(f.x, f.y, f.sz); ctx.fillStyle = f.c; ctx.fill(); ctx.strokeStyle = '#4A2C1F'; ctx.lineWidth = 1.2; ctx.stroke();
      } else if (f.k === 'puff') {
        ctx.beginPath(); ctx.arc(f.x, f.y, f.sz * (1.4 - k * 0.4), 0, Math.PI * 2); ctx.fillStyle = f.c; ctx.fill();
        ctx.strokeStyle = 'rgba(74,44,31,.5)'; ctx.lineWidth = 1.2; ctx.stroke();
      } else if (f.k === 'nom') {
        ctx.font = '800 ' + f.sz + 'px "Be Vietnam Pro",sans-serif'; ctx.textAlign = 'center';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(251,244,230,.9)'; ctx.strokeText('nom!', f.x, f.y);
        ctx.fillStyle = '#C8473A'; ctx.fillText('nom!', f.x, f.y);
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

  /* --- food on the ground, and what each one does --- */
  const POWERS = {
    tomato: { kind: 'big', t: 5 },     // twice the size for 5 seconds
    onigiri: { kind: 'dance', t: 3 },  // a little hop dance with sparkles
    dango: { kind: 'zoom', t: 6 },     // zoomies: races around leaving green, white and pink puffs
  };
  const nextSpawn = { tomato: 4, onigiri: 14, dango: 24 }; // first ones show up soon, then one of each per minute
  function spawnFood(type) {
    if (!W || foods.filter((f) => f.type === type).length >= 2) return;
    const big = Math.max(0.8, Math.min(1.35, W / 900)), top = Math.min(H * 0.22, FLOOR * 0.4) + 40;
    foods.push({ type, x: 50 + Math.random() * (W - 100), y: top + Math.random() * Math.max(10, FLOOR - top - 20), age: 0, drop: 0, big });
  }
  function feed(c, type) {
    const p = POWERS[type];
    c.buff = { ...p, max: p.t, emit: 0, flip: 0 };
    c.react = null; c.partner = null;
    if (c.box) fx.push({ k: 'nom', x: c.x, y: c.box.t - 6, vx: 0, vy: -22, life: 0.9, max: 0.9, sz: 13 });
  }
  function drawFood(f, dt) {
    const im = foodImg[f.type];
    if (!im.complete || !im.naturalWidth) return;
    f.age += dt; f.drop = Math.min(1, f.drop + dt * 2.5);
    const size = 46 * f.big, w = size * (im.naturalWidth / Math.max(im.naturalWidth, im.naturalHeight)), h = size * (im.naturalHeight / Math.max(im.naturalWidth, im.naturalHeight));
    const isHeld = held?.food === f, fall = isHeld ? 0 : (1 - popEase(f.drop)) * -40, wob = isHeld ? Math.sin(performance.now() / 110) * 0.15 : Math.sin(f.age * 2) * 0.05;
    const fade = isHeld ? 1 : Math.min(1, (180 - f.age) / 3);
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.translate(f.x * dpr, (f.y + fall) * dpr);
    if (!isHeld) { ctx.fillStyle = 'rgba(74,44,31,.12)'; ctx.beginPath(); ctx.ellipse(0, h * 0.45 * dpr - fall * dpr, w * 0.35 * dpr, 4 * dpr, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.rotate(wob);
    ctx.drawImage(im, (-w / 2) * dpr, (-h / 2) * dpr, w * dpr, h * dpr);
    ctx.restore();
    f.r = Math.max(w, h) / 2;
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
    for (const t of FOOD) if ((nextSpawn[t] -= dt) <= 0) { nextSpawn[t] = 60; spawnFood(t); }
    foods = foods.filter((f) => held?.food === f || f.age < 180);
    foods.forEach((f) => { if (held?.food !== f) drawFood(f, dt); });
    list.sort((a, b) => a.y - b.y).forEach((c) => { if (c !== held?.c) { step(c, dt); draw(c, big); } });
    if (held?.c) { step(held.c, dt); draw(held.c, big); } // the one you're holding is drawn on top
    drawFx(dt);
    if (held?.food) drawFood(held.food, dt);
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
  const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const hitFood = (x, y) => { for (let i = foods.length - 1; i >= 0; i--) { const f = foods[i]; if (Math.hypot(x - f.x, y - f.y) < (f.r || 24) + 6) return f; } return null; };
  // drop food on (or near) a creature to feed it
  function eaterAt(x, y) {
    let best = null, bd = 60;
    crs.forEach((c) => {
      const b = c.box; if (!b) return;
      // right on top of it counts as closest; when several overlap, the one in front wins
      const d = x >= b.l && x <= b.r && y >= b.t && y <= b.b ? -c.y : Math.hypot(x - (b.l + b.r) / 2, y - (b.t + b.b) / 2);
      if (d < bd) { bd = d; best = c; }
    });
    return best;
  }
  const onMove = (e) => {
    const [x, y] = at(e);
    if (press && !held && Math.hypot(x - press.x, y - press.y) > 6) {
      // started dragging a creature
      held = { c: press.c, x, y }; hover = null; pin = null;
      const c = press.c; if (c.partner) { c.partner.react = null; c.partner.partner = null; } c.react = null; c.partner = null;
      area.style.cursor = 'grabbing';
    }
    if (held) {
      held.x = x; held.y = y;
      if (held.c) held.c.x = x;
      if (held.food) { held.food.x = x; held.food.y = y; }
      return;
    }
    if (e.pointerType === 'mouse') {
      const f = hitFood(x, y);
      hover = f ? null : hit(e);
      area.style.cursor = f || hover ? 'grab' : '';
    }
  };
  const onLeave = () => { if (!held) hover = null; };
  const onDown = (e) => {
    if (e.button > 0) return;
    const [x, y] = at(e);
    const f = hitFood(x, y);
    if (f) { held = { food: f, x, y }; hover = null; area.setPointerCapture(e.pointerId); area.style.cursor = 'grabbing'; e.preventDefault(); return; }
    const c = hit(e);
    if (c) { press = { c, x, y, touch: e.pointerType !== 'mouse' }; area.setPointerCapture(e.pointerId); e.preventDefault(); }
    else if (e.pointerType !== 'mouse') { pin = null; pinUntil = 0; }
  };
  const onUp = (e) => {
    const [x, y] = at(e);
    if (held?.food) {
      const f = held.food, c = eaterAt(x, y);
      if (c) { foods = foods.filter((g) => g !== f); feed(c, f.type); }
      else { f.y = Math.max(20, Math.min(FLOOR - 10, y)); f.drop = 1; }
    } else if (held?.c) {
      // put it down where you let go: lower on the screen = closer to you
      const c = held.c, g = c.geo;
      if (g && g.range > 0) c.y = Math.max(0, Math.min(1, (y + g.foot * 0.55 - g.top) / g.range));
      c.ty = c.y; c.x = Math.max(26, Math.min(W - 26, x)); c.land = 0.35; c.state = 'idle'; c.t = 1 + Math.random(); c.cool = 3;
    } else if (press?.touch) { pin = press.c === pin ? null : press.c; pinUntil = 0; } // tap on a phone: show the note
    held = null; press = null;
    area.style.cursor = '';
  };
  area.addEventListener('pointermove', onMove);
  area.addEventListener('pointerleave', onLeave);
  area.addEventListener('pointerdown', onDown);
  area.addEventListener('pointerup', onUp);
  area.addEventListener('pointercancel', onUp);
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
    // read-only snapshot for local testing
    peek: () => ({ foods: foods.map((f) => ({ type: f.type, x: f.x, y: f.y })), creatures: [...crs.values()].map((c) => ({ n: c.e.n, x: c.x, box: c.box, buff: c.buff?.kind || null, y: c.y })) }),
    get count() { return crs.size; },
    destroy() {
      cancelAnimationFrame(raf); ro.disconnect();
      area.removeEventListener('pointermove', onMove); area.removeEventListener('pointerleave', onLeave); area.removeEventListener('pointerdown', onDown);
      area.removeEventListener('pointerup', onUp); area.removeEventListener('pointercancel', onUp);
    },
  };
}
