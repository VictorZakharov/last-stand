// The castle's round towers: a battered foot under a roll of stone, loops to shoot from, a crown carried out on its corbels.
// Those of the ring (data/castlePlan.ts) are stood on: an open floor within merlons, where the walk goes over them, or a
// roofed storey set back from the walk that goes by it.
import { byWall, outwardAt, RING, ROOFED, STRETCHES, TOWER, WALLS, type Frame } from '../../data/castlePlan';
import { Node, Vec2 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { boxWithUV } from '../propKit';
import { board, fine, framed, stud } from './joinery';
import type { CastleMats } from './mats';
import { cuttable, kept, meetBox, meetDrum, rounded, slabbed, STUMP, type Raising } from './raising';
import { coneSlates, eaveFeet } from './roofing';
import { archLine, moulded } from './stonework';
import { block, band, drumStones, loop, MERLON, opening, put, roundCorbels, TEXEL } from './wallwork';

/** A crown's merlon at its frame's origin, capped, a slit down every other. */
function merlon(node: Node, mats: CastleMats, long: number, high: number, slit: boolean): void {
  put(node, boxWithUV(long, high, 0.4, TEXEL), mats.wall, 0, high / 2, 0);
  board(node, long + 0.1, 0.1, 0.52, 0, high, 0, mats.trim, { ease: 0.03, texel: TEXEL });
  if (!slit) return;
  fine(board(node, 0.06, 0.44, 0.012, 0, high - 0.62, 0.2, mats.dark, { ease: 0 }));
  for (const side of [-1, 1]) {
    for (let k = 0; k < 2; k++) fine(board(node, 0.13 + ((k + (side > 0 ? 1 : 0)) % 2) * 0.05, 0.232, 0.05, side * (0.1 + ((k + (side > 0 ? 1 : 0)) % 2) * 0.025), high - 0.64 + k * 0.24, 0.19, mats.trim, { ease: 0.01, texel: TEXEL }));
  }
}

/** A round tower `r` across its shaft's half and `high` to its crown under a cone of slates: one that's only looked at. Its
 *  crown and all over it go to `over`. */
export function tower(parent: Node, over: Node, r: number, high: number, mats: CastleMats): void {
  put(parent, drumStones(r + 0.02, r + 0.35, 1.3), mats.wall, 0, 0.65, 0);
  put(parent, drumStones(r, r, high - 1.3), mats.wall, 0, 1.3 + (high - 1.3) / 2, 0);
  band(parent, mats, r, 1.32, 0.11, 0.22);
  band(parent, mats, r, high * 0.44 + 1.2);
  // --- its crown, out on its corbels ---
  const out = r + 0.34;
  roundCorbels(over, mats, r, high + 0.36, 0.3);
  put(over, drumStones(out, out, 0.74), mats.wall, 0, high + 0.7, 0);
  band(over, mats, out, high + 0.42, 0.06, 0.14);
  const merlons = Math.round((TAU * (r + 0.2)) / (MERLON.long + MERLON.gap));
  for (let k = 0; k < merlons; k++) {
    const angle = (TAU * k) / merlons, mid = r + 0.13;
    merlon(framed(over, Math.sin(angle) * mid, high + 1.05, Math.cos(angle) * mid, angle), mats, MERLON.long, MERLON.high, k % 2 > 0);
  }
  cap(over, r - 0.25, high + 1.05, r * 1.75, mats);
  for (let k = 0; k < 4; k++) loop(framed(parent, 0, 0, 0, (TAU * k) / 4 + Math.PI / 4), mats, 0, high * 0.44 + 1.62, r - 0.008);
}

/** A cone of slates on a drum of its own, its rafters' feet under its eaves. */
function cap(parent: Node, r: number, y: number, high: number, mats: CastleMats): void {
  put(parent, drumStones(r, r, 1.1), mats.keep, 0, y + 0.55, 0);
  band(parent, mats, r, y + 1.02, 0.07, 0.13);
  cone(parent, r, y + 1.1, high, mats);
}
/** The cone alone, its foot at y over a drum of `r`. */
export function cone(parent: Node, r: number, y: number, high: number, mats: CastleMats): void {
  const node = framed(parent, 0, y, 0);
  eaveFeet(node, mats, r + 0.22, 0.05);
  coneSlates(node, mats, r + 0.42, high, 0, Math.round(r * 10));
  // (boarded under its eaves: looked up at, the sky showed through its slates)
  const rise = (0.47 * high) / (r + 0.42);
  put(node, shapes.lathe([[r - 0.05, rise - 0.03], [r + 0.4, -0.012]].map(([out, up]) => new Vec2(out, up)), Math.max(20, Math.round(r * 14))), mats.boards, 0, 0, 0).castShadow = false;
  board(node, 0.03, 0.9, 0.03, 0, high + 0.34, 0, mats.iron, { ease: 0 });
}

/** how many lengths a round parapet is laid in for each metre of its radius */
const LENGTHS = 7;
/** A round parapet standing on a floor at y, `out` from its middle: a merlon over every other length, none of it where it's
 *  `open` (a point of its frame). `met` is told each length's middle, its way and how long it is. */
export function crown(parent: Node, mats: CastleMats, out: number, y: number, open: (x: number, z: number) => boolean,
  met: (x: number, z: number, way: number, long: number) => void): void {
  const lengths = Math.round((out * LENGTHS) / 2) * 2;
  const long = 2 * out * Math.tan(Math.PI / lengths);
  for (let k = 0; k < lengths; k++) {
    const way = (TAU * k) / lengths;
    const [x, z] = [Math.sin(way) * out, Math.cos(way) * out];
    if (open(x, z)) continue;
    // (a few mm up, as it laps the walls' own parapets and each length the next)
    const at = framed(parent, x, y + 0.003 + (k % 2) * 0.002, z, way);
    block(at, long + 0.02, MERLON.foot, MERLON.thick - 0.02, 0, 0, 0, mats.wall);
    if (k % 2) board(at, long + 0.03, 0.06, MERLON.thick + 0.06, 0, MERLON.foot, 0, mats.trim, { ease: 0.02, texel: TEXEL });
    else merlon(framed(at, 0, MERLON.foot, 0), mats, long, MERLON.high, k % 4 === 0);
    met(x, z, way, long);
  }
}

/** A drum from `from` over the ground (the ring's stand on their stumps) to a floor at `floor`, crowned on corbels: its foot, its
 *  loops, its flags. */
export function drumTo(parent: Node, mats: CastleMats, r: number, floor: number, looped: readonly number[], from = STUMP): void {
  put(parent, drumStones(r + 0.02, r + 0.35, 1.3), mats.wall, 0, from + 0.65, 0);
  const foot = from + 1.3;
  put(parent, drumStones(r, r, floor - 0.5 - foot), mats.wall, 0, (floor - 0.5 + foot) / 2, 0);
  band(parent, mats, r, foot + 0.02, 0.11, 0.22);
  band(parent, mats, r, floor * 0.6);
  // (out past the stones they bear, or only their feet show)
  roundCorbels(parent, mats, r, floor - 0.08, TOWER.over + 0.04);
  put(parent, drumStones(r + TOWER.over, r + TOWER.over, 0.5), mats.wall, 0, floor - 0.255, 0);
  band(parent, mats, r + TOWER.over, floor - 0.2, 0.06, 0.14);
  slabbed(parent, mats, shapes.circle(r + 0.3, 28), 0, floor + 0.003, 0);
  for (const way of looped) loop(framed(parent, 0, 0, 0, way), mats, 0, floor * 0.6 + 0.4, r - 0.008);
}

/** A tower's small door, shut, in its case (its frame: the drum's face at z = 0, out to +z). */
export function towerDoor(face: Node, mats: CastleMats): void {
  const [half, spring] = [0.44, 1.42];
  put(face, opening(half + 0.02, spring), mats.dark, 0, 0.02, 0.055).castShadow = false;
  for (let k = 0; k < 4; k++) board(face, half / 2 - 0.012, spring + 0.3, 0.05, (k - 1.5) * (half / 2), 0.03, 0.07, mats.planks, { ease: 0.008 });
  for (const at of [0.3, 1.25]) {
    fine(board(face, half * 1.8, 0.06, 0.014, 0, at, 0.1, mats.iron, { ease: 0.003 }));
    for (let k = 0; k < 4; k++) fine(stud(face, (k - 1.5) * 0.2, at + 0.03, 0.108, 0.013, mats.iron));
  }
  put(face, moulded(archLine(half + 0.1, spring), [[-0.12, 0], [-0.12, 0.13], [0, 0.17], [0.12, 0.13], [0.12, 0]], 14), mats.trim, 0, 0, 0);
  for (const side of [-1, 1]) board(face, 0.24, spring, 0.17, side * (half + 0.1), 0, 0.02, mats.trim, { ease: 0.02, texel: TEXEL });
}

/** The roofed storey of a tower the walk goes by: its door to the walk, a loop either side, its cone over all. */
function storey(node: Node, mats: CastleMats, y: number): void {
  const { upper: r } = TOWER;
  const high = 4.1;
  put(node, drumStones(r, r, high), mats.wall, 0, y + high / 2, 0);
  band(node, mats, r, y + 2.75, 0.07, 0.16);
  roundCorbels(node, mats, r, y + high + 0.02, 0.26);
  put(node, drumStones(r + 0.28, r + 0.28, 0.36), mats.wall, 0, y + high + 0.18, 0);
  cone(node, r + 0.1, y + high + 0.36, 4.3, mats);
  // (its door on the walk's side)
  towerDoor(framed(framed(node, 0, y, 0, Math.PI), 0, 0, r - 0.05), mats);
  for (const way of [Math.PI * 0.62, -Math.PI * 0.62, 0]) loop(framed(node, 0, 0, 0, way), mats, 0, y + 1.1, r - 0.008);
}

/** The ways the walls leave the `nth` corner by: each a frame at its middle with its +z along the walk. */
const leaving = (nth: number): Frame[] => {
  const [x, z] = RING[nth];
  const before = (nth + RING.length - 1) % RING.length;
  return [byWall(nth, 0).turn - Math.PI / 2, byWall(before, STRETCHES[before]).turn + Math.PI / 2].map((turn) => ({ x, z, turn }));
};
/** Whether a point `x`, `z` of a corner's own is over the walk where it leaves by one of its walls. */
function overWalk(nth: number, x: number, z: number, spare: number): boolean {
  return leaving(nth).some(({ turn }) => {
    const along = x * Math.sin(turn) + z * Math.cos(turn), off = x * Math.cos(turn) - z * Math.sin(turn);
    return along > 0 && Math.abs(off) < WALLS.thick / 2 + spare;
  });
}

/** The tower at the `nth` corner of the ring. */
export function cornerTower(raising: Raising, nth: number): Node {
  const { mats } = raising;
  const [x, z] = RING[nth];
  const { r } = TOWER;
  const frame: Frame = { x, z, turn: 0 };
  const roofed = ROOFED.has(nth);
  const outward = outwardAt(nth);
  const floor = roofed ? WALLS.walk : WALLS.top;
  const name = `castle tower ${nth}`;
  const node = cuttable(raising, name, frame, rounded(r + 0.5), floor + 1.3);
  put(kept(raising, `${name} stump`, frame), drumStones(r + 0.35, r + 0.35, STUMP), mats.wall, 0, STUMP / 2, 0);
  drumTo(node, mats, r, floor, [-0.75, 0, 0.75].map((off) => outward + off));
  if (roofed) {
    // (cut away alone as he goes round it on the walk, and with what it stands on)
    const set: Frame = { x: x + Math.sin(outward) * TOWER.set, z: z + Math.cos(outward) * TOWER.set, turn: outward };
    storey(cuttable(raising, `${name} storey`, set, rounded(TOWER.upper + 0.3), floor + 8.6), mats, floor);
    raising.cuts[raising.cuts.length - 1].on = node;
  }
  const out = r + 0.13;
  // (none behind the roofed storey, which stands to the crown's edge)
  const behind = (px: number, pz: number): boolean => roofed && px * Math.sin(outward) + pz * Math.cos(outward) > out * 0.86;
  crown(node, mats, out, floor, (px, pz) => overWalk(nth, px, pz, 0.16) || behind(px, pz), (px, pz, way, long) => {
    meetBox(raising, { x: x + px, z: z + pz, turn: way }, `${name} parapet`, { x: [-long / 2, long / 2], y: [0, floor + 1.2], z: [-0.24, 0.24] },
      { aloft: true, line: true });
  });
  meetDrum(raising, name, x, z, r + 0.05, floor, false);
  if (roofed) meetDrum(raising, `${name} storey`, x + Math.sin(outward) * TOWER.set, z + Math.cos(outward) * TOWER.set, TOWER.upper, floor + 4.5, true);
  return node;
}
