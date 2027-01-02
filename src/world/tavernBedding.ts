// A lodger's bedding at the Ember & Oak: a pillow plump between its pinched corners, a wool blanket draped over both
// sides of the bed in soft folds, its linen turned back over it, a thin throw laid double across the foot (thick, a
// sleeper's calves sank in it).
import type { LitMaterial, Node } from '../engine/api/index.ts';
import { mulberry } from '../util';
import type { Cloths } from './tavernCloth';
import { between, mottle, type Point, skin, stand } from './tavernSculpt';

/** the mattress's top and half its breadth, how round the blanket turns over its edge, how low its hem hangs (m) */
const TOP = 0.592, HALF = 0.478, ROUND = 0.07, HEM = 0.3;
const WHITE = [1, 1, 1] as const;

/** Where a cloth over the bed lies `s` m across it from its middle at `z`, `out` off the mattress. */
function draped(s: number, z: number, out: number, ends: number): Point {
  const side = Math.sign(s), far = Math.abs(s), flat = HALF - ROUND, arc = (ROUND + out) * Math.PI / 2;
  // (rumples over its top, folds that open toward its hem)
  const rumple = (0.007 * mottle(s * 6, z * 7, 1) + 0.004 * mottle(s * 17, z * 15, 4)) * ends;
  if (far < flat) return [s, TOP + out + rumple + 0.012 * Math.cos((far / flat) * Math.PI / 2), z];
  const bend = Math.min(1, (far - flat) / arc) * Math.PI / 2, down = Math.max(0, far - flat - arc);
  const fold = 0.011 * (1 + Math.sin(z * 25 + 1.4 * Math.sin(z * 9 + side))) * between(0, 0.16, down) + 0.004;
  return [side * (flat + Math.sin(bend) * (ROUND + out) + fold), TOP - ROUND + Math.cos(bend) * (ROUND + out) - down + rumple * (1 - bend / 1.6), z];
}

/** A cloth over the bed from `from` to `to` along it, its hems at `HEM` (or `hem`), its weave `tile` to a metre. */
function over(g: Node, m: LitMaterial, from: number, to: number, out: number, tile: number, along: number, hem = HEM): void {
  const reach = HALF - ROUND + (ROUND + out) * Math.PI / 2 + (TOP - ROUND - hem), geometry = skin(along, 30, (u, v) => {
    const s = (v * 2 - 1) * reach, z = from + (to - from) * u, edge = Math.min(u, 1 - u) * (to - from);
    // (each end rolls under, so its edge has a thickness)
    const tucked = 1 - between(0, 0.022, edge);
    const [x, y, at] = draped(s * (1 - 0.012 * tucked), z, out * (1 - tucked) - 0.004 * tucked, 1);
    return [x, y, at + (u < 0.5 ? 1 : -1) * tucked * 0.008];
  }, () => WHITE, { both: true }), { uv } = geometry.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * reach * 2 * tile, uv.getY(k) * (to - from) * tile);
  stand(g, geometry, m);
}

/** the straw tick's cloth: unbleached, or its bare end was the brightest thing in a dark room */
const TICKING = '#8f7f62';

/** The bedding of a bed whose head is at z `head` and foot at `foot`: `wools` the blanket's dye and the folded one's. */
export function bedding(g: Node, cloths: Cloths, head: number, foot: number, wools: readonly string[]): void {
  const linen = cloths.of('#d9ccb0'), turned = foot - 1.55, rng = mulberry(Math.round(foot * 100) + wools[0].charCodeAt(2));
  tick(g, cloths.of(TICKING), head + 0.045, foot - 0.07);
  // (the sheet over it: only its head end shows)
  over(g, linen, head + 0.05, turned + 0.2, 0, 3, 8, 0.44);
  over(g, cloths.of(wools[0], true), turned + 0.06, foot - 0.075, 0.016, 3.4, 16);
  over(g, linen, turned, turned + 0.2, 0.026, 3, 7, HEM + 0.05);
  pillow(g, linen, head + 0.35, 0.02 * (rng() - 0.5));
  folded(g, cloths.of(wools[1], true), foot - 0.31);
}

/** the straw tick's half breadth between the bed's rails, its underside's height and how far its top lies under the
 *  cloths over it (m), and how square it is along the bed and round it (1 round, 0 a box) */
const TICK = { half: 0.42, low: 0.27, under: 0.016, along: 0.14, round: 0.3 };

/** The straw tick the cloths lie on, from `from` to `to` along the bed: full, its edges round, a little lumpy. (With
 *  none the cloths lay on air, seen through from the foot of the bed: "in tavern beds have no mattress", Victor's,
 *  1 Jan 2027.) */
function tick(g: Node, m: LitMaterial, from: number, to: number): void {
  const { half, low, under, along, round } = TICK, high = TOP - under, tall = (high - low) / 2, long = (to - from) / 2;
  const squared = (k: number, e: number): number => Math.sign(k) * Math.pow(Math.abs(k), e);
  const geometry = skin(18, 32, (u, v) => {
    const up = (u - 0.5) * Math.PI, turn = v * Math.PI * 2, ring = Math.pow(Math.max(0, Math.cos(up)), along);
    const [c, t, z] = [squared(Math.cos(turn), round), squared(Math.sin(turn), round), long * squared(Math.sin(up), along)];
    const lump = 1 - 0.018 * (1 + mottle(c * 4 + z * 5, t * 4, 2));
    return [half * ring * c * lump, (low + high) / 2 + tall * ring * t * lump, (from + to) / 2 + z];
  }, () => WHITE, { closed: true }), { position, uv } = geometry.attributes;
  // (its weave laid by where each point lies: by the grid's own, drawn in at its corners, it ran together there)
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (position.getX(k) + position.getY(k)) * 3, position.getZ(k) * 3);
  stand(g, geometry, m);
}

/** The pillow, its middle at `z`: full in its middle with a head's hollow in it, thin at its seam, its corners out. */
function pillow(g: Node, m: LitMaterial, z: number, turn: number): void {
  const wide = 0.32, deep = 0.19, seam = TOP + 0.05;
  for (const face of [1, -1]) {
    const mesh = stand(g, skin(14, 22, (u, v) => {
      const a = u * 2 - 1, b = (v * 2 - 1) * face, full = Math.pow((1 - a * a) * (1 - b * b), 0.42);
      const out = 1 + 0.1 * (a * a * b * b) - 0.05 * (1 - Math.min(1, full * 1.6)), dent = 0.03 * Math.exp(-(((b * 2.1) ** 2) + ((a * 2 - 0.2) ** 2)));
      const pulled = 0.006 * Math.sin(b * 16) * Math.abs(a) ** 3 + 0.006 * Math.sin(a * 12) * Math.abs(b) ** 3;
      const eased = pulled * Math.min(1, full * 2);
      return [b * wide * out, seam + (face > 0 ? full * 0.105 - dent * Math.min(1, full) + eased : -full * 0.045), a * deep * out];
    }, () => WHITE), m, 0, 0, z);
    mesh.rotation.y = turn;
  }
}

/** A throw laid double across the bed's foot, its middle at `z`: each fold a soft roll at its edge. */
function folded(g: Node, m: LitMaterial, z: number): void {
  const deep = 0.17, high = 0.006, layers = 2;
  for (let k = 0; k < layers; k++) {
    const half = HALF - 0.055 - k * 0.006, reach = deep - k * 0.005, y = TOP + 0.018 + k * high, geometry = skin(12, 20, (u, v) => {
      const a = -u * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = (v * 2 - 1) * half, lid = 1 - Math.abs(v * 2 - 1) ** 14;
      const round = Math.sign(c) * Math.pow(Math.abs(c), 0.35);
      return [x, y + 0.012 * Math.cos((x / half) * Math.PI / 2) + s * (high / 2 + 0.002) * lid + 0.004 * mottle(x * 7, k * 3, c), round * reach + 0.004 * Math.sin(x * 9 + k)];
    }, () => WHITE), { uv } = geometry.attributes;
    for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) * half * 9, uv.getY(n) * reach * 18);
    stand(g, geometry, m, 0, 0, z);
  }
}
