// One capsule drawing (or the gold "1" coin for the hidden page), centred on 0,0.
export default function CapArt({ cap }) {
  if (cap === 'coin') {
    return (
      <g>
        <circle r="34" fill="#F2C14E" stroke="#4A2C1F" strokeWidth="5" />
        <circle r="23" fill="none" stroke="#C27A12" strokeWidth="3" />
        <text y="11" textAnchor="middle" fontFamily="Be Vietnam Pro, sans-serif" fontWeight="800" fontSize="30" fill="#4A2C1F">1</text>
      </g>
    );
  }
  return <image href={'/assets/cap-' + cap + '.png'} x="-38" y="-37" width="76" height="74" />;
}
