// The old aqueduct the west watch looks out on: piers of coursed stone with arches turned between them, a length of it
// down in the grass, ivy and saplings along its channel, the road going by under it, and past it the beacon on its rise,
// its fire lit at every hour.
import { Color, Outline, Vec2 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import type { Blocks, HouseMats } from '../houseKit';
import { boulderGeo } from '../rockGeo';
import { drum, rise } from './keep';
import { dryWall, grazer } from './land';
import { broadleaf, fir, firTone, hewn, ivy, Pile, stone, tuft } from './pile';

/** from pier to pier, how high the arches spring, how wide a pier is, how deep it all is, and how high its channel's
 *  floor lies (m) */
const RUN = { span: 6, spring: 5.1, pier: 1.55, deep: 1.75, top: 9.15 };
const STONES = [0x968d7c, 0x7f7766, 0xa79e8a, 0x8a8271];

/** The wall over an arch, from the middle of one pier to the next, open where the arch runs. */
function spandrel(pile: Pile, x: number): void {
  const half = RUN.span / 2, r = half - RUN.pier / 2, around = 16, points = [new Vec2(-half, RUN.spring), new Vec2(-r, RUN.spring)];
  for (let k = 1; k < around; k++) { const a = Math.PI * (1 - k / around); points.push(new Vec2(Math.cos(a) * r, RUN.spring + Math.sin(a) * r)); }
  points.push(new Vec2(r, RUN.spring), new Vec2(half, RUN.spring), new Vec2(half, RUN.top), new Vec2(-half, RUN.top));
  pile.put(shapes.extrude(new Outline(points), { depth: RUN.deep - 0.2, bevelEnabled: false }).translate(0, 0, -(RUN.deep - 0.2) / 2), stone(0x8c8474, x, 0.4), x, 0, 0);
  for (let k = 0; k < 15; k++) { const a = (k + 0.5) / 15 * Math.PI; pile.put(hewn(k), stone(k === 7 ? 0xb3a994 : STONES[k % 4], k + x, 0.3), x - Math.cos(a) * (r + 0.02), RUN.spring + Math.sin(a) * (r + 0.02), 0, 0, 0, Math.PI / 2 - a, [0.5, 0.62, RUN.deep + 0.12]); }
  // (its face coursed, the arch's stones let into it)
  for (const face of [-1, 1]) for (let row = 0; row < 8; row++) for (let d = -half + (row % 2) * 0.4; d < half - 0.1; d += 0.84) {
    const y = RUN.spring + 0.05 + row * 0.5, cx = d + 0.42;
    if (Math.hypot(cx, y + 0.2 - RUN.spring) < r + 0.62 || y > RUN.top - 0.4) continue;
    pile.put(hewn(row + Math.floor(d * 2)), stone(STONES[(row * 3 + Math.floor(d * 5) + 40) % 4], row + d, 0.35), x + cx, y, face * (RUN.deep / 2 - 0.1), 0, 0, 0, [0.8, 0.47, 0.16]);
  }
}
/** A pier at `x`, `high` of it left: its courses stepped out at its foot, a string course under the arches. */
function pier(pile: Pile, rng: () => number, x: number, high: number): void {
  for (let row = 0; row * 0.5 < high; row++) for (const s of [-1, 1]) for (const f of [-1, 1]) {
    const y = row * 0.5 - 0.2, out = row < 2 ? 0.2 - row * 0.08 : 0, joint = (row % 2 ? 0.16 : -0.16) * s;
    if (high < RUN.spring && row * 0.5 > high - 0.9 && rng() < 0.4) continue;
    pile.put(hewn(row + s + f + 2), stone(STONES[Math.floor(rng() * 4)], row + x, 0.45), x + s * (RUN.pier / 4 + out / 2) + joint * 0.5, y, f * (RUN.deep / 4 + out / 2), 0, 0, 0, [RUN.pier / 2 + out - joint * s, 0.52, RUN.deep / 2 + out]);
  }
  pile.put(hewn(0), stone(0x6f6859, x), x, -0.2, 0, 0, 0, 0, [RUN.pier - 0.3, Math.max(1, high - 0.8), RUN.deep - 0.3]);
  if (high >= RUN.spring) pile.put(hewn(1), stone(0xa9a08c, x), x, RUN.spring - 0.18, 0, 0, 0, 0, [RUN.pier + 0.34, 0.3, RUN.deep + 0.36]);
}

export function arches(b: Blocks, H: HouseMats, rng: () => number): void {
  const pile = new Pile(), road = (x: number): number => 9.5 + 3.2 * Math.sin(x * 0.09 + 0.6);
  for (let k = -5; k <= 5; k++) pier(pile, rng, k * RUN.span, k === 1 ? 3.6 : k === 2 ? 2.4 : k === 5 ? 5.6 : RUN.spring);
  for (const k of [-5, -4, -3, -2, -1, 3]) spandrel(pile, (k + 0.5) * RUN.span);
  // (the arch that's half gone, sprung from its pier and broken off; its channel's walls and cover stones)
  for (const [px, way] of [[0, 1], [18, -1]]) for (let k = 0; k < 6; k++) { const a = (k + 0.5) / 15 * Math.PI, r = RUN.span / 2 - RUN.pier / 2; pile.put(hewn(k), stone(STONES[k % 4], k, 0.4), px + way * (RUN.span / 2 - Math.cos(a) * r), RUN.spring + Math.sin(a) * r, 0, 0, 0, way * (Math.PI / 2 - a), [0.5, 0.66, RUN.deep]); for (let up = 0; up < 5 - k; up++) pile.put(hewn(up + k), stone(STONES[(up + k) % 4], up, 0.4), px + way * (0.1 + k * 0.36), RUN.spring + 0.4 + k * 0.42 + up * 0.52, 0, 0, 0, 0, [0.8, 0.54, RUN.deep - 0.15]); }
  for (const [from, to] of [[-30, 0.8], [17.2, 24]]) for (let x = from, k = 0; x < to; x += 0.92, k++) {
    for (const f of [-1, 1]) if (rng() > 0.1) pile.put(hewn(k), stone(STONES[k % 4], k, 0.6), x + 0.45, RUN.top, f * 0.68, 0, 0, 0, [0.95, 0.72 + rng() * 0.16, 0.36]);
    if (valueNoise3(x * 0.4, 1, 2, 3) > 0.42) pile.put(hewn(k + 2), stone(0xa9a08c, k, 0.5), x + 0.45, RUN.top + 0.76, 0, 0, 0, (rng() - 0.5) * 0.05, [0.98, 0.2, 2.05]);
    pile.put(hewn(k + 1), stone(0xa49b87, k), x + 0.45, RUN.top - 0.16, 0, 0, 0, 0, [0.95, 0.2, RUN.deep + 0.26]);
  }
  ivy(pile, rng, 900, 0.36, () => { const hang = rng() < 0.45, face = rng() < 0.72 ? 1 : -1, x = hang ? (rng() < 0.84 ? -29.6 + rng() * 29.4 : 18.2 + rng() * 5.6) : [-24, -18, -12, -6, 0, 18][Math.floor(rng() * 6)] + (rng() - 0.5) * 1.5; return [x, hang ? RUN.top + 0.6 - rng() ** 2 * 2.6 : rng() ** 1.4 * 6.4, face * (RUN.deep / 2 + 0.08), face > 0 ? 0 : Math.PI]; });
  for (let k = 0; k < 40; k++) tuft(pile, rng, -29 + rng() * 29, RUN.top + 0.75, (rng() - 0.5) * 1.1, 5, 0.65, 0.3, 0x7f8a44, 0.045);
  broadleaf(pile, rng, -14.5, RUN.top + 0.3, 0.1, 2.3, 0x66803a);
  // (the length that came down, lying as it fell)
  for (let k = 0; k < 46; k++) { const x = 4 + rng() * 13, z = (rng() - 0.42) * 7.5, size = 0.45 + rng() * 0.7; pile.put(k % 4 ? hewn(k) : boulderGeo(420 + k % 6, 0.6, 1), stone(STONES[k % 4], k, 0.6), x, -0.12, z, rng() * 6, rng() * 0.6, rng() * 0.6, [size * 1.5, size * 0.8, size]); }
  for (let k = 0; k < 7; k++) { const a = 0.5 + k * 0.17; pile.put(hewn(k), stone(STONES[k % 4], k, 0.5), 9.6 - Math.cos(a) * 2.2, Math.sin(a) * 1.25 - 0.5, 3.4, 0.35, 0.2, Math.PI / 2 - a, [0.5, 0.66, 1.6]); }
  // (the road by it, its ruts, a milestone, the wall along it)
  const ruts = new Color(0x8c7453), edge = new Color(0x6c6c3c), mid = new Color(0x77703f);
  for (let k = 0; k < 90; k++) { const x0 = -36 + k * 0.8, x1 = x0 + 0.8, lane = (x: number, d: number): [number, number, number] => [x, Math.abs(d) > 1.2 ? 0.04 : 0.32 + 0.03 * Math.cos(d * 5), road(x) + d], tones = [edge, ruts, mid, ruts, edge]; [-1.5, -0.9, 0, 0.9].forEach((d, j) => { const d1 = [-0.9, 0, 0.9, 1.5][j], [c0, c1] = [tones[j], tones[j + 1]].map((c) => c.clone().multiplyScalar(0.8 + 0.4 * valueNoise3(x0, d, 3, 5))); pile.face([lane(x0, d), lane(x0, d1), lane(x1, d), lane(x1, d), lane(x0, d1), lane(x1, d1)], [c0, c1, c0, c0, c1, c1], [0, 1, 0]); }); }
  dryWall(pile, rng, Array.from({ length: 9 }, (_, k): [number, number] => [-35 + k * 3.6, road(-35 + k * 3.6) + 3.2]), () => 0.2);
  pile.put(hewn(3), stone(0xb1a892, 3, 0.3), -4.5, 0.1, road(-4.5) - 2.1, 0.2, 0, 0.06, [0.5, 1.15, 0.28]);
  for (const [x, z] of [[-20, 16.5], [-17.4, 18], [-23, 18.6], [-13.6, 17.2], [-15, 20.4], [15, 15.6], [18, 17]]) grazer(pile, rng, x, 0, z, rng() * 6);
  // --- the beacon: a drum tower on its rise, an iron basket on it heaped with coals and burning
  const [hx, hz] = [8.5, -21], lies = rise(pile, hx, hz, 13.5, 5.4, 71, (x, z) => Math.abs(x - hx - 2.4 * Math.sin((z - hz) * 0.5)) + (z < hz + 1 ? 9 : 0)), top = 5.1 + 7;
  drum(pile, rng, hx, 5.0, hz, 1.95, 6.6, () => 1, [[0.15, 2.4], [-0.9, 4.6]]);
  pile.put(hewn(0), 0x3f2c1d, hx - 0.5, 5.15, hz + 2.12, -0.24, 0, 0, [0.95, 1.8, 0.3]);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; pile.put(hewn(k), 0x2d2a27, hx + Math.sin(a) * 1.05, top - 0.2, hz + Math.cos(a) * 1.05, a, 0.22, 0, [0.12, 1.55, 0.09]); }
  for (const [y, r] of [[0.1, 1.05], [0.75, 1.2], [1.3, 1.34]]) pile.put(shapes.torus(r, 0.06, 5, 20).rotateX(Math.PI / 2), 0x2d2a27, hx, top + y, hz);
  for (let k = 0; k < 9; k++) { const x = hx + (rng() - 0.5) * 16, z = hz + (rng() - 0.4) * 16; if (Math.hypot(x - hx, z - hz) > 4.5) pile.put(boulderGeo(440 + k, 1, 1), stone(0x827a69, k, 0.4), x, lies(x, z), z, rng() * 6, 0, 0, 0.35 + rng() * 0.6); }
  for (const [x, z, high] of [[-3.5, -19, 8], [-6, -23, 9.5], [-1.5, -26, 7], [19.5, -25, 9], [22, -21, 7.5], [24.5, -27, 10]]) pile.put(fir(high), firTone(0.9, high), x, lies(x, z), z, high, 0, 0, high);
  for (const [x, z, high] of [[-27, -9, 8], [-19, -13, 7], [29, -8, 8]]) broadleaf(pile, rng, x, 0, z, high, 0x5b7433);
  for (let k = 0; k < 110; k++) { const x = -33 + rng() * 64, z = -4 + rng() * 11; tuft(pile, rng, x, 0, z, 7, 1.05, 0.6, k % 4 ? 0x6f8040 : 0x9a9552, 0.055); }
  pile.lay(b, H);
  const coals = b.mesh(shapes.icosahedron(1.02, 1), H.pane);
  coals.position.set(hx, top + 0.95, hz);
  coals.scale.set(1.05, 0.8, 1.05);
  for (let k = 0; k < 5; k++) { const flame = b.mesh(shapes.cone(0.42, 1.7 + (k % 2) * 0.7, 7), H.pane), a = k * 1.3; flame.position.set(hx + Math.sin(a) * 0.45, top + 2.0 + (k % 2) * 0.3, hz + Math.cos(a) * 0.45); flame.rotation.set(Math.cos(a) * 0.14, 0, -Math.sin(a) * 0.14); flame.castShadow = false; }
  coals.castShadow = false;
}
