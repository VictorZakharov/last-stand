// The flags of the keep's roof walk: great slabs laid in bays between bands of dressed stone, each bay's picture begun
// somewhere else and turned from the next's, worn pale where the watch walks and dark with moss along the parapet and the
// eaves. As one sheet, its picture came round every four metres, forty times in one look from above.
import { valueNoise3 } from '../../core/patterns';
import { KEEP } from '../../data/castlePlan';
import { HATCH, SLATED } from '../../data/castleRoof';
import { Attribute, Vec3, type Node } from '../../engine/api/index.ts';
import { mulberry } from '../../util';
import { Laid } from './eased';
import type { CastleMats } from './mats';
import { put } from './wallwork';

/** the flags' edges: a little out under the parapet, and in under the slates' foot (m, the keep's frame) */
const OUTER = { x: KEEP.half + 0.3, z: KEEP.deep + 0.3 };
const INNER = { x: SLATED.half - 0.2, north: SLATED.z - SLATED.deep + 0.3, south: SLATED.z + SLATED.deep - 0.3 };
/** how long a bay is at the least along the walk, how wide a band between two is, and how far apart the tint's corners are (m) */
const BAY = { least: 4.4, band: 0.34, cell: 0.7 };
/** how high the flags and the bands over them lie, and how much higher each lot of bands that crosses another (m) */
const LIES = { flags: 0.002, band: 0.006, over: 0.0024 };
/** the slabs' picture: metres to a unit of it (`slabbed`, raising.ts) */
const PICTURED = 2;

type Tint = readonly [number, number, number];
const WORN: Tint = [1.16, 1.13, 1.07], PLAIN: Tint = [0.94, 0.93, 0.92], DAMP: Tint = [0.62, 0.66, 0.5];
const blend = (one: Tint, other: Tint, share: number): Tint => [0, 1, 2].map((k) => one[k] + (other[k] - one[k]) * share) as unknown as Tint;
const clear = (share: number): number => Math.min(1, Math.max(0, share));

/** The flags' colour at a spot: how far it is from the nearer of the parapet and the eaves says who walks there. */
function weathered(x: number, z: number): Tint {
  const toWall = Math.min(KEEP.half - Math.abs(x), KEEP.deep - Math.abs(z));
  const toEaves = Math.max(Math.abs(x) - SLATED.half, SLATED.z - SLATED.deep - z, z - SLATED.z - SLATED.deep) - SLATED.over;
  const edge = Math.min(toWall, toEaves);
  const patch = valueNoise3(x * 0.42, 6.1, z * 0.42, 61), broad = valueNoise3(x * 0.13, 2.7, z * 0.13, 62);
  const damp = clear(1 - edge / (0.5 + patch * 1.1)) * 0.85 + clear((0.3 - broad) * 4) * 0.35;
  return blend(blend(PLAIN, WORN, clear((edge - 0.5) * 1.1) * (0.35 + 0.65 * broad)), DAMP, clear(damp)).map((part) => part * (0.88 + 0.24 * patch)) as unknown as Tint;
}

/** Flat ground laid cell by cell, its colour at each corner. */
class Sheet {
  private readonly laid = new Laid();
  private readonly tones: number[] = [];

  /** from (west, north) to (east, south) at `high`, its picture where `pictured` says, darker by `shade` */
  lay(west: number, east: number, north: number, south: number, high: number, pictured: (x: number, z: number) => [number, number], shade: number): void {
    if (east - west < 0.02 || south - north < 0.02) return;
    const [across, down] = [Math.ceil((east - west) / BAY.cell), Math.ceil((south - north) / BAY.cell)];
    const up = new Vec3(0, 1, 0);
    let before: number[] = [];
    for (let row = 0; row <= down; row++) {
      const z = north + ((south - north) * row) / down;
      const line = Array.from({ length: across + 1 }, (_, k) => {
        const x = west + ((east - west) * k) / across;
        this.tones.push(...weathered(x, z).map((part) => part * shade));
        return this.laid.corner(new Vec3(x, high, z), up, ...pictured(x, z));
      });
      for (let k = 1; before.length && k < line.length; k++) this.laid.quad(before[k - 1], before[k], line[k], line[k - 1], up);
      before = line;
    }
  }

  put(parent: Node, material: CastleMats['recess']): void {
    const made = this.laid.geometry();
    made.setAttribute('color', new Attribute(new Float32Array(this.tones), 3));
    put(parent, made, material, 0, 0, 0).castShadow = false;
  }
}

/** A stretch of the walk cut where the hatch comes through it: what's left round the opening. */
function roundHatch(west: number, east: number, north: number, south: number): [number, number, number, number][] {
  const hole = { west: HATCH.x - HATCH.half, east: HATCH.x + HATCH.half, north: HATCH.z - HATCH.deep, south: HATCH.z + HATCH.deep };
  if (hole.east <= west || hole.west >= east || hole.south <= north || hole.north >= south) return [[west, east, north, south]];
  const [top, foot] = [Math.max(north, hole.north), Math.min(south, hole.south)];
  return [[west, east, north, top], [west, east, foot, south], [west, Math.max(west, hole.west), top, foot], [Math.min(east, hole.east), east, top, foot]];
}

/** The whole walk's flags, under `parent`, in the keep's own frame. */
export function roofFlags(parent: Node, mats: CastleMats): void {
  const rng = mulberry(7301);
  const flags = new Sheet(), bands = new Sheet();
  // (the wide north and south walks end to end, the two by the gables between them)
  const walks = [
    { along: 'x', from: -OUTER.x, to: OUTER.x, near: -OUTER.z, far: INNER.north },
    { along: 'x', from: -OUTER.x, to: OUTER.x, near: INNER.south, far: OUTER.z },
    { along: 'z', from: INNER.north, to: INNER.south, near: -OUTER.x, far: -INNER.x },
    { along: 'z', from: INNER.north, to: INNER.south, near: INNER.x, far: OUTER.x },
  ] as const;
  for (const { along, from, to, near, far } of walks) {
    const bays = Math.max(1, Math.floor((to - from) / BAY.least)), long = (to - from) / bays;
    // (a walk over five metres wide is two bays across)
    const lanes = far - near > 5 ? 2 : 1;
    const box = (a0: number, a1: number, b0: number, b1: number): [number, number, number, number] => (along === 'x' ? [a0, a1, b0, b1] : [b0, b1, a0, a1]);
    for (let bay = 0; bay < bays; bay++) {
      for (let lane = 0; lane < lanes; lane++) {
        const [offU, offV, turned] = [rng(), rng(), (bay + lane) % 2 === 1];
        const lie = turned ? (x: number, z: number): [number, number] => [z / PICTURED + offU, x / PICTURED + offV]
          : (x: number, z: number): [number, number] => [x / PICTURED + offU, -z / PICTURED + offV];
        const shade = 0.93 + rng() * 0.14;
        const [b0, b1] = [near + ((far - near) * lane) / lanes, near + ((far - near) * (lane + 1)) / lanes];
        for (const part of roundHatch(...box(from + bay * long, from + (bay + 1) * long, b0, b1))) flags.lay(...part, LIES.flags, lie, shade);
      }
      if (bay) banded(bands, box(from + bay * long - BAY.band / 2, from + bay * long + BAY.band / 2, near, far), along === 'z', rng);
    }
    if (lanes === 2) banded(bands, box(from, to, (near + far - BAY.band) / 2, (near + far + BAY.band) / 2), along === 'x', rng, 1);
  }
  // (and one along the head and the foot of each gable's walk, where it comes to the others)
  for (const side of [-1, 1]) {
    for (const z of [INNER.north, INNER.south]) {
      banded(bands, [Math.min(side * INNER.x, side * OUTER.x), Math.max(side * INNER.x, side * OUTER.x), z - BAY.band / 2, z + BAY.band / 2], true, rng, 2);
    }
  }
  flags.put(parent, mats.roofFlags);
  bands.put(parent, mats.recess);
}

/** A band of long stones over a joint of two bays, dark lines between them: `across` runs along x. One `crossing` another lies
 *  over it. */
function banded(bands: Sheet, [west, east, north, south]: [number, number, number, number], across: boolean, rng: () => number,
  crossing = 0): void {
  const [from, to] = across ? [west, east] : [north, south];
  let at = from;
  while (at < to) {
    const next = Math.min(to, at + 0.62 + rng() * 0.5);
    const end = to - next < 0.4 ? to : next;
    const [a, b] = [at + 0.012, end - 0.012];
    const off = rng();
    const lie = (x: number, z: number): [number, number] => [x * 0.6 + off, z * 0.6 + off];
    const stone: [number, number, number, number] = across ? [a, b, north, south] : [west, east, a, b];
    for (const part of roundHatch(...stone)) bands.lay(...part, LIES.band + crossing * LIES.over, lie, 0.58 + rng() * 0.16);
    at = end;
  }
}
