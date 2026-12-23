// The ruins on the stone chamber's island, where the Trial is fought (game/trialFight.ts): a ring of broken columns
// round the Waking Stone, each tall enough to stand behind as the Deepstone Guardian's beam sweeps (entities/deepstone.ts
// stops it at the first thing taller than the beam, `propTopAt`), drums of the fallen ones lying by them, the five
// shrines the guardians kneel asleep in till they wake (the four Sentinels' and the Guardian's, larger), and what's left
// of those who came before: broken blades and split shields among the rubble. The columns, shrines and rubble share
// the chamber's dressed stone material. The carved rings glow faintly.
import { floats, type Geometry, Mesh, type Material, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { STONE } from '../../data/houses/trials';
import type { KeptOff } from './flags';
import { TRIAL_ARENA } from '../../data/sunkenTrials';
import { mulberry, TAU } from '../../util';
import { additive } from '../../core/effectGlow';
import { weatheredBoulder } from './boulders';
import { trialColumn } from './columns';
import { dressedBlock } from './dressed';
import { boxUVs } from '../rockGeo';
import { aged, baseLines, emblem, joinStone, type Moulding, moulded } from './orderStone';
import type { Obstacle } from '../../types';

/** a column: its radius, its height standing whole (m), and how much its broken top falls short at most */
const COLUMN = { round: 0.42, high: 3.6, broken: 1.1 };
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
/** the order's stone's tone down here (`aged`'s: a share of the dressed stone's colour), between the columns' pale
 *  flutes and the flags' grey */
const TONE = 0.46;
/** a stele's head: a cornice, then its four slopes up to a blunt point (m, at a Sentinel's size) */
const STELE_HEAD: Moulding = [[0, 0, 0.8], [0, 0.03, 0.6], [0.05, 0.08, 0.9], [0.06, 0.13, 1.06], [0.02, 0.16, 1.05], [-0.02, 0.17, 0.6], [-0.13, 0.44, 1.12]];
/** `g` mapped a metre to the picture's tile, as the dressed stone is */
const inMetres = (g: Geometry): Geometry => {
  boxUVs(g);
  return g;
};
/** the carved rings' cold glow (the guardians' light, faint: they're carvings, not lamps) */
const SHRINE_GLOW = 0x5fe8ff;

/** The ruins share the island's masonry. */
export interface RuinMaterials { stones: Material }

/** what the old arms are painted: rusted steel, its bare edge, bronze gone green, dead wood */
const ARMS = { steel: [0.3, 0.24, 0.2], edge: [0.62, 0.6, 0.58], bronze: [0.5, 0.36, 0.16], wood: [0.24, 0.15, 0.09] } as const;

/** A broken blade lying flat, and a split shield leaning on its boss, near (x, z). */
function oldArms(x: number, z: number, rng: () => number): Geometry[] {
  const turn = rng() * TAU, long = 0.55 + rng() * 0.3, open = TAU * (0.6 + rng() * 0.25), about = rng() * TAU;
  const painted = (g: Geometry, tint: readonly number[], seed: number): Geometry => {
    const flat = g.index ? g.toNonIndexed() : g, n = flat.attributes.position.count, c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.set(tint, i * 3);
    flat.computeVertexNormals();
    flat.setAttribute('color', floats(c, 3));
    return inMetres(aged(flat, { seed, moss: 0.15, foot: 0.01 }));
  };
  // (the blade: a ridge down its middle, snapped across; its guard, grip and pommel)
  const at = (g: Geometry): Geometry => g.rotateY(turn).translate(x, 0.045, z);
  const blade = shapes.cylinder(0.048, 0.056, long, 4).rotateX(Math.PI / 2).scale(1, 0.24, 1).translate(0, 0, -long / 2);
  const parts = [
    painted(at(blade), ARMS.edge, 3), painted(at(shapes.box(0.28, 0.035, 0.05).translate(0, 0, 0.02)), ARMS.bronze, 4),
    painted(at(shapes.cylinder(0.018, 0.02, 0.17, 7).rotateX(Math.PI / 2).translate(0, 0, 0.13)), ARMS.wood, 5),
    painted(at(shapes.sphere(0.034, 8, 6).translate(0, 0, 0.235)), ARMS.bronze, 6),
  ];
  // (the shield: boards, an iron rim round what's left of them, a boss)
  const lie = (g: Geometry): Geometry => g.rotateX(0.18).rotateY(about).translate(x + 0.6, 0.1, z - 0.4);
  parts.push(painted(lie(shapes.cylinder(0.35, 0.36, 0.035, 22, 1, false, 0, open)), ARMS.wood, 7),
    painted(lie(shapes.torus(0.355, 0.022, 6, 24, open).rotateX(Math.PI / 2).rotateY(Math.PI / 2 - open).scale(1, 1.1, 1)), ARMS.steel, 8),
    painted(lie(shapes.sphere(0.1, 12, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.75, 1).translate(0, 0.012, 0)), ARMS.bronze, 9));
  return parts;
}

/** The ruins built into `group`; what a body meets pushed onto `obstacles`. */
export function buildRuins(group: Node, M: RuinMaterials, obstacles: Obstacle[]): void {
  const rng = mulberry(7311);
  const stone: Geometry[] = [], arms: Geometry[] = [];
  let chip = 0;
  for (const a of TRIAL_ARENA.columns) {
    const x = STONE.x + Math.sin(a) * TRIAL_ARENA.columnReach, z = STONE.z + Math.cos(a) * TRIAL_ARENA.columnReach;
    const high = COLUMN.high - rng() * COLUMN.broken;
    // Keep the two fracture draws here so changing the carving never moves a drum or a shrine.
    const seed = Math.floor(rng() * 65536), fall = 0.38 + rng() * 0.42;
    stone.push(inMetres(moulded(0.86, 0.86, baseLines(0.235, 0.1), { seed: seed % 97, tone: TONE * 1.1, moss: 0.5, foot: 0.12 }))
      .rotateY(a).translate(x, 0, z));
    stone.push(trialColumn(COLUMN.round, high - 0.21, seed, 'broken', fall).translate(x, 0.21, z));
    obstacles.push({ x, z, r: COLUMN.round + 0.12, h: high - 0.3 });
    // (a drum of it fallen against its foot along the ring, toppled away from it, and chips of its break by it: lying
    // a stride off outward, a drum left a gap between it and its column a guardian walked into and stuck in, and
    // narrowed the way round outside the columns, which the Guardian walks)
    const out = a + (rng() < 0.5 ? 1 : -1) * Math.PI / 2 * (0.32 / TRIAL_ARENA.columnReach * 6), d = 0.95 + rng() * 0.2;
    const along = Math.atan2(Math.sin(out) * TRIAL_ARENA.columnReach - Math.sin(a) * TRIAL_ARENA.columnReach,
      Math.cos(out) * TRIAL_ARENA.columnReach - Math.cos(a) * TRIAL_ARENA.columnReach);
    const fx = x + Math.sin(along) * d, fz = z + Math.cos(along) * d;
    const turn = along + Math.PI / 2 + (rng() - 0.5) * 0.4, long = 0.7 + rng() * 0.4;
    stone.push(trialColumn(COLUMN.round * 0.95, long, seed + 1, 'drum', 0.17)
      .translate(0, -long / 2, 0).rotateZ(Math.PI / 2).rotateY(turn).translate(fx, COLUMN.round * 0.9, fz));
    obstacles.push({ x: fx, z: fz, r: 0.55, h: COLUMN.round * 1.8 });
    for (let k = 0; k < 3; k++) {
      const b = rng() * TAU, r = 0.6 + rng() * 0.5;
      stone.push(weatheredBoulder(7400 + chip++, 0.1 + rng() * 0.14, rng() * TAU, k)
        .translate(x + Math.sin(b) * r, 0.04, z + Math.cos(b) * r));
    }
  }
  // (the shrines the guardians kneel in, facing the stone: the Sentinels' and the Guardian's behind the stone)
  const glyphs: Geometry[] = [];
  TRIAL_ARENA.sentinels.forEach((a, i) => shrine(a, TRIAL_ARENA.sentinelReach, 1, 8100 + i * 40, stone, glyphs, obstacles, rng));
  shrine(TRIAL_ARENA.deepstone, TRIAL_ARENA.deepstoneReach, DEEPSTONE_SHRINE, 8300, stone, glyphs, obstacles, rng);
  // (old arms of those who came before, among the columns)
  for (const a of TRIAL_ARENA.columns) {
    const r = TRIAL_ARENA.columnReach - 1.6 - rng() * 1.2, b = a + 0.45;
    arms.push(...oldArms(STONE.x + Math.sin(b) * r, STONE.z + Math.cos(b) * r, rng));
  }
  const parts: [Geometry[], Material, string, boolean][] = [
    [stone, M.stones, 'trial masonry', true],
    [arms, M.stones, 'trial old arms', false],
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
    out.push(dressedBlock(seed + n, long, high, S.curbDeep * k, 0.6, 1.35 + rng() * 0.3)
      .rotateY(b + (rng() - 0.5) * 0.04)
      .translate(cx + Math.sin(b) * ring, high / 2 - 0.02, cz + Math.cos(b) * ring));
  }
  // (its floor: one slab, its top a hair over the island's, the carved rings whole on it: on four flags the rings ran
  // across their joints, Kenneth's round 17, `lab runes`)
  const flag = (ring - S.curbDeep * k * 0.5) * 0.98;
  for (let n = 0; n < 4; n++) rng();
  out.push(dressedBlock(seed + 10, flag * 2 - 0.03, 0.08, flag * 2 - 0.03, 0.4, 1.2)
    .rotateY(a).translate(cx, S.flags - 0.04, cz));
  glyphs.push(shapes.ring(S.glyph.floor * k - 0.035, S.glyph.floor * k, 48).rotateX(-Math.PI / 2)
    .translate(cx, S.flags + 0.004, cz));
  glyphs.push(shapes.ring(S.glyph.floor * k * 0.62 - 0.02, S.glyph.floor * k * 0.62, 48).rotateX(-Math.PI / 2)
    .translate(cx, S.flags + 0.004, cz));
  // (the stele behind it, on a moulded base under a cornice and a pointed head, the order's mark over its ring)
  const st = S.stele, [tx, tz] = at(0, st.out * k), high = st.high * k, w0 = st.wide * k, d0 = st.deep * k;
  const look = { seed: seed + 20, tone: TONE, moss: 0.5, foot: 0.3 };
  out.push(dressedBlock(seed + 20, w0, high, d0, 0.3, 1.75, undefined, 0.02).rotateY(a).translate(tx, high / 2 - 0.05, tz));
  const head = w0 * 0.71;
  out.push(inMetres(joinStone([
    moulded(w0, d0, baseLines(0.26 * k, 0.1 * k), look),
    moulded(w0, d0, STELE_HEAD.map(([o, y, shade]) => [o * k, y * k, shade ?? 1] as const), { ...look, seed: seed + 21, foot: 0.01 })
      .translate(0, high - 0.06, 0),
    emblem(0.09 * k, TONE * 1.7).rotateY(Math.PI).translate(0, high * 0.9, -d0 / 2 + 0.004),
  ])).rotateY(a).translate(tx, 0, tz));
  const face = st.out * k - st.deep * k / 2 - 0.001;
  glyphs.push(shapes.ring(S.glyph.face * k - 0.025 * k, S.glyph.face * k, 40).rotateY(a + Math.PI)
    .translate(...withY(at(0, face), high * 0.68)));
  glyphs.push(shapes.ring(0, S.glyph.face * k * 0.3, 20).rotateY(a + Math.PI).translate(...withY(at(0, face), high * 0.68)));
  obstacles.push({ x: tx, z: tz, r: st.wide * k * 0.55, h: high + head * 0.5 });
  // (a broken post either side, the shorter's top lying at its foot)
  S.posts.high.forEach((h0, n) => {
    const side = n ? -1 : 1, [px, pz] = at(side * S.posts.aside * k, S.posts.out * k), h = h0 * k, w = 0.34 * k;
    out.push(trialColumn(w * 0.52, h, seed + 30 + n, 'post', w * (0.4 + rng() * 0.32))
      .rotateZ((rng() - 0.5) * 0.06).rotateY(a).translate(px, -0.02, pz));
    obstacles.push({ x: px, z: pz, r: w * 0.75, h });
    if (n) {
      const [lx, lz] = at(side * (S.posts.aside + 0.55) * k, S.posts.out * k + 0.3 * k);
      out.push(trialColumn(w * 0.5, 0.5 * k, seed + 35, 'postDrum', w * 0.4).translate(0, -0.25 * k, 0)
        .rotateX(Math.PI / 2 - 0.12).rotateY(a + 0.7)
        .translate(lx, w / 2 - 0.03, lz));
    }
  });
}

const withY = ([x, z]: [number, number], y: number): [number, number, number] => [x, y, z];
