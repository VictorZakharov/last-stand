// The ruins on the stone chamber's island, where the Trial is fought (game/trialFight.ts): a ring of broken columns
// round the Waking Stone, each tall enough to stand behind as the Deepstone Guardian's beam sweeps (entities/deepstone.ts
// stops it at the first thing taller than the beam, `propTopAt`), drums of the fallen ones lying by them, the four
// shrines the guardians kneel asleep in till they wake (the four Sentinels' and the Guardian's, larger), and what's left
// of those who came before: broken blades and split shields among the rubble. The columns are the chamber's loose grey
// stone; the shrines its dressed stone (`dressedBlock`), the rubble its boulders', both merged in the boulders'
// material; the old iron its lanterns'; each shrine's carved rings a faint cold glow. What a body meets is returned as
// obstacles.
import { type Geometry, Mesh, type Material, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { STONE } from '../../data/houses/trials';
import type { KeptOff } from './flags';
import { TRIAL_ARENA } from '../../data/trials';
import { mulberry, TAU } from '../../util';
import { additive } from '../../core/materials';
import { weatheredBoulder } from './boulders';
import { dressedBlock } from './dressed';
import type { Obstacle } from '../../types';

/** a column: its radius, its height standing whole (m), and how much its broken top falls short at most */
const COLUMN = { round: 0.42, high: 3.6, broken: 1.1, sides: 14 };
/** a guardian's shrine at a Sentinel's size (the Guardian's `DEEPSTONE_SHRINE` times it): the octagon of coping round the
 *  floor it kneels on (its reach to a side's middle, its blocks' height and depth), the flags of that floor (their top
 *  over the island's, a hair: the guardian kneels on them), the stele behind it (how far out, wide, tall, deep), the
 *  broken posts either side (how far aside and out, their heights) and the carved ring on the floor and the stele */
const SHRINE = {
  ring: 1.3, curb: 0.13, curbDeep: 0.34, flags: 0.025,
  stele: { out: 1.75, wide: 0.78, high: 2.1, deep: 0.32 },
  posts: { aside: 1.55, out: 0.55, high: [1.25, 0.75] },
  glyph: { floor: 0.78, face: 0.24 },
} as const;
const DEEPSTONE_SHRINE = 1.8;
/** the carved rings' cold glow (the guardians' light, faint: they're carvings, not lamps) */
const SHRINE_GLOW = 0x5fe8ff;

/** The materials the ruins are made of: the loose stone, the boulders' and the old iron. */
export interface RuinMaterials { loose: Material; stones: Material; iron: Material }

/** A broken column standing at (x, z): fluted by its many sides, its top snapped off along a jagged line. */
function brokenColumn(x: number, z: number, high: number, rng: () => number): Geometry {
  const g = shapes.cylinder(COLUMN.round * 0.92, COLUMN.round, high, COLUMN.sides, 6);
  const p = g.attributes.position, tilt = rng() * TAU, snap = 0.25 + rng() * 0.35;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    // (its top's ring and cap brought down by the same jag, so the break stays closed)
    if (y > high / 2 - 0.01) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const radial = Math.hypot(p.getX(i), p.getZ(i)) / COLUMN.round;
      p.setY(i, y - snap * radial * (0.5 + 0.5 * Math.sin(a * 2 + tilt)) - 0.08 * Math.sin(a * 5 + tilt));
    }
  }
  g.computeVertexNormals();
  // (its base, a square block a little wider)
  const base = shapes.box(COLUMN.round * 2.5, 0.28, COLUMN.round * 2.5).translate(0, -high / 2 + 0.14, 0);
  return mergeGeometries([g, base]).translate(x, high / 2, z);
}

/** A fallen drum lying on its side at (x, z), turned `turn` about y. */
function fallenDrum(x: number, z: number, turn: number, long: number): Geometry {
  return shapes.cylinder(COLUMN.round * 0.95, COLUMN.round * 0.95, long, COLUMN.sides, 1)
    .rotateZ(Math.PI / 2).rotateY(turn).translate(x, COLUMN.round * 0.9, z);
}

/** A broken blade lying flat, and a split shield face down, near (x, z). */
function oldArms(x: number, z: number, rng: () => number): Geometry[] {
  const turn = rng() * TAU;
  const blade = shapes.box(0.07, 0.02, 0.55 + rng() * 0.3).rotateY(turn).translate(x, 0.02, z);
  const hilt = shapes.box(0.26, 0.04, 0.05).rotateY(turn).translate(x + Math.sin(turn) * 0.3, 0.03, z + Math.cos(turn) * 0.3);
  const shield = shapes.cylinder(0.36, 0.36, 0.05, 12, 1, false, 0, TAU * (0.6 + rng() * 0.25))
    .rotateX(0.18).rotateY(rng() * TAU).translate(x + 0.6, 0.06, z - 0.4);
  return [blade, hilt, shield];
}

/** The ruins built into `group`; what a body meets pushed onto `obstacles`. */
export function buildRuins(group: Node, M: RuinMaterials, obstacles: Obstacle[]): void {
  const rng = mulberry(7311);
  const stone: Geometry[] = [], rubble: Geometry[] = [], iron: Geometry[] = [];
  for (const a of TRIAL_ARENA.columns) {
    const x = STONE.x + Math.sin(a) * TRIAL_ARENA.columnReach, z = STONE.z + Math.cos(a) * TRIAL_ARENA.columnReach;
    const high = COLUMN.high - rng() * COLUMN.broken;
    stone.push(brokenColumn(x, z, high, rng));
    obstacles.push({ x, z, r: COLUMN.round + 0.12, h: high - 0.3 });
    // (a drum of it fallen against its foot along the ring, toppled away from it, and chips of its break by it: lying
    // a stride off outward, a drum left a gap between it and its column a guardian walked into and stuck in, and
    // narrowed the way round outside the columns, which the Guardian walks)
    const out = a + (rng() < 0.5 ? 1 : -1) * Math.PI / 2 * (0.32 / TRIAL_ARENA.columnReach * 6), d = 0.95 + rng() * 0.2;
    const along = Math.atan2(Math.sin(out) * TRIAL_ARENA.columnReach - Math.sin(a) * TRIAL_ARENA.columnReach,
      Math.cos(out) * TRIAL_ARENA.columnReach - Math.cos(a) * TRIAL_ARENA.columnReach);
    const fx = x + Math.sin(along) * d, fz = z + Math.cos(along) * d;
    stone.push(fallenDrum(fx, fz, along + Math.PI / 2 + (rng() - 0.5) * 0.4, 0.7 + rng() * 0.4));
    obstacles.push({ x: fx, z: fz, r: 0.55, h: COLUMN.round * 1.8 });
    for (let k = 0; k < 3; k++) {
      const b = rng() * TAU, r = 0.6 + rng() * 0.5;
      rubble.push(weatheredBoulder(7400 + rubble.length, 0.1 + rng() * 0.14, rng() * TAU, k)
        .translate(x + Math.sin(b) * r, 0.04, z + Math.cos(b) * r));
    }
  }
  // (the shrines the guardians kneel in, facing the stone: the Sentinels' and the Guardian's behind the stone)
  const dressed: Geometry[] = [], glyphs: Geometry[] = [];
  TRIAL_ARENA.sentinels.forEach((a, i) => shrine(a, TRIAL_ARENA.sentinelReach, 1, 8100 + i * 40, dressed, glyphs, obstacles, rng));
  shrine(TRIAL_ARENA.deepstone, TRIAL_ARENA.deepstoneReach, DEEPSTONE_SHRINE, 8300, dressed, glyphs, obstacles, rng);
  rubble.push(...dressed);
  // (old arms of those who came before, among the columns)
  for (const a of TRIAL_ARENA.columns) {
    const r = TRIAL_ARENA.columnReach - 1.6 - rng() * 1.2, b = a + 0.45;
    iron.push(...oldArms(STONE.x + Math.sin(b) * r, STONE.z + Math.cos(b) * r, rng));
  }
  const parts: [Geometry[], Material, string, boolean][] = [
    [stone, M.loose, 'trial columns', true],
    [rubble, M.stones, 'trial rubble', true],
    [iron, M.iron, 'trial old arms', false],
  ];
  for (const [list, material, name, casts] of parts) {
    const mesh = new Mesh(mergeGeometries(list), material);
    mesh.name = name;
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  const carved = new Mesh(mergeGeometries(glyphs), additive(SHRINE_GLOW, 0.9, 0.3));
  carved.name = 'trial shrine glyphs';
  // (kept a mesh of its own, for `lab runes` to read each against the stone under it)
  carved.userData.noMerge = carved.userData.runesOnStone = true;
  group.add(carved);
}

/** Where each shrine's floor lies, for the island's flags to keep off it (`brokenFlags`). */
export function shrineFloors(): KeptOff[] {
  const floor = (a: number, reach: number, k: number): KeptOff => ({
    x: STONE.x + Math.sin(a) * reach, z: STONE.z + Math.cos(a) * reach,
    r: (SHRINE.ring / Math.cos(Math.PI / 8) + SHRINE.curbDeep * 0.5) * k,
  });
  return [...TRIAL_ARENA.sentinels.map((a) => floor(a, TRIAL_ARENA.sentinelReach, 1)),
    floor(TRIAL_ARENA.deepstone, TRIAL_ARENA.deepstoneReach, DEEPSTONE_SHRINE)];
}

/**
 * A guardian's shrine at angle `a` and `reach` from the stone, `k` times a Sentinel's: an octagon of worn coping round a
 * floor of four flags it kneels on, a carved ring sunk in the floor; behind it, outward, a stele with a pointed head and
 * a carved ring on its face toward the stone; a broken post either side, one shorter, its top fallen by it.
 */
function shrine(a: number, reach: number, k: number, seed: number, out: Geometry[], glyphs: Geometry[],
  obstacles: Obstacle[], rng: () => number): void {
  const S = SHRINE, ox = Math.sin(a), oz = Math.cos(a), sx = Math.cos(a), sz = -Math.sin(a);
  const cx = STONE.x + ox * reach, cz = STONE.z + oz * reach;
  /** a point `side` m aside and `away` m out from its middle */
  const at = (side: number, away: number): [number, number] => [cx + sx * side + ox * away, cz + sz * side + oz * away];
  // (the coping: eight blocks round its floor, one in four worn lower or a little out of line; each laid along its
  // side of the octagon: turned a quarter more, they lay out along their radii like spokes, across the floor and its
  // carved ring, `lab runes`)
  const ring = S.ring * k, long = 2 * ring * Math.tan(Math.PI / 8) + S.curbDeep * k * 0.8;
  for (let n = 0; n < 8; n++) {
    const b = a + (n / 8) * TAU, sunk = rng() < 0.25 ? 0.5 + rng() * 0.3 : 1, high = S.curb * k * sunk;
    out.push(dressedBlock(seed + n, long, high, S.curbDeep * k, 0.8, 0.85 + rng() * 0.2)
      .rotateY(b + (rng() - 0.5) * 0.04)
      .translate(cx + Math.sin(b) * ring, high / 2 - 0.02, cz + Math.cos(b) * ring));
  }
  // (its floor: one slab, its top a hair over the island's, the carved rings whole on it: on four flags the rings ran
  // across their joints, Kenneth's round 17, `lab runes`)
  const flag = (ring - S.curbDeep * k * 0.5) * 0.98;
  for (let n = 0; n < 4; n++) rng();
  out.push(dressedBlock(seed + 10, flag * 2 - 0.03, 0.08, flag * 2 - 0.03, 0.6, 0.85)
    .rotateY(a).translate(cx, S.flags - 0.04, cz));
  glyphs.push(shapes.ring(S.glyph.floor * k - 0.035, S.glyph.floor * k, 48).rotateX(-Math.PI / 2)
    .translate(cx, S.flags + 0.004, cz));
  glyphs.push(shapes.ring(S.glyph.floor * k * 0.62 - 0.02, S.glyph.floor * k * 0.62, 48).rotateX(-Math.PI / 2)
    .translate(cx, S.flags + 0.004, cz));
  // (the stele behind it, its head a block turned on its corner: a point)
  const st = S.stele, [tx, tz] = at(0, st.out * k), high = st.high * k;
  out.push(dressedBlock(seed + 20, st.wide * k, high, st.deep * k, 0.55, 0.95).rotateY(a).translate(tx, high / 2 - 0.05, tz));
  const head = st.wide * k * 0.71;
  out.push(dressedBlock(seed + 21, head, head, st.deep * k * 0.96, 0.55, 0.95)
    .rotateZ(Math.PI / 4).rotateY(a).translate(tx, high - 0.05, tz));
  const face = st.out * k - st.deep * k / 2 - 0.001;
  glyphs.push(shapes.ring(S.glyph.face * k - 0.025 * k, S.glyph.face * k, 40).rotateY(a + Math.PI)
    .translate(...withY(at(0, face), high * 0.68)));
  glyphs.push(shapes.ring(0, S.glyph.face * k * 0.3, 20).rotateY(a + Math.PI).translate(...withY(at(0, face), high * 0.68)));
  obstacles.push({ x: tx, z: tz, r: st.wide * k * 0.55, h: high + head * 0.5 });
  // (a broken post either side, the shorter's top lying at its foot)
  S.posts.high.forEach((h0, n) => {
    const side = n ? -1 : 1, [px, pz] = at(side * S.posts.aside * k, S.posts.out * k), h = h0 * k, w = 0.34 * k;
    out.push(dressedBlock(seed + 30 + n, w, h, w, 0.9, 0.9 + rng() * 0.1).rotateZ((rng() - 0.5) * 0.06).rotateY(a)
      .translate(px, h / 2 - 0.04, pz));
    obstacles.push({ x: px, z: pz, r: w * 0.75, h });
    if (n) {
      const [lx, lz] = at(side * (S.posts.aside + 0.55) * k, S.posts.out * k + 0.3 * k);
      out.push(dressedBlock(seed + 35, w, 0.5 * k, w, 1, 0.85).rotateX(Math.PI / 2 - 0.12).rotateY(a + 0.7)
        .translate(lx, w / 2 - 0.03, lz));
    }
  });
}

const withY = ([x, z]: [number, number], y: number): [number, number, number] => [x, y, z];
