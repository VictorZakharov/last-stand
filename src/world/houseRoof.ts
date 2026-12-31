// A house's roof laid tile by tile over the cottage's two slopes (`COTTAGE`, which its room, its sight and
// `eavesClosed` read): the slabs that cast and are flown into, the tiles on them, the boards up its verges and along its
// eaves, its ridge, and the wall under each end. What else a house's roof carries (a gable, a tower) is its own file's.
import { Attribute, Color, Geometry, Outline, Vec3, type Mesh } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { mulberry } from '../util';
import { COTTAGE } from './villagePlan';
import { layTiles, ridgeTiles, type Blocks, type HouseMats, type Slope, type Tiling } from './houseKit';

/** What a roof is made of: its tiles, the boards' colour and the slabs' under the tiles; `keep` says which of the front
 *  slope's tiles are laid (`Tiling.keep`), and `seed` which stream they're drawn from. */
export interface RoofLook { tiling: Tiling; board: number; under: number; seed: number; keep?: (at: Vec3) => boolean }

/** How high the roof's face is over the ground at z out from the ridge, its plate at `h` and `rise` over it. */
export function roofFace(h: number, rise: number): (z: number) => number {
  const run = COTTAGE.d / 2 + COTTAGE.eave, lift = COTTAGE.slate / 2 / Math.cos(Math.atan2(rise, run));
  return (z) => h + rise * (1 - Math.abs(z) / run) + lift;
}

/** The roof over plate `h`, rising `rise`; its slabs returned. */
export function tiledRoof(b: Blocks, H: HouseMats, h: number, rise: number, look: RoofLook): Mesh[] {
  const { w, d, eave, slate } = COTTAGE, run = d / 2 + eave, slope = Math.hypot(run, rise), pitch = Math.atan2(rise, run);
  const X = w / 2 + eave, slabs: Mesh[] = [], ridge = roofFace(h, rise)(0);
  for (const s of [-1, 1]) {
    const slab = b.box(X * 2 + (s > 0 ? 0.02 : 0), slate, slope, 0, 0, 0, H.tiles, look.under);
    slab.position.set(0, h + rise / 2, s * run / 2);
    slab.rotation.x = s * pitch;
    slabs.push(slab);
    const tiles: Slope = {
      corner: new Vec3(-s * X, h, s * run).add(new Vec3(0, Math.cos(pitch), s * Math.sin(pitch)).multiplyScalar(slate / 2)),
      along: new Vec3(s, 0, 0), up: new Vec3(0, Math.sin(pitch), -s * Math.cos(pitch)), long: X * 2, deep: slope,
    };
    const keep = s > 0 ? look.keep : undefined;
    b.mesh(layTiles(tiles, { ...look.tiling, keep }, look.seed + s), H.tiles).castShadow = false;
    for (const side of [-1, 1]) {
      const verge = b.trim(0.07, 0.22, slope + 0.1, side * (X + 0.02 + s * 0.002), 0, 0, H.tiles, look.board);
      verge.position.y = h + rise / 2 - 0.01;
      verge.position.z = s * run / 2;
      verge.rotation.x = s * pitch;
    }
    b.trim(X * 2 - 0.05, 0.1, 0.05, 0, h - 0.07, s * (run - 0.06), H.tiles, look.board);
  }
  ridgeTiles(b, new Vec3(-X - 0.02, ridge, 0), new Vec3(X + 0.02, ridge, 0), H.tiles, look.tiling.tones, look.seed + 20);
  return slabs;
}

/** A flat outline through `points`. */
export function outlineOf(points: readonly (readonly [number, number])[]): Outline {
  const outline = new Outline();
  points.forEach(([x, y], k) => {
    if (k) outline.lineTo(x, y);
    else outline.moveTo(x, y);
  });
  return outline;
}

/** The wall under each end of the roof in `tone`; `dress` puts on it what's seen there, in the frame of the end's face. */
export function gableEnds(b: Blocks, H: HouseMats, h: number, rise: number, tone: number, dress: (end: Blocks, side: number) => void): void {
  const { w, d, eave } = COTTAGE, atWall = rise * eave / (d / 2 + eave), deep = d / 2 - 0.02;
  const wall = outlineOf([[-deep, 0], [deep, 0], [deep, atWall], [0, rise], [-deep, atWall], [-deep, 0]]);
  for (const s of [-1, 1]) {
    const mesh = b.mesh(shapes.extrude(wall, { depth: 0.1, bevelEnabled: false }).rotateY(Math.PI / 2), H.gable, tone);
    mesh.position.set(s * (w / 2 - 0.01) - 0.05, h, 0);
    // (the slopes over it cast for it)
    mesh.castShadow = false;
    dress(b.at(s * (w / 2 + 0.04), 0, 0, s * Math.PI / 2), s);
  }
}

/** A round roof: its eave's radius and its height (m), its tiles (`Tiling`, a tile's width at the eave). */
export interface ConeRoof { radius: number; high: number; tiling: Tiling }

/** A round roof's tiles as one geometry, its eave's middle at the origin: courses of fewer tiles as it narrows. */
export function layCone(roof: ConeRoof, seed: number): Geometry {
  const { radius, high, tiling } = roof, rng = mulberry(seed), slope = Math.hypot(radius, high), tone = new Color();
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], colours: number[] = [];
  const point = (angle: number, along: number, lift: number, shade: number, down: boolean): void => {
    const share = along / slope, sin = Math.sin(angle), cos = Math.cos(angle), out = high / slope, up = radius / slope;
    const r = radius * (1 - share) + lift * out;
    positions.push(sin * r, high * share + lift * up, cos * r);
    normals.push(...(down ? [sin * 0.5, -0.86, cos * 0.5] : [sin * out, up, cos * out]));
    uvs.push(angle * radius * 0.9, along * 0.9);
    colours.push(tone.r * shade, tone.g * shade, tone.b * shade);
  };
  const rows = Math.floor(slope / tiling.course);
  for (let row = 0; row < rows; row++) {
    const foot = row * tiling.course, top = Math.min(slope, foot + tiling.course * 1.12);
    const count = Math.max(6, Math.round(Math.PI * 2 * radius * (1 - foot / slope) / tiling.wide)), wide = Math.PI * 2 / count;
    for (let k = 0; k < count; k++) {
      const a = (k + (row % 2) / 2) * wide + 0.006, c = a + wide - 0.012, low = foot - rng() * 0.03;
      const lift = tiling.thick * (0.85 + rng() * 0.5), shade = 0.82 + rng() * 0.3;
      tone.set(tiling.tones[Math.floor(rng() * tiling.tones.length)]);
      const face: [number, number, number, number][] = [[a, low, lift, shade], [c, low, lift, shade], [c, top, 0.004, shade * 0.55], [a, top, 0.004, shade * 0.55]];
      for (const i of [0, 1, 2, 0, 2, 3]) point(...face[i], false);
      for (const [angle, out] of [[a, lift], [a, 0], [c, 0], [a, lift], [c, 0], [c, lift]]) point(angle, low, out, shade * 0.42, true);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  g.setAttribute('normal', new Attribute(new Float32Array(normals), 3));
  g.setAttribute('uv', new Attribute(new Float32Array(uvs), 2));
  g.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  return g;
}
