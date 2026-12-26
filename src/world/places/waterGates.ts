// Where the river comes in under the palisade and goes out again (from Kenneth: "need a better more thought out way of
// how river flows in and out of walls... for both ends"): a water gate at each, as a walled town had. A wall of cut
// stone across the bed with an arch the water runs through, an iron grate down through the water in it so nothing but
// fish comes in, a buttress footed in either bank, and the palisade's logs carried on over it on an oak sill.
import { Color, Node, Outline, Vec2, type Mesh } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { Blocks, tinted, type HouseMats } from '../houseKit';
import type { PlaceKit } from '../placeKit';
import { boulderGeo } from '../rockGeo';
import { weatheredStone } from '../stoneProps';
import { WATER_GATE, WATER_GATES, landHeight } from '../villageLand';

const { half, thick, top, pier } = WATER_GATE;
/** the arch: half its opening, where it springs and how high it rises over that; its ring of stones, out from the
 *  opening; and how deep its wall is footed (m) */
const ARCH = { half: 1.62, spring: 0.05, rise: 1.32, ring: 0.27 }, FOOT = -0.95;
/** the grate: how far apart its bars are and how thick (m) */
const BARS = { apart: 0.235, r: 0.021 };
const STONES = [0xa89f8c, 0x9b9484, 0xb1a894, 0x938d80, 0xa39a84];
const IRON = 0x3b3632, RUST = 0x5b4230;

const on = (a: number, out: number): Vec2 => {
  const nx = Math.cos(a) / ARCH.half, ny = Math.sin(a) / ARCH.rise, long = Math.hypot(nx, ny);
  return new Vec2(Math.cos(a) * ARCH.half + nx / long * out, ARCH.spring + Math.sin(a) * ARCH.rise + ny / long * out);
};
/** How far out from the middle the arch's opening (and `out` m round it) reaches at the height `y`; 0 over it. */
function openAt(y: number, out: number): number {
  const up = (y - ARCH.spring) / (ARCH.rise + out);
  return up <= 0 ? ARCH.half + out : up >= 1 ? 0 : (ARCH.half + out) * Math.sqrt(1 - up * up);
}

/** The wall: a core with the arch open through it, the arch's ring of wedges, courses of cut stone on both faces round
 *  it and a coping. Returns what a body and an arrow meet. */
function archedWall(b: Blocks, H: HouseMats, seed: number): Mesh[] {
  const rng = mulberry(seed), around = 22, outline = [new Vec2(-half, FOOT), new Vec2(-ARCH.half, FOOT)];
  for (let k = 0; k <= around; k++) outline.push(on(Math.PI * (1 - k / around), 0));
  outline.push(new Vec2(ARCH.half, FOOT), new Vec2(half, FOOT), new Vec2(half, top - 0.1), new Vec2(-half, top - 0.1));
  const core = b.mesh(shapes.extrude(new Outline(outline), { depth: thick - 0.12, bevelEnabled: false }).translate(0, 0, -(thick - 0.12) / 2), H.dressed, weatheredStone(0x7c7567, seed, 0.7));
  // (its ring stands a little proud, a keystone at its crown, dark with damp and weed where the water reaches)
  const wedges = 17;
  for (let k = 0; k < wedges; k++) {
    const key = k === (wedges - 1) / 2, a0 = Math.PI * (k + 0.03) / wedges, a1 = Math.PI * (k + 0.97) / wedges, mid = (a0 + a1) / 2, out = ARCH.ring + (key ? 0.07 : (k % 2) * 0.03);
    const deep = thick + (key ? 0.16 : 0.08), wedge = new Outline([on(a0, 0), on(a0, out), on(mid, out), on(a1, out), on(a1, 0), on(mid, 0)]);
    b.mesh(shapes.extrude(wedge, { depth: deep, bevelEnabled: false }).translate(0, 0, -deep / 2), H.dressed, damp(STONES[k % 5], seed + k));
  }
  // (the jambs under it, down into the bed)
  for (const s of [-1, 1]) for (let y = ARCH.spring, k = 0; y > FOOT; y -= 0.32, k++) {
    b.box(ARCH.ring + (k % 2) * 0.1, 0.31, thick + 0.08, s * (ARCH.half + (ARCH.ring + (k % 2) * 0.1) / 2), y - 0.315, 0, H.dressed, damp(STONES[(k + 2) % 5], seed + 40 + k));
  }
  const course = 0.262;
  for (const face of [-1, 1]) for (let y = -0.55, row = 0; y < top - 0.12; y += course, row++) {
    const high = Math.min(course, top - 0.1 - y) - 0.014, from = openAt(y + high * 0.72, ARCH.ring * 0.72);
    for (const s of [-1, 1]) {
      // (over the crown one run goes right across, laid from its left end)
      if (!from && s > 0) continue;
      let x = from ? from + 0.012 : -half;
      const end = half - 0.004;
      while (x < end - 0.06) {
        let wide = 0.34 + rng() * 0.3;
        if (end - x - wide < 0.2) wide = end - x;
        const cx = from ? s * (x + wide / 2) : x + wide / 2, proud = 0.075 + rng() * 0.022;
        const stone = b.trim(wide - 0.016, high, proud, cx, y, face * (thick / 2 - 0.06 + proud / 2), H.dressed, damp(STONES[Math.floor(rng() * 5)], seed + row * 31 + x * 7));
        stone.rotation.z = (rng() - 0.5) * 0.008;
        x += wide;
      }
    }
  }
  const caps: Mesh[] = [];
  for (let x = -half - 0.06, k = 0; x < half; k++) {
    const wide = Math.min(half + 0.06 - x, 0.6 + rng() * 0.25);
    caps.push(b.box(wide - 0.014, 0.12, thick + 0.2, x + wide / 2, top - 0.115, 0, H.dressed, weatheredStone(STONES[k % 5], seed + 90 + k, 0.35)));
    x += wide;
  }
  return [core, ...caps];
}

/** A stone's skin by the water: `weatheredStone`, dark and green up to a hand over the river. */
function damp(tone: number, seed: number): (x: number, y: number, z: number, into: Color) => Color {
  const dry = weatheredStone(tone, seed, 0.3);
  return (x, y, z, into) => dry(x, y + 1, z, into).multiplyScalar(0.94);
}

/** A buttress at either end: stepped in as it rises, footed in the bank, its head a flat slab the logs over it stand on. */
function buttress(b: Blocks, H: HouseMats, seed: number, floor: number): Mesh[] {
  const rng = mulberry(seed), met: Mesh[] = [];
  let y = Math.min(floor, 0) - 0.35;
  const head = pier.top - 0.24;
  for (let row = 0; y < head - 0.01; row++) {
    const course = 0.3 + rng() * 0.05, high = head - y - course < 0.22 ? head - y : course, wide = 0.86 - Math.max(0, y) * 0.07, deep = 1.24 - Math.max(0, y) * 0.17, split = 0.38 + rng() * 0.24;
    for (const [from, to] of [[0, split], [split, 1]]) for (const s of [-1, 1]) {
      const long = (to - from) * wide, d = deep / 2;
      met.push(b.box(long - 0.014, high - 0.014, d - 0.007, -wide / 2 + from * wide + long / 2, y, s * d / 2, H.dressed, weatheredStone(STONES[Math.floor(rng() * 5)], seed + row * 9 + s, y < 0.5 ? 0.7 : 0.35)));
    }
    y += high;
  }
  // (a post either side, where the palisade comes up to it: daylight showed between it and the next log)
  for (const x of [-0.5, 0.5]) b.mesh(shapes.cylinder(0.15, 0.16, pier.top - 0.1, 7).translate(x, pier.top / 2 - 0.05, 0), H.dressed, 0x3d2c20);
  // (two slabs stepped in, the lower one's edge cut back beneath: a pointed cap stood split by the logs)
  met.push(b.box(1, 0.12, 1.14, 0, y - 0.004, 0, H.dressed, weatheredStone(0xb1a894, seed + 77, 0.5)));
  met.push(b.box(0.9, 0.13, 1.02, 0, y + 0.11, 0, H.dressed, weatheredStone(0xa89f8c, seed + 78, 0.6)));
  return met;
}

/** The grate: square bars down into the bed, bound by two flats, each riveted where they cross. */
function grate(b: Blocks, H: HouseMats, seed: number): void {
  const rng = mulberry(seed), bars = Math.floor(ARCH.half / BARS.apart);
  const rust = (x: number, y: number, z: number, into: Color): Color => into.set(IRON).lerp(new Color(RUST), Math.min(1, Math.max(0, 0.75 - Math.abs(y + 0.1) * 0.9 + 0.25 * Math.sin(x * 31 + y * 17 + z))));
  for (let k = -bars; k <= bars; k++) {
    const x = k * BARS.apart, high = ARCH.spring + ARCH.rise * Math.sqrt(1 - (x / ARCH.half) ** 2) + 0.04;
    const bar = b.box(BARS.r * 2, high + 0.72, BARS.r * 2, x, -0.72, (rng() - 0.5) * 0.008, H.dressed, rust);
    bar.rotation.y = Math.PI / 4;
  }
  for (const y of [0.16, 0.78]) {
    const reach = openAt(y, 0) + 0.04;
    for (const s of [-1, 1]) b.trim(reach * 2, 0.062, 0.014, 0, y, s * 0.034, H.dressed, rust);
    for (let k = -bars; k <= bars; k++) {
      if (Math.abs(k * BARS.apart) > reach - 0.05) continue;
      for (const s of [-1, 1]) b.mesh(shapes.sphere(0.017, 6, 4).scale(1, 1, 0.6).translate(k * BARS.apart, y + 0.031, s * 0.044), H.dressed, 0x2c2825).castShadow = false;
    }
  }
}

export function build(kit: PlaceKit): void {
  const { M, scene, wall } = kit, H = M.house, all = new Node();
  all.name = 'water gates';
  all.userData.mergeApart = true;
  scene.add(all);
  WATER_GATES.forEach(({ x, z, way }, n) => {
    const g = new Node();
    g.position.set(x, 0, z);
    g.rotation.y = -Math.atan2(way[1], way[0]);
    all.add(g);
    const b = new Blocks(g), met = archedWall(b, H, 610 + n * 50);
    grate(b, H, 660 + n);
    for (const s of [-1, 1]) {
      const out = s * pier.out;
      met.push(...buttress(b.at(out, 0, 0), H, 700 + n * 10 + s, landHeight(x + way[0] * out, z + way[1] * out)));
    }
    // (the oak sill the logs stand on, in two lengths, strapped to the wall)
    for (const s of [-1, 1]) {
      met.push(b.box(half - 0.36, 0.16, 0.46, s * (half - 0.36) / 2, top - 0.01, 0, H.dressed, (px, py, pz, into) => into.set(0x5d452e).multiplyScalar(0.9 + 0.12 * Math.sin(pz * 60 + px * 2 + s))));
      for (const at of [0.3, 1.2, 2.05]) for (const face of [-1, 1]) b.trim(0.07, 0.42, 0.02, s * at, top - 0.26, face * 0.335, H.dressed, IRON);
    }
    rubble(b, H, 740 + n);
    g.updateMatrixWorld(true);
    for (const part of met) wall.add(part, true);
  });
}

/** Rough stones thrown in at the buttresses' feet, either side of the wall, against the water. */
function rubble(b: Blocks, H: HouseMats, seed: number): void {
  const rng = mulberry(seed);
  for (const s of [-1, 1]) for (const face of [-1, 1]) for (let k = 0; k < 6; k++) {
    const size = 0.15 + rng() * 0.17, stone = b.mesh(tinted(boulderGeo(17 + k * 13 + seed, 1, 2), weatheredStone(STONES[k % 5], seed + k, 0.8)), H.dressed);
    const out = 1.66 + rng() * 0.85;
    stone.position.set(s * out, Math.min(-0.02, -0.42 + (out - 1.5) * 0.45), face * (0.62 + rng() * 0.6));
    stone.scale.set(size * 1.3, size * 0.8, size);
    stone.rotation.y = rng() * 6.28;
  }
}
