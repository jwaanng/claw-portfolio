// Jessie's claw drawing, cut into pieces (coords in her drawing's px, origin = the hub pin).
const im = (n, x, y, w, h) => <image href={'/assets/claw-' + n + '.png'} x={x} y={y} width={w} height={h} />;
export const ProngL = () => im('left', -161, -30, 136, 237);
export const ProngR = () => im('right', 43, -30, 140, 237);
export const Hub = () => im('hub', -43, -40, 102, 90);
export const Trolley = () => im('trolley', -120, 0, 238, 112);
