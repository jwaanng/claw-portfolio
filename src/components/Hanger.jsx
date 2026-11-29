import CapArt from './CapArt';
import { ProngL, ProngR, Hub } from './ClawParts';
import { CS, HOLD, OUT } from '../lib/claw';

// The claw hanging on the right of every page, holding that page's capsule.
export default function Hanger({ cap }) {
  return (
    <svg className="hanger" viewBox="0 0 200 440" aria-hidden="true">
      <line x1="100" y1="0" x2="100" y2="250" stroke={OUT} strokeWidth="6" strokeLinecap="round" />
      <g transform="translate(100,268) scale(1.7)">
        <g transform={'translate(0,' + HOLD + ') rotate(-8)'}><CapArt cap={cap} /></g>
        <g transform={'scale(' + CS + ')'}>
          <g transform="rotate(-9 -31 -2)"><ProngL /></g>
          <g transform="rotate(9 47 -2)"><ProngR /></g>
          <Hub />
        </g>
      </g>
    </svg>
  );
}
