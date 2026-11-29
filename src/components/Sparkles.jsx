// Jessie's little crayon doodles floating in an arch around the claw machine.
// Positions are [x, y, w, h] on her original 1082 x 1350 drawing; the whole arch is then
// placed around the machine. The floating is plain CSS, so it costs nothing per frame.
const PIECES = [
  [587, 84, 54, 50], [388, 86, 71, 45], [682, 96, 126, 95], [195, 165, 98, 117], [790, 223, 94, 76],
  [925, 350, 44, 78], [74, 410, 59, 70], [164, 539, 52, 91], [823, 574, 99, 80], [75, 668, 96, 108],
  [818, 702, 51, 53], [923, 767, 60, 60], [96, 835, 95, 112], [849, 892, 125, 107], [118, 1036, 65, 76],
  [70, 1126, 68, 74], [916, 1174, 58, 105],
];
export const SPARKLE_ARCH = 'translate(128,-149) scale(.72)';

// small, steady differences between pieces so they never bob in sync
const vary = (i, a, b) => a + ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * (b - a);

export default function Sparkles() {
  return (
    <g className="sparkles" transform={SPARKLE_ARCH} aria-hidden="true">
      {PIECES.map(([x, y, w, h], i) => (
        <g key={i} className="spk" style={{
          '--d': vary(i, 3.6, 6.4).toFixed(2) + 's',
          '--dl': (-vary(i + 7, 0, 6)).toFixed(2) + 's',
          '--dx': vary(i + 3, -12, 12).toFixed(1) + 'px',
          '--dy': (-vary(i + 5, 10, 22)).toFixed(1) + 'px',
          '--r': vary(i + 9, -14, 14).toFixed(1) + 'deg',
        }}>
          <image href={`/assets/sparkles/s${String(i).padStart(2, '0')}.png`} x={x} y={y} width={w} height={h} />
        </g>
      ))}
    </g>
  );
}
