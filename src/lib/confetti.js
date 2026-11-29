import { reduce } from './anim';

// A burst of paper confetti in the site's palette, drawn on a throwaway canvas.
export function confetti() {
  if (reduce) return;
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d');
  const d = Math.min(window.devicePixelRatio || 1, 2);
  cv.className = 'confetti';
  cv.width = innerWidth * d;
  cv.height = innerHeight * d;
  document.body.appendChild(cv);
  const C = ['#E24B3B', '#F2C14E', '#93AE6A', '#9CC3DD', '#F4A6A0', '#5C8F3E'];
  const P = Array.from({ length: 140 }, () => ({
    x: Math.random() * innerWidth,
    y: -20 - Math.random() * innerHeight * 0.5,
    vx: (Math.random() - 0.5) * 60,
    vy: 60 + Math.random() * 120,
    r: Math.random() * 6,
    vr: (Math.random() - 0.5) * 10,
    w: 6 + Math.random() * 6,
    h: 4 + Math.random() * 4,
    c: C[Math.floor(Math.random() * C.length)],
    s: Math.random() * 6,
  }));
  let last = performance.now();
  const t0 = last;
  (function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of P) {
      p.vy += 160 * dt;
      p.x += (p.vx + Math.sin(now / 300 + p.s) * 30) * dt;
      p.y += p.vy * dt;
      p.r += p.vr * dt;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.r);
      g.fillStyle = p.c;
      g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(now / 200 + p.s)));
      g.restore();
    }
    if (now - t0 < 4200) requestAnimationFrame(frame);
    else cv.remove();
  })(last);
}
