import { useEffect, useRef } from 'react';

// Jessie's sun arc weather card, live: the sun sits where it really is over Toronto right now,
// and the sky colour follows it. Drag along the arc to scrub through the day; let go to snap back to now.
// Ported from her standalone sun-widget-wide.html. Plain DOM inside one effect, like the claw.
// The card is drawn at 364 x 170 and scaled to fit whatever box it's put in.
// preview: no dragging, the sun just sweeps through the day on a loop (the map's hover bubble).

let uid = 0;
const W = 324, H = 52, PAD_T = 8, PAD_B = 6;
const LAT = 43.6532, LON = -79.3832;
const rad = (d) => d * Math.PI / 180, deg = (r) => r * 180 / Math.PI;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const mix = (c1, c2, t) => c1.map((v, i) => Math.round(lerp(v, c2[i], t)));
const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// sky colours keyed on how high the sun is: [elevation, top, bottom]
const SKY = [
  [-18, [14, 20, 44], [30, 36, 70]],
  [-8, [34, 40, 86], [86, 74, 120]],
  [-2, [70, 76, 132], [214, 132, 120]],
  [3, [104, 128, 186], [244, 178, 132]],
  [12, [92, 150, 214], [176, 206, 232]],
  [35, [58, 132, 214], [150, 196, 238]],
];

// Toronto's UTC offset right now (follows daylight saving)
function torontoOffset() {
  try {
    const v = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', timeZoneName: 'shortOffset' })
      .formatToParts(new Date()).find((p) => p.type === 'timeZoneName').value;
    const m = v.match(/GMT([+-]\d+)(?::(\d+))?/);
    return m ? +m[1] + Math.sign(+m[1]) * (+(m[2] || 0)) / 60 : -5;
  } catch { return -5; }
}

// NOAA solar elevation in degrees, for day-of-year and local hour
function elevation(doy, h, tz) {
  const g = 2 * Math.PI / 365 * (doy - 1 + (h - 12) / 24);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
    - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g)
    - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
    - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = rad((h * 60 + eqt + 4 * LON - 60 * tz) / 4 - 180);
  const cz = Math.sin(rad(LAT)) * Math.sin(dec) + Math.cos(rad(LAT)) * Math.cos(dec) * Math.cos(ha);
  return 90 - deg(Math.acos(Math.max(-1, Math.min(1, cz))));
}

function skyAt(e) {
  if (e <= SKY[0][0]) return [SKY[0][1], SKY[0][2]];
  for (let i = 1; i < SKY.length; i++) if (e <= SKY[i][0]) {
    const [e0, t0, b0] = SKY[i - 1], [e1, t1, b1] = SKY[i], t = (e - e0) / (e1 - e0);
    return [mix(t0, t1, t), mix(b0, b1, t)];
  }
  return [SKY.at(-1)[1], SKY.at(-1)[2]];
}

const fmt = (h) => {
  h = (h + 24) % 24;
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
};

export default function SunArcWidget({ preview = false }) {
  const box = useRef(null);
  const root = useRef(null);
  const id = useRef('sun' + ++uid).current;

  useEffect(() => {
    const el = root.current, q = (c) => el.querySelector('.' + c);
    const svg = q('sun-arc'), chart = q('sun-chart');
    const $ = { sun: q('sun-sun'), rays: q('sun-rays'), halo: q('sun-halo'), core: q('sun-core'), past: q('sun-past'),
      pill: q('sun-pill'), sky: q('sun-sky'), stars: q('sun-stars'), glow: q('sun-glow'), temp: q('sun-temp'),
      cond: q('sun-condtext'), date: q('sun-date'), rise: q('sun-rise'), set: q('sun-set') };
    const tz = torontoOffset();

    // fit the 364 x 170 card into the box it was given
    const fit = () => { const w = box.current.clientWidth; el.style.setProperty('--s', w / 364); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box.current);

    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      l.setAttribute('x1', Math.cos(a) * 7.5); l.setAttribute('y1', Math.sin(a) * 7.5);
      l.setAttribute('x2', Math.cos(a) * 10); l.setAttribute('y2', Math.sin(a) * 10);
      $.rays.appendChild(l);
    }
    const sc = $.stars.getContext('2d');
    for (let i = 0; i < 60; i++) {
      sc.fillStyle = `rgba(255,255,255,${Math.random() * 0.6 + 0.2})`;
      sc.beginPath(); sc.arc(Math.random() * 728, Math.random() * 200, Math.random() * 1.2 + 0.3, 0, 7); sc.fill();
    }

    let doy, minE, maxE, xOf, yOf;
    const now = () => {
      const n = new Date();
      const local = new Date(n.getTime() + (n.getTimezoneOffset() + tz * 60) * 60000);
      const d = Math.floor((local - new Date(local.getFullYear(), 0, 0)) / 864e5);
      return { doy: d, h: local.getHours() + local.getMinutes() / 60 + local.getSeconds() / 3600, date: local };
    };
    const buildDay = (d) => {
      doy = d;
      const samples = [];
      for (let m = 0; m <= 1440; m += 5) samples.push([m / 60, elevation(doy, m / 60, tz)]);
      minE = Math.min(...samples.map((s) => s[1])); maxE = Math.max(...samples.map((s) => s[1]));
      xOf = (h) => h / 24 * W;
      yOf = (e) => PAD_T + (maxE - e) / (maxE - minE) * (H - PAD_T - PAD_B);
      const d0 = 'M' + samples.map(([h, e]) => `${xOf(h).toFixed(2)},${yOf(e).toFixed(2)}`).join('L');
      ['sun-below', 'sun-above', 'sun-trail'].forEach((c) => q(c).setAttribute('d', d0));
      q('sun-fill').setAttribute('d', `${d0}L${W},${yOf(0)}L0,${yOf(0)}Z`);
      const hy = yOf(0);
      q('sun-horizon').setAttribute('y1', hy); q('sun-horizon').setAttribute('y2', hy);
      q('sun-clip-above').setAttribute('height', hy + 40);
      q('sun-clip-below').setAttribute('y', hy);
      const cross = (a, b) => {
        for (let i = 0; i < 40; i++) {
          const m = (a + b) / 2;
          if ((elevation(doy, a, tz) < -0.833) === (elevation(doy, m, tz) < -0.833)) a = m; else b = m;
        }
        return (a + b) / 2;
      };
      let rise = null, set = null;
      for (let i = 1; i < samples.length; i++) {
        const [h0, e0] = samples[i - 1], [h1, e1] = samples[i];
        if (e0 < -0.833 && e1 >= -0.833) rise = cross(h0, h1);
        if (e0 >= -0.833 && e1 < -0.833) set = cross(h0, h1);
      }
      $.rise.textContent = rise != null ? fmt(rise) : '—';
      $.set.textContent = set != null ? fmt(set) : '—';
    };

    // scrub along the arc; let go to drift back to "now"
    let scrubH = null, shownH = null;
    const hourAt = (e) => { const r = svg.getBoundingClientRect(); return clamp01((e.clientX - r.left) / r.width) * 24; };
    const down = (e) => { chart.setPointerCapture(e.pointerId); scrubH = hourAt(e); };
    const move = (e) => { if (e.pointerType === 'mouse' || chart.hasPointerCapture(e.pointerId)) scrubH = hourAt(e); };
    const leave = () => { scrubH = null; };
    const up = (e) => { if (e.pointerType !== 'mouse') scrubH = null; };
    // keyboard: ← → scrub an hour at a time, Escape-free so the popup's own keys still work
    const key = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); e.stopPropagation();
      scrubH = clamp01(((scrubH ?? shownH) + (e.key === 'ArrowRight' ? 1 : -1)) / 24) * 24;
    };
    const blur = () => { scrubH = null; };
    if (!preview) {
      chart.addEventListener('pointerdown', down);
      chart.addEventListener('pointermove', move);
      chart.addEventListener('pointerleave', leave);
      chart.addEventListener('pointerup', up);
      chart.addEventListener('keydown', key);
      chart.addEventListener('blur', blur);
    }

    let raf;
    const frame = () => {
      const n = now();
      if (n.doy !== doy) buildDay(n.doy);
      $.date.textContent = `${DAYS[n.date.getDay()]}, ${MONTHS[n.date.getMonth()]} ${n.date.getDate()}`;
      const target = scrubH ?? n.h;
      if (preview) shownH = (n.h + performance.now() / 7000 * 24) % 24; // one day every 7 seconds, starting from now
      else shownH = shownH == null ? target : lerp(shownH, target, scrubH != null ? 0.35 : 0.08);
      const h = shownH, e = elevation(doy, h, tz), x = xOf(h), y = yOf(e), upness = clamp01((e + 4) / 8);
      $.sun.setAttribute('transform', `translate(${x.toFixed(2)},${y.toFixed(2)})`);
      $.rays.setAttribute('opacity', upness);
      $.rays.style.transform = `rotate(${h * 30}deg)`;
      $.halo.setAttribute('opacity', upness);
      $.core.setAttribute('fill', rgb(mix([150, 160, 190], [255, 210, 90], upness)));
      $.core.setAttribute('r', lerp(3.8, 5, upness));
      $.past.setAttribute('width', x + 10);
      $.pill.textContent = fmt(h);
      $.pill.style.left = Math.max(22, Math.min(W - 22, x)) + 'px';
      $.pill.style.top = (y + 24 - 10) + 'px';
      const [top, bot] = skyAt(e);
      $.sky.style.background = `linear-gradient(180deg, ${rgb(top)} 0%, ${rgb(bot)} 100%)`;
      $.stars.style.opacity = clamp01((-e - 4) / 10);
      // the glow sits on the sun; positions are in the card's own (unscaled) pixels
      $.glow.style.left = (20 + x) + 'px';
      $.glow.style.top = (chart.offsetTop + 24 + y) + 'px';
      $.glow.style.background = `radial-gradient(circle, rgba(255,214,140,${0.35 * upness}) 0%, rgba(255,214,140,0) 60%)`;
      // sample temperature and condition that follow the sun
      $.temp.textContent = Math.round(9 + 7 * clamp01((e + 6) / (maxE + 6)));
      $.cond.textContent = e > 6 ? 'Sunny' : e > -0.833 ? (h < 12 ? 'Sunrise' : 'Sunset') : e > -6 ? 'Twilight' : 'Clear';
      raf = requestAnimationFrame(frame);
    };
    frame();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      chart.removeEventListener('pointerdown', down);
      chart.removeEventListener('pointermove', move);
      chart.removeEventListener('pointerleave', leave);
      chart.removeEventListener('pointerup', up);
      chart.removeEventListener('keydown', key);
      chart.removeEventListener('blur', blur);
    };
  }, [preview]);

  return (
    <div className="sun-box" ref={box}>
      <div className="sun-scale" ref={root}>
        <div className="sun-card">
          <div className="sun-sky" />
          <canvas className="sun-stars" width="728" height="340" />
          <div className="sun-glow" />
          <div className="sun-content">
            <div className="sun-top">
              <div><div className="sun-city">Toronto</div><div className="sun-date">—</div></div>
              <div className="sun-right">
                <div className="sun-t"><span className="sun-temp">13</span>°</div>
                <div className="sun-cond"><b className="sun-condtext">Sunny</b><span>H 16° L 9°</span></div>
              </div>
            </div>
            <div className="sun-chart" {...(preview ? { 'aria-hidden': true } : { tabIndex: 0, role: 'slider', 'aria-label': 'drag to move the sun through the day', 'aria-valuetext': 'time of day' })}>
              <svg className="sun-arc" width="324" height="52" viewBox="0 0 324 52" aria-hidden="true">
                <defs>
                  <linearGradient id={id + 'f'} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#fff" stopOpacity=".28" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
                  </linearGradient>
                  <clipPath id={id + 'a'}><rect className="sun-clip-above" x="-10" y="-40" width="344" height="0" /></clipPath>
                  <clipPath id={id + 'b'}><rect className="sun-clip-below" x="-10" y="0" width="344" height="200" /></clipPath>
                  <clipPath id={id + 'p'}><rect className="sun-past" x="-10" y="-40" width="0" height="200" /></clipPath>
                  <radialGradient id={id + 'g'}>
                    <stop offset="0" stopColor="#ffd76a" stopOpacity=".85" />
                    <stop offset=".45" stopColor="#ffb43a" stopOpacity=".25" />
                    <stop offset="1" stopColor="#ffb43a" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <path className="sun-fill" fill={`url(#${id}f)`} clipPath={`url(#${id}a)`} />
                <line className="sun-horizon" x1="0" x2="324" stroke="#fff" strokeOpacity=".35" strokeWidth="1" strokeDasharray="2 4" />
                <path className="sun-below" fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="1.8" clipPath={`url(#${id}b)`} />
                <path className="sun-above" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="1.8" clipPath={`url(#${id}a)`} />
                <g clipPath={`url(#${id}p)`}><path className="sun-trail" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" clipPath={`url(#${id}a)`} /></g>
                <g className="sun-sun">
                  <circle r="18" fill={`url(#${id}g)`} className="sun-halo" />
                  <g className="sun-rays" stroke="#ffd25a" strokeWidth="1.5" strokeLinecap="round" />
                  <circle r="5" fill="#ffd25a" stroke="#fff" strokeWidth="1.3" className="sun-core" />
                </g>
              </svg>
              <div className="sun-pill">--:--</div>
              <div className="sun-axis"><span>00</span><span className="rs">↑ <span className="sun-rise">--:--</span></span><span>12</span><span className="rs">↓ <span className="sun-set">--:--</span></span><span>24</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
