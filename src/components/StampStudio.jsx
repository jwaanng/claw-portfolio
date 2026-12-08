import { useEffect, useRef } from 'react';

// Jessie's post studio: drop a photo onto a blank postcard, aim a perforated stamp outline, click to
// cut it out, then copy the stamp as a transparent PNG. Ported from her standalone stamp-studio.html:
// plain DOM inside one effect (like SunArcWidget), always in light mode to match the site.
// preview: a tiny looping animation of a stamp being cut from a photo, for the design page's sentence.

let uid = 0;
const PREVIEW_PHOTO = '/assets/cities/toronto.jpg';
const A = 0.8; // stamp width : height

// perforated stamp outline: straight edges with half-circle bites, quarter bites at the corners
export function stampD(w, h) {
  const r = Math.min(w, h) * 0.03, p = r * 2.7;
  const nx = Math.max(2, Math.round(w / p)), ny = Math.max(2, Math.round(h / p));
  const H = [];
  for (let i = 1; i < nx; i++) H.push([i * w / nx, 0, 1, 0, 1, 0]);
  H.push([w, 0, 1, 0, 0, 1]);
  for (let j = 1; j < ny; j++) H.push([w, j * h / ny, 0, 1, 0, 1]);
  H.push([w, h, 0, 1, -1, 0]);
  for (let i = nx - 1; i > 0; i--) H.push([i * w / nx, h, -1, 0, -1, 0]);
  H.push([0, h, -1, 0, 0, -1]);
  for (let j = ny - 1; j > 0; j--) H.push([0, j * h / ny, 0, -1, 0, -1]);
  H.push([0, 0, 0, -1, 1, 0]);
  const f = (n) => +n.toFixed(2), R = f(r);
  let d = `M${R} 0`;
  for (const [x, y, ax, ay, bx, by] of H) d += `L${f(x - ax * r)} ${f(y - ay * r)}A${R} ${R} 0 0 0 ${f(x + bx * r)} ${f(y + by * r)}`;
  return d + 'Z';
}

// the little preview in the sentence, on a loop: the photo dims, a dashed stamp outline slides into
// place, the stamp is cut and lifts off, leaving a stamp-shaped hole, then it all starts again.
// The timing lives in CSS (the ssc- keyframes in styles.css). Photo is 120 x 80, stamp 32 x 40 at (70, 20).
const SX = 70, SY = 20, SW = 32, SH = 40;
function StampChip() {
  const id = useRef('stc' + ++uid).current;
  const d = stampD(SW, SH);
  return (
    <svg className="ss-chip" viewBox="0 0 120 80" aria-hidden="true">
      <defs>
        <clipPath id={id + 'c'}><rect width="120" height="80" rx="4" /></clipPath>
        <clipPath id={id + 's'}><path d={d} /></clipPath>
        <filter id={id + 'f'} x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0.6" dy="2" stdDeviation="1.4" floodColor="#1c1410" floodOpacity=".55" /></filter>
        <mask id={id + 'm'}>
          <rect width="120" height="80" fill="#fff" />
          <g className="ssc-aim"><path d={d} transform={`translate(${SX} ${SY})`} fill="#000" /></g>
        </mask>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        <image href={PREVIEW_PHOTO} width="120" height="80" preserveAspectRatio="xMidYMid slice" />
        <rect className="ssc-dim" width="120" height="80" fill="rgba(14,18,26,.42)" mask={`url(#${id}m)`} />
        <path className="ssc-hole" d={d} transform={`translate(${SX} ${SY})`} fill="#ebeae6" stroke="rgba(0,0,0,.16)" strokeWidth=".5" />
      </g>
      <g className="ssc-ants">
        <path d={d} transform={`translate(${SX} ${SY})`} fill="none" stroke="rgba(0,0,0,.35)" strokeWidth="1.6" />
        <path className="ssc-march" d={d} transform={`translate(${SX} ${SY})`} fill="none" stroke="#fff" strokeWidth=".9" strokeDasharray="2.5 2" />
      </g>
      <g className="ssc-lift" filter={`url(#${id}f)`}>
        <g clipPath={`url(#${id}s)`} transform={`translate(${SX} ${SY})`}>
          <image href={PREVIEW_PHOTO} x={-SX} y={-SY} width="120" height="80" preserveAspectRatio="xMidYMid slice" />
        </g>
      </g>
    </svg>
  );
}

export default function StampStudio({ preview = false }) {
  const root = useRef(null);
  const id = useRef('ss' + ++uid).current;

  useEffect(() => {
    if (preview) return;
    const el = root.current, q = (c) => el.querySelector('.ss-' + c);
    const stage = el, blank = q('blank'), photo = q('photo'), result = q('result'), card = q('card'), file = q('file'),
      wrap = q('wrap'), pc = q('pc'), ov = q('ov'), msg = q('msg'), cap = q('cap'), sImg = q('simg'), sBtn = q('sbtn');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const touchy = matchMedia('(hover: none)').matches;
    const CAP = touchy ? 'tap to copy your stamp to clipboard' : 'click to copy your stamp to clipboard';
    let img = null, imgUrl = null, dw = 0, dh = 0, blob = null, bUrl = null, busy = false, shown = false, down = null, gone = false;
    const st = { cx: 0, cy: 0, L: 0, turn: false }, crop = { x: 0, y: 0, w: 1, h: 1 };

    q('sbpath').setAttribute('d', stampD(80, 100));
    q('hint').textContent = touchy ? 'tap to place the stamp, drag to move it, tap inside the outline to cut' : 'move over the photo to place the stamp, click to cut';
    cap.textContent = CAP;

    const show = (v) => { for (const x of [blank, photo, result]) x.classList.toggle('on', x === v); };
    const note = (t) => { msg.textContent = t; };

    function load(f) {
      if (!f || !/^image\//.test(f.type)) { note("that file isn't an image. try a jpg, png or webp"); return; }
      const u = URL.createObjectURL(f), im = new Image();
      im.onload = () => { if (gone) return; if (imgUrl) URL.revokeObjectURL(imgUrl); imgUrl = u; img = im; note(''); busy = false; show(photo); layout(true); };
      im.onerror = () => { URL.revokeObjectURL(u); show(blank); note("couldn't read that image. try a jpg or png"); };
      im.src = u;
    }

    const dims = () => (st.turn ? [st.L, st.L * A] : [st.L * A, st.L]);
    const maxL = () => Math.min(st.turn ? dw : dw / A, st.turn ? dh / A : dh);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    function clampSt() {
      const m = maxL(); st.L = clamp(st.L, Math.min(48, m), m);
      const [w, h] = dims(); st.cx = clamp(st.cx, w / 2, dw - w / 2); st.cy = clamp(st.cy, h / 2, dh - h / 2);
    }
    function draw() {
      const r = devicePixelRatio || 1, g = pc.getContext('2d');
      g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, dw, dh); g.imageSmoothingQuality = 'high';
      g.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, dw, dh);
    }
    // the photo fills the postcard (3:2), cropped from the centre like object-fit: cover
    function layout(reset) {
      const ow = dw, nw = img.naturalWidth, nh = img.naturalHeight;
      dw = Math.round(Math.min(720, stage.clientWidth)); dh = Math.round(dw * 2 / 3);
      const s = Math.max(dw / nw, dh / nh); crop.w = dw / s; crop.h = dh / s; crop.x = (nw - crop.w) / 2; crop.y = (nh - crop.h) / 2;
      wrap.style.width = dw + 'px'; wrap.style.height = dh + 'px';
      const r = devicePixelRatio || 1; pc.width = Math.round(dw * r); pc.height = Math.round(dh * r); draw();
      ov.setAttribute('viewBox', `0 0 ${dw} ${dh}`);
      if (reset || !ow) { st.turn = false; st.L = maxL() * 0.55; st.cx = dw / 2; st.cy = dh / 2; } else { const f = dw / ow; st.cx *= f; st.cy *= f; st.L *= f; }
      clampSt(); paint();
    }
    function paint() {
      const [w, h] = dims(), d = stampD(w, h), t = `translate(${(st.cx - w / 2).toFixed(1)} ${(st.cy - h / 2).toFixed(1)})`;
      q('mg').setAttribute('transform', t); q('eg').setAttribute('transform', t);
      q('mh').setAttribute('d', d); q('e1').setAttribute('d', d); q('e2').setAttribute('d', d);
    }
    const live = (on) => { shown = on; ov.classList.toggle('live', on); };
    const pt = (e) => { const b = wrap.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const moveTo = (x, y) => { st.cx = x; st.cy = y; clampSt(); paint(); };
    const inside = (x, y) => { const [w, h] = dims(); return Math.abs(x - st.cx) < w / 2 && Math.abs(y - st.cy) < h / 2; };

    async function cut() {
      if (busy || !img) return; busy = true; live(false);
      const [w, h] = dims(), x0 = st.cx - w / 2, y0 = st.cy - h / 2, k = crop.w / dw;
      const sw = w * k, sh = h * k, sc = Math.min(1, 2400 / Math.max(sw, sh)), W = Math.round(sw * sc), H = Math.round(sh * sc);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
      x.drawImage(img, crop.x + x0 * k, crop.y + y0 * k, sw, sh, 0, 0, W, H);
      x.globalCompositeOperation = 'destination-in'; x.fill(new Path2D(stampD(W, H)));
      blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      if (gone) return;
      if (!blob) { busy = false; note("couldn't make the stamp. try a smaller photo"); return; }
      if (bUrl) URL.revokeObjectURL(bUrl); bUrl = URL.createObjectURL(blob);
      sImg.src = bUrl; await sImg.decode().catch(() => {});
      const f = Math.min(Math.min(300, stage.clientWidth - 72) / w, Math.min(340, innerHeight * 0.5) / h);
      sImg.style.width = (w * f).toFixed(1) + 'px'; sImg.style.height = (h * f).toFixed(1) + 'px';
      const s0 = wrap.getBoundingClientRect(), scx = s0.left + st.cx, scy = s0.top + st.cy;
      // punch the hole in the photo so the card shows through
      const r = devicePixelRatio || 1, g = pc.getContext('2d'), p = new Path2D(stampD(w, h));
      g.save(); g.setTransform(r, 0, 0, r, r * x0, r * y0); g.globalCompositeOperation = 'destination-out'; g.fill(p);
      g.globalCompositeOperation = 'source-over'; g.strokeStyle = 'rgba(0,0,0,.16)'; g.lineWidth = 1; g.stroke(p); g.restore();
      cap.textContent = CAP; cap.dataset.k = '';
      result.classList.add('on', 'arriving');
      const fb = sImg.getBoundingClientRect(), dx = scx - (fb.left + fb.width / 2), dy = scy - (fb.top + fb.height / 2), z = 1 / f;
      const T = (a, b, s, o) => `translate(${a}px,${b}px) scale(${s}) rotate(${o}deg)`;
      const dur = reduce.matches ? 1 : 1500;
      const fly = sImg.animate([
        { transform: T(dx, dy, z, 0), offset: 0 },
        { transform: T(dx, dy - 14, z * 1.06, -4), offset: 0.22 },
        { transform: T(dx, dy - 14, z * 1.06, -4), offset: 0.42 },
        { transform: T(0, 0, 1, -2), offset: 1 }], { duration: dur, easing: 'cubic-bezier(.3,.7,.2,1)' });
      const fade = photo.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(16px) scale(.985)' }],
        { duration: dur * 0.35, delay: dur * 0.4, easing: 'ease-in', fill: 'forwards' });
      await fly.finished.catch(() => {});
      if (gone) return;
      photo.classList.remove('on'); fade.cancel(); result.classList.remove('arriving'); busy = false;
      sBtn.focus({ preventScroll: true });
    }

    let sayT;
    const say = (t, k) => { cap.textContent = t; cap.dataset.k = k; clearTimeout(sayT); if (k === 'ok') sayT = setTimeout(() => { cap.textContent = CAP; cap.dataset.k = ''; }, 2200); };
    const copy = () => {
      if (!blob || busy) return;
      let pr;
      try { pr = navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); } catch (e) { pr = Promise.reject(e); }
      if (!reduce.matches) sImg.animate([{ transform: 'rotate(-2deg) scale(1)' }, { transform: 'rotate(-2deg) scale(.94)' }, { transform: 'rotate(-2deg) scale(1)' }], { duration: 280, easing: 'ease-out' });
      pr.then(() => say('copied. paste it anywhere', 'ok'), () => say(touchy ? 'copying is blocked here. press and hold the stamp to save it instead' : 'copying is blocked here. right-click the stamp and choose Copy Image instead', 'err'));
    };

    // every listener goes through `on`, so unmounting removes them all (some are on the window)
    const offs = [];
    const on = (t, ev, fn) => { t.addEventListener(ev, fn); offs.push(() => t.removeEventListener(ev, fn)); };

    on(sBtn, 'click', copy);
    // upload: click, keyboard, drop, paste
    on(card, 'click', () => file.click());
    on(card, 'keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } });
    on(file, 'change', () => { load(file.files[0]); file.value = ''; });
    on(window, 'dragover', (e) => { e.preventDefault(); if (blank.classList.contains('on')) card.classList.add('over'); });
    on(window, 'dragleave', (e) => { if (!e.relatedTarget) card.classList.remove('over'); });
    on(window, 'drop', (e) => { e.preventDefault(); card.classList.remove('over'); if (!busy && e.dataTransfer.files[0]) load(e.dataTransfer.files[0]); });
    on(window, 'paste', (e) => { const it = [...(e.clipboardData?.items || [])].find((i) => i.type.startsWith('image/')); if (it && !busy) { e.preventDefault(); load(it.getAsFile()); } });

    // placing the stamp
    on(wrap, 'pointerenter', (e) => { if (e.pointerType === 'mouse' && !busy) { moveTo(...pt(e)); live(true); } });
    on(wrap, 'pointerleave', (e) => { if (e.pointerType === 'mouse' && !busy && document.activeElement !== wrap) live(false); });
    on(wrap, 'pointermove', (e) => {
      if (busy) return; const [x, y] = pt(e);
      if (e.pointerType === 'mouse') { moveTo(x, y); live(true); }
      else if (down) { if (Math.hypot(x - down.x, y - down.y) > 8) down.tap = false; moveTo(x - down.ox, y - down.oy); }
    });
    on(wrap, 'pointerdown', (e) => {
      if (busy) return; const [x, y] = pt(e);
      if (e.pointerType === 'mouse') { if (e.button === 0) { moveTo(x, y); cut(); } return; }
      wrap.setPointerCapture(e.pointerId);
      const was = shown && inside(x, y);
      if (!was) { moveTo(x, y); live(true); }
      down = { x, y, tap: was, ox: x - st.cx, oy: y - st.cy };
    });
    on(wrap, 'pointerup', (e) => { if (e.pointerType === 'mouse' || !down) return; const t = down.tap; down = null; if (t) cut(); });
    on(wrap, 'pointercancel', () => { down = null; });
    on(wrap, 'focus', () => { if (!busy) live(true); });
    on(wrap, 'blur', () => live(false));
    on(wrap, 'keydown', (e) => {
      if (busy) return; const s = e.shiftKey ? 40 : 10, m = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
      if (m) { e.preventDefault(); moveTo(st.cx + m[0], st.cy + m[1]); live(true); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cut(); }
    });
    on(q('newp'), 'click', () => { show(blank); note(''); card.focus({ preventScroll: true }); });
    on(q('again'), 'click', () => { show(photo); layout(false); wrap.focus({ preventScroll: true }); });
    let rq = 0;
    on(window, 'resize', () => { cancelAnimationFrame(rq); rq = requestAnimationFrame(() => { if (img && photo.classList.contains('on') && !busy) layout(false); }); });

    return () => {
      gone = true;
      offs.forEach((f) => f());
      cancelAnimationFrame(rq); clearTimeout(sayT);
      if (imgUrl) URL.revokeObjectURL(imgUrl);
      if (bUrl) URL.revokeObjectURL(bUrl);
    };
  }, [preview]);

  if (preview) return <StampChip />;

  return (
    <div className="ss" ref={root}>
      <section className="ss-view ss-blank on" aria-label="Upload">
        <div className="ss-pcw">
          <div className="ss-postcard ss-card" role="button" tabIndex={0} aria-label="Upload a photo. You can also drop or paste one.">
            <span className="ss-mark" aria-hidden="true">POST CARD</span>
            <div className="ss-left">
              <div className="ss-up"><svg viewBox="0 0 24 24" fill="none" stroke="#9a9da5" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" /></svg></div>
              <p>drop a photo, paste one,<br />or click to upload</p>
            </div>
            <div className="ss-rule" />
            <div className="ss-right" aria-hidden="true">
              <div className="ss-top">
                <div className="ss-sb"><svg viewBox="0 0 80 100"><path className="ss-sbpath" fill="none" stroke="#cfd1d6" strokeWidth="1.2" vectorEffect="non-scaling-stroke" /></svg></div>
              </div>
              <div className="ss-lines"><i /><i /><i /><i /></div>
            </div>
          </div>
        </div>
        <p className="ss-msg" role="status" />
      </section>

      <section className="ss-view ss-photo" aria-label="Choose where to cut">
        <div className="ss-frame">
          <div className="ss-wrap" tabIndex={0} aria-label="Photo. Arrow keys move the stamp, Enter cuts.">
            <canvas className="ss-pc" />
            <svg className="ss-ov" aria-hidden="true">
              <defs><mask id={id + 'm'}><rect width="100%" height="100%" fill="#fff" /><g className="ss-mg"><path className="ss-mh" fill="#000" /></g></mask></defs>
              <rect width="100%" height="100%" fill="rgba(14,18,26,.42)" mask={`url(#${id}m)`} />
              <g className="ss-eg"><path className="ss-e1" /><path className="ss-e2" /></g>
            </svg>
          </div>
        </div>
        <p className="ss-hint" />
      </section>

      <section className="ss-view ss-result" aria-label="Your stamp">
        <button className="ss-sbtn" type="button" aria-describedby={id + 'cap'}><img className="ss-simg" alt="Your stamp, cut from the photo" /></button>
        <p className="ss-cap" id={id + 'cap'} role="status">click to copy your stamp to clipboard</p>
        <div className="ss-links">
          <button className="ss-ghost ss-again" type="button">cut another</button>
          <button className="ss-ghost ss-newp" type="button">new photo</button>
        </div>
      </section>
      <input type="file" className="ss-file" accept="image/*" hidden />
    </div>
  );
}
