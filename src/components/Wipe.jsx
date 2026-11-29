import { forwardRef, useImperativeHandle, useRef } from 'react';
import { clamp, tween } from '../lib/anim';

// Crayon scribbles that cover the screen between the machine and a page.
function zig(n) {
  let p = 'M-10 -8';
  for (let i = 0; i <= n; i++) p += ' L' + (i % 2 ? 112 : -12) + ' ' + (-8 + i * (116 / n)).toFixed(1);
  return p;
}
const COLORS = ['#E24B3B', '#F2C14E', '#93AE6A', '#FBF4E6'];

const Wipe = forwardRef(function Wipe(_, ref) {
  const svg = useRef(null);
  const paths = useRef([]);
  useImperativeHandle(ref, () => ({
    async cover() {
      svg.current.style.display = 'block';
      await tween(1000, (k) => {
        paths.current.forEach((p, i) => p.setAttribute('stroke-dashoffset', (1 - clamp(k * 1.6 - i * 0.2, 0, 1)).toFixed(3)));
      }, (k) => k);
    },
    async uncover() {
      const s = svg.current;
      await tween(650, (k) => { s.style.opacity = (1 - k).toFixed(2); });
      s.style.display = 'none';
      s.style.opacity = '1';
      paths.current.forEach((p) => p.setAttribute('stroke-dashoffset', '1'));
    },
  }));
  return (
    <svg id="wipe" ref={svg} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <g filter="url(#cbox)">
        {COLORS.map((c, i) => (
          <path key={c} ref={(el) => (paths.current[i] = el)} d={zig(16 + i * 2)} fill="none" stroke={c} strokeWidth={16 - i}
            strokeLinecap="round" strokeLinejoin="round" pathLength="1" strokeDasharray="1 1" strokeDashoffset="1" />
        ))}
      </g>
    </svg>
  );
});
export default Wipe;
