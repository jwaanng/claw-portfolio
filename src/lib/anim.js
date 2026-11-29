// Small animation helpers shared by the claw, the wipe and the pages.
export const reduce =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const T = (ms) => (reduce ? 1 : ms);
export const sleep = (ms) => new Promise((r) => setTimeout(r, T(ms)));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const tween = (ms, fn, ez = ease) =>
  new Promise((res) => {
    const d = T(ms);
    const s = performance.now();
    (function step(n) {
      const k = clamp((n - s) / d, 0, 1);
      fn(ez(k));
      k < 1 ? requestAnimationFrame(step) : res();
    })(s);
  });
