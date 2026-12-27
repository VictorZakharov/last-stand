// One half of a luna moth. The pattern is worked in the curved membrane itself, so the veins,
// scallops, fringe and moon markings are continuous across the folds and visible from both sides.
import { Attribute, Color, type Geometry } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';

const pi = Math.PI;
const bell = (x: number, width: number) => Math.exp(-(x * x) / (width * width));

/** u runs out from the shoulder, v runs from the leading edge to the fringe. */
export function wing(hind: boolean): Geometry {
  const w = hind ? 68 : 90, h = hind ? 68 : 72;
  const g = shapes.plane(1, 1, w, h);
  const p = g.attributes.position, rgb = new Attribute(new Float32Array(p.count * 3), 3);
  const dye = new Color();
  const night = 0x14142f, edge = 0x301a49, brass = 0xd28738, gold = 0xffdb81, ice = 0xbaffef;
  const veinCount = hind ? 7 : 9;
  for (let i = 0; i < p.count; i++) {
    const u = (i % (w + 1)) / w, v = Math.floor(i / (w + 1)) / h;
    const span = Math.sin(pi * v), arch = Math.sin(pi * u);
    const veins = v * veinCount + 0.3 * span * arch;
    const cell = Math.abs(Math.sin(veins * pi));
    const rim = u ** 5 * (1 - cell);
    const scallop = u ** 4 * (0.065 * Math.cos(2 * pi * veins) + 0.035 * Math.sin(veins * pi));
    const plume = bell(v - 0.715, 0.067) * u ** 3;
    const tip = bell(v - 0.085, 0.09);
    // The hindwing draws out to a long recurved streamer. The hooked forewing overlaps its root.
    const x = hind
      ? u * (1.93 - 1.32 * v + 0.7 * span) + scallop + 0.31 * plume
      : u * (2.85 - 1.25 * v + 0.64 * span + 0.18 * tip) + scallop;
    const y = hind
      ? -0.18 * v - u * (0.02 + 1.14 * v + 0.39 * span) - 0.78 * plume - 0.08 * rim
      : 0.18 * (1 - v) + u * (1.19 - 1.58 * v + 0.45 * tip + 0.13 * span)
        + arch * (0.53 - 0.6 * v) + 0.09 * rim;
    const z = -0.46 * u - 0.29 * arch * span + 0.05 * cell * u + 0.28 * plume + 0.14 * tip * u;
    p.setXYZ(i, x, y, z);
    const wave = u + 0.054 * Math.sin(5 * v + 0.4) + 0.018 * cell;
    const ink = hind ? 0x552e85 : 0x194867;
    const fire = hind ? 0xcc78ea : 0x56fbd4;
    const key = Math.sin(2 * pi * u + v * 2.6);
    let paint = wave < 0.29 ? ink : wave < 0.78 ? fire : night;
    if (wave > 0.31 && wave < 0.36) paint = hind ? 0xf696b9 : ice;
    if (wave > 0.72 && wave < 0.765) paint = ice;
    if (cell < 0.15 && u > 0.21) paint = night;
    if (u > 0.77 && u < 0.92 && cell > 0.65) paint = ink;
    if (bell((u - 0.873), 0.042) * cell > 0.6) paint = gold;
    if (u > 0.92) paint = u < 0.95 ? brass : edge;
    if (u > 0.977 || v < 0.028 || v > 0.975) paint = gold;
    if (v < 0.012 || v > 0.99 || u > 0.995) paint = night;
    // A bright crescent crossing a dark disc, edged in concentric rings like the brooch in Records.
    const dx = (u - (hind ? 0.61 : 0.625)) * (hind ? 1.18 : 1.52);
    const dy = (v - (hind ? 0.51 : 0.425)) * (hind ? 0.76 : 0.71);
    const r = Math.hypot(dx - dy * 0.38, dy);
    if (r < 0.202) paint = r > 0.177 ? night : r > 0.161 ? gold : r > 0.133 ? brass : night;
    if (r < 0.117 && Math.hypot(dx - dy * 0.38 - 0.049, dy + 0.034) > 0.095) paint = ice;
    if (Math.abs(dx - 0.036) + 0.52 * Math.abs(dy + 0.022) < 0.036) paint = 0xffffd5;
    const sheen = paint === fire ? 0.44 + 0.18 * key + 0.43 * cell : 1;
    const grain = 0.91 + 0.09 * Math.sin(i * 227.1);
    dye.setHex(paint);
    const bright = grain * sheen * (paint === gold || paint === ice ? 1.6 : 1);
    rgb.setXYZ(i, dye.r * bright, dye.g * bright, dye.b * bright);
  }
  g.setAttribute('color', rgb);
  g.computeVertexNormals();
  return g;
}
