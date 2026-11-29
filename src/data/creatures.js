// Guest book creatures: [width, height, row of the lowest foot] in drawing pixels.
// HIP = how far down the legs start (0 = no legs, it waddles instead).
export const META = [[325, 341, 322], [336, 389, 370], [360, 431, 412], [312, 462, 443], [356, 357, 338], [331, 469, 450], [358, 341, 322], [480, 391, 372]];
export const HIP = [0.8, 0.76, 0.84, 0.86, 0.8, 0.8, 0, 0.8];
// tomato, coral, sage, leaf, butter, blush, sky, biscuit
export const COLS = ['#E24B3B', '#F2B4A6', '#93AE6A', '#5C8F3E', '#F2C14E', '#F4A6A0', '#9CC3DD', '#F4D7B2'];
export const MAXLEN = 30;
// at most this many creatures wander the guest book at once (the newest ones)
export const MAX_CREATURES = 40;
export const NAMELEN = 20;
