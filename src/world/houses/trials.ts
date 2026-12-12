// The stone chamber under the ruins (data/houses/trials.ts: its size, its way up, the Waking Stone's object): an island
// of rock standing in a vast dark cavern, its broken rim dropping sheer to water glinting far below, crevices cut down its
// cliffs, the cavern's walls far off and broken, its roof lost high in the dark and hung with stalactites and crystal
// (world/trials/cavern.ts, its shape world/trials/shape.ts); its floor old flagstones, broken (world/trials/flags.ts);
// at its middle the Waking Stone floating over its carved altar in a shaft of light (world/trials/stone.ts); he comes in
// down a narrow twisting tunnel from the old stair he came down (world/trials/tunnel.ts). A body is kept
// inside a guard short of the rim, never shown, low broken stones along the rim itself, so the drop stays plain beside
// him and he can't step off it. Lit as every room is, as a biome: 10 point lights, two casting the still shadows (the
// shaft's from high over the stone, and the way up's); the crystals among the rocks, a lantern on the rim, the lantern
// at the tunnel's bend and the stone's own glow are the rest. Found by world/houses.ts with every other house's room in this folder.
import { type Geometry, DoubleSide, LitMaterial, Mesh, Node, PointLight, UnlitMaterial, Color, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { type RoomId } from '../../data/houses';
import { STONE } from '../../data/houses/trials';
import { CHAMBER } from '../../data/trials';
import { granite, limestone, pbrMaterialMaps } from '../../core/textures';
import { nearGlow } from '../../core/materials';
import { particles, col } from '../../fx/particles';
import { mulberry, rand, TAU } from '../../util';
import { chamberNow, CHAMBER_WAKE, lookChamber, readyWake } from '../trials/chamberWake';
import { liftScene } from '../../core/renderer';
import { STONE_WAKE } from '../trials/stone';
import { G } from '../../state';
import { holdZoom } from '../../core/renderer';
import { HOUSES } from '../../data/houses';
import { staticShadow, type BiomeLook, type Updater } from '../props';
import { CRYPT_ENV } from '../crypt';
import { Wall } from '../wall';
import { keepApart, mergeRoom, type Room } from '../rooms';
import { buildCavern } from '../trials/cavern';
import { crystalCluster, crystalMaterial, crystalTip, growingFrom, growsOn, type Blocked, type CrystalParts }
  from '../trials/crystals';
import { bracket, lantern } from '../trials/lantern';
import { dressedBlock } from '../trials/dressed';
import { buildPortal } from '../trials/portal';
import { buildTunnel, eyeInTunnel, inTunnel } from '../trials/tunnel';
import { anyTurn, boulderSize, rockSpire, weatheredBoulder } from '../trials/boulders';
import { brokenFlags } from '../trials/flags';
import { floorOf, setDown } from '../trials/floorUnder';
import { buildStone, PEDESTAL } from '../trials/stone';
import { buildRuins, shrineFloors } from '../trials/ruins';
import { ease, frontOf, guardReach, islandReach, keptClear, MOUTH, ROOF, TUNNEL, tunnelWalk } from '../trials/shape';

/** A stalagmite to set down: its seed, foot (m), height (m), turn about y (rad) and where it stands. */
interface Spire { seed: number; thick: number; high: number; turn: number; x: number; z: number }
/** A stalagmite set down: its geometry, and how far its foot reaches from where it stands (m). */
interface SpireSet extends Spire { geometry: Geometry; reach: number }

/** The island's merged rock and its pieces, as built (dev builds alone): `lab trials` tests every spire against it. */
export const TRIALS_ROCK: { geometry: Geometry | null; pieces: { spire: boolean; from: number; count: number }[] } = {
  geometry: null,
  pieces: [],
};

/** Each island's loose rock as laid, before it's merged (dev builds alone): `lab trialrocks` reads each piece's foot
 *  against the floor as drawn. In the island's room's space. */
export const ROCKS_LAID: Partial<Record<RoomId, { rocks: Geometry[]; chips: Geometry[] }>> = {};

/** the top view's zoom held in the tunnel: close, the passage filling the view */
const TUNNEL_ZOOM = { least: 0.6, most: 0.8 } as const;
/** the kerb round the floor's edge: how far out past the guard (m), a block's length, height and depth (m), and the
 *  share missing (the reach it's laid at is the island's, `IslandOpts.kerbAt`) */
const KERB = { out: 0.3, long: 1.1, high: 0.32, deep: 0.42, missing: 0.1 } as const;
/** the frame's light while the chamber sleeps and no cutscene plays (`liftScene`: round 22, "darker while dormant") */
const DORMANT_LIGHT = 0.7;
/** the tunnel's bend lantern's light: its strength and reach (m) */
const TUNNEL_LANTERN = { strength: 20, reach: 12 } as const;
/** the chamber as the eye over the tunnel sees it (`TUNNEL_SPACES`): opened out from where the mouth first lies before
 *  him down the steps (z, their head) to past their middle, eased to what's wanted at this share a second */
const REVEAL = { from: TUNNEL.stairs[1] - 0.1, to: TUNNEL.stairs[0] + 1.4, rate: 1.6 } as const;
/** the veil over the chamber while it's dark from above: its lid's height (m: over all of the island's that stands
 *  near the mouth), how far out it reaches round (m), and its front's line (z: the mouth's, the tunnel's steps behind
 *  it) */
const VEIL = { high: 9, far: 70, front: TUNNEL.mouth - 0.1 } as const;
/** how far up the tunnel from its mouth the eye over it must stand to see the portal (m): beside it, its jambs hide him */
const PORTAL_BEHIND = 2.5;
/** the cavern's slices over the tunnel (`rock n`, its way round): left out while the eye is over the tunnel, the caps
 *  standing for their rock (shown, the tunnel was hidden inside them from over the chamber) */
const OVER_TUNNEL: readonly string[] = ['rock 15', 'rock 0', 'rock 1'];

/**
 * What each place along the way in sees, from above (the eye over the tunnel, its roof cut away): the system Kenneth
 * asked for ("Everything should become visible, for what you are meant to see of course... Figure a system to make it
 * all work, seamlessly"). Over the shoulder and through the eyes the camera is kept in the passage (the room's camera
 * wall, the tunnel's bounds) and the rock hides what it hides; from above every place but the tunnel's own is dark, and
 * what a place opens onto is shown: the chamber from the steps and the mouth, as he comes down to it.
 */
export const TUNNEL_SPACES = [
  { name: 'the stair up', opens: 'the mist up the stair, the west leg' },
  { name: 'the west leg', opens: 'the stair up, the bend' },
  { name: 'the bend', opens: 'the west leg, the steps' },
  { name: 'the steps', opens: 'the bend, the mouth, the chamber (from their head, eased in down them)' },
  { name: 'the mouth', opens: 'the steps, the chamber' },
] as const;

/** How much of the chamber the hero at (x, z) in the tunnel sees through its mouth, 0 to 1: none round the bend and
 *  beyond, all of it past the steps' middle. */
export function chamberSeenFrom(x: number, z: number): number {
  if (x < -TUNNEL.half - 0.5) return 0;
  return 1 - ease(REVEAL.to, REVEAL.from, z);
}

/** The veil over the chamber, from above (its lid) and from the tunnel's side (its front), in the room's black. */
function chamberVeil(): Mesh {
  const lid = shapes.plane(VEIL.far * 2, VEIL.far, 1, 1).rotateX(-Math.PI / 2)
    .translate(0, VEIL.high, VEIL.front - VEIL.far / 2);
  const front = shapes.plane(VEIL.far * 2, VEIL.high + 70, 1, 1).translate(0, (VEIL.high - 70) / 2, VEIL.front);
  const veil = new Mesh(mergeGeometries([lid, front]), new UnlitMaterial({
    color: new Color(LOOK.background as number), transparent: true, opacity: 1, depthWrite: false, side: DoubleSide,
  }));
  veil.name = 'chamber veil';
  veil.userData.noBake = true;
  veil.userData.noMerge = true;
  return veil;
}

/** the least gap between a stalagmite's foot and any rock laid before it (m) */
const SPIRE_GAP = 0.08;
/** the ways between the island's rocks (Kenneth's round 16: "make sure you can go around the rocks, and there are more
 *  obvious ways to get around, currently its like it seems like you got through there, but the rocks block it,
 *  shuffle them a bit, more around the edges"): two rocks a body is kept off stand either heaped against each other
 *  or a clear way apart (m, between their footprints), and the rocks out on the island stand from `from` to `to` of the
 *  way out to the guard */
const WAYS = { clear: 1.5, heaped: 0.05, from: 0.6, to: 0.95 } as const;
/** a rock's footprint as drawn: its points under this height (m) */
const FOOT_HIGH = 0.45;

/** A rock a body is kept off: its middle and its footprint's reach (m). */
interface Kept { x: number; z: number; r: number }

/** Whether a rock reaching `r` at (x, z) leaves a narrow way beside any kept: closer than `WAYS.clear` and not heaped
 *  against it. */
function narrows(kept: Kept[], x: number, z: number, r: number): boolean {
  return kept.some((k) => {
    const gap = Math.hypot(k.x - x, k.z - z) - k.r - r;
    return gap > WAYS.heaped && gap < WAYS.clear;
  });
}
/** the spots a stalagmite tries in turn, off where it was drawn (m, rad about y): its own, then round the compass */
const SPIRE_STEPS: readonly [number, number][] = [[0, 0], ...[1.2, 2.4].flatMap((step) =>
  Array.from({ length: 8 }, (_, k): [number, number] => [step, (k / 8) * TAU]))];

/** How far `g`'s points under `below` (m) reach from (x, z) across the floor. */
function footOf(g: Geometry, x: number, z: number, below: number): number {
  const p = g.attributes.position;
  let reach = 0;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < below) reach = Math.max(reach, Math.hypot(p.getX(i) - x, p.getZ(i) - z));
  }
  return reach;
}

/** The stalagmites that stand clear of every rock in `rocks` and of each other, each set down: a spire is built,
 *  and left out where its foot's reach comes within `SPIRE_GAP` of a rock's points at its height. Round 7's were
 *  placed among the boulders by their middles alone, and one stood up through a boulder's back (Kenneth). */
function spiresClear(spires: Spire[], rocks: Geometry[], kept: Kept[]): SpireSet[] {
  const set: SpireSet[] = [];
  const boxes = rocks.map((g) => {
    g.computeBoundingBox();
    return g.boundingBox!;
  });
  /** Whether a foot reaching `reach` at (x, z) meets a rock or a spire set down, or leaves the island's clear floor. */
  const blocked = (x: number, z: number, reach: number, high: number): boolean => {
    const a = Math.atan2(x, z);
    if (keptClear(x, z, 1.2) || frontOf(a) > 0.5 || Math.hypot(x, z) > guardReach(a) - 1.2 - reach) return true;
    const near = (bx: number, bz: number, room: number) => Math.hypot(bx - x, bz - z) < reach + room;
    const hits = boxes.some((b, i) => {
      const room = Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2 + SPIRE_GAP;
      if (!near((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, room)) return false;
      return pointsWithin(rocks[i], x, z, reach + SPIRE_GAP, high);
    });
    return hits || set.some((o) => near(o.x, o.z, o.reach + SPIRE_GAP + WAYS.clear))
      || kept.some((k) => Math.hypot(k.x - x, k.z - z) - k.r - reach < WAYS.clear);
  };
  for (const spire of spires) {
    const shape = rockSpire(spire.seed, spire.thick, spire.high).rotateY(spire.turn);
    const reach = footOf(shape, 0, 0, spire.high);
    // (where it was drawn, else a step or two off it round the compass, the first spot clear: dropped, round 8's
    // first try left 2 of the island's 5)
    const spot = SPIRE_STEPS.map(([step, way]) => [spire.x + Math.sin(way) * step, spire.z + Math.cos(way) * step])
      .find(([x, z]) => !blocked(x, z, reach, spire.high));
    if (!spot) continue;
    const [x, z] = spot;
    set.push({ ...spire, x, z, geometry: shape.translate(x, -0.05, z), reach });
  }
  return set;
}

/** Whether any of `g`'s points under `below` (m) lies within `reach` of (x, z) across the floor. */
function pointsWithin(g: Geometry, x: number, z: number, reach: number, below: number): boolean {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < below && Math.hypot(p.getX(i) - x, p.getZ(i) - z) < reach) return true;
  }
  return false;
}

/** The merged rock's pieces as runs of its points (dev builds): the first `rocks` are rock, the rest spires. */
function piecesOf(parts: Geometry[], rocks: number): { spire: boolean; from: number; count: number }[] {
  const pieces: { spire: boolean; from: number; count: number }[] = [];
  let from = 0;
  parts.forEach((g, i) => {
    const count = g.attributes.position.count;
    pieces.push({ spire: i >= rocks, from, count });
    from += count;
  });
  return pieces;
}
import type { Relief } from '../ground';
import type { Obstacle } from '../../types';

/** The chamber's light: dark and cold, deep enough to see far down and far up, the stone the brightest thing in it. */
const LOOK: BiomeLook = {
  // (its fog a cold haze, so what's far reads far: the walls, the water down the drop)
  background: 0x050a10,
  fog: { color: 0x0b1622, near: 18, far: 160 },
  // (as much light from below as above: the roof, the walls' overhangs and the stalactites face down)
  hemi: { sky: 0x2c4258, ground: 0x34485e, intensity: 1.5 },
  moon: { color: 0x9fd8ff, intensity: 0, pos: [-6, 30, 12] },
  env: CRYPT_ENV,
  envIntensity: 0.14,
};

/** how far under the roof the eye must rise for it to be cut away (m): never, short of a free camera */
const CEILING_UNDER = 8;
/** the floor's relief: the tunnel's stairs and the floor past them, on a grid of `RELIEF.cell` m out to `RELIEF.half` */
const RELIEF = { half: 26, cell: 0.2 };
/** the stones along the rim: the least reach and how much more (m) (how many, the island's: `IslandOpts`) */
const RIM_STONES = { least: 0.3, more: 0.45 };

/** The relief of the tunnel's floor, its stairs and the landing over them, as a body walks it (`tunnelWalk`). */
function tunnelRelief(): Relief {
  const { half, cell } = RELIEF, n = Math.round((2 * half) / cell) + 1, heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) heights[j * n + i] = tunnelWalk(i * cell - half, j * cell - half);
  return { half, cell, n, heights, dais: false };
}

/** A flat floor, for an island with no stairs: no relief past its own (the Trial's battleground). */
function flatRelief(): Relief {
  return { half: 1, cell: 1, n: 3, heights: new Float32Array(9), dais: false };
}

/**
 * What an island built by `buildIsland` has of its own, the chamber's (`CHAMBER_ISLAND`) or the Trial's battleground's
 * (world/houses/trialsDeep.ts, its shape `shapedAs` in trials/shape.ts): its room's id; the tunnel he comes down and
 * its portal (the chamber's alone), or the Trial's ruins and the floor kept clear of loose rock round the stone they
 * stand on (`fightFloor`, m: 0 for none); how many tries at a rock on the island, how many stones and blocks along its
 * rim and the reach the kerb is laid at (m: more of each for a larger island); the fog's far end (m); the cold light
 * over the way in (`above`: its z, NaN for the cavern's front over the tunnel's mouth, its height, reach and
 * strength); how much more of the sky's and the ground's light it has than the chamber's (`lit`, times: a larger
 * island's floor stands further from its lights); the stream its rocks are drawn from; and whether the Waking Stone
 * floats over its altar (`stone`: not in the Deep, Kenneth's round 16).
 */
export interface IslandOpts {
  id: RoomId; tunnel: boolean; ruins: boolean; fightFloor: number; rocks: number; rim: number; rimBlocks: number;
  kerbAt: number; fog: number; above: { z: number; high: number; reach: number; strength: number }; lit: number;
  seed: number; stone: boolean;
}
/** the shaft's light's strength, from high over the stone (its beam's: none while the chamber sleeps) */
const SHAFT_LIGHT = 700;
/** the stone's own glow's light (candela): at rest and what its pulse adds (round 27: from 22 and 20, which with the
 *  light at its foot blotched the altar's tiers cyan white); `lab trialglow --canary` raises it */
export const GLOW_LIGHT = { rest: 8, swell: 6 };
/** the chamber's island */
const CHAMBER_ISLAND: IslandOpts = {
  id: 'trials', tunnel: true, ruins: false, fightFloor: 0, rocks: 40, rim: 120, rimBlocks: 18, kerbAt: 13, fog: 160,
  above: { z: NaN, high: 6, reach: 16, strength: 70 }, lit: 1, seed: 9161, stone: true,
};

/** The chamber. */
export function build(group: Node): Room {
  return buildIsland(group, CHAMBER_ISLAND);
}

/** how far a crystal's shaft keeps off a rock laid on the island: the ellipsoid its box holds, swollen by this */
const ROCK_KEEP = 1.15;

/** Whether a point is in one of `rocks` (each read as the ellipsoid its box holds, `ROCK_KEEP`) or of `blocks` (the
 *  kerb's dressed blocks, each its box swollen as much): what the crystals among them keep out of (round 23, Kenneth: crystals must not "intersect other props"; `lab trialcrystals`). */
function rocksBlock(rocks: readonly Geometry[], blocks: readonly Geometry[]): Blocked {
  const boxesOf = (pieces: readonly Geometry[]): { middle: Vec3; half: Vec3 }[] => pieces.map((g) => {
    g.computeBoundingBox();
    const box = g.boundingBox!;
    return { middle: box.min.clone().lerp(box.max, 0.5), half: box.max.clone().sub(box.min).multiplyScalar(ROCK_KEEP / 2) };
  });
  const round = boxesOf(rocks), square = boxesOf(blocks);
  // (a rock's foot is cut flat and sunk: under its middle it's read as upright, its outline the ellipse across it)
  const across = (p: Vec3, middle: Vec3, half: Vec3): number => ((p.x - middle.x) / half.x) ** 2 + ((p.z - middle.z) / half.z) ** 2;
  return (p) => round.some(({ middle, half }) => p.y < middle.y
    ? p.y > middle.y - half.y && across(p, middle, half) < 1
    : across(p, middle, half) + ((p.y - middle.y) / half.y) ** 2 < 1)
    || square.some(({ middle, half }) => Math.abs(p.x - middle.x) < half.x && Math.abs(p.y - middle.y) < half.y
      && Math.abs(p.z - middle.z) < half.z);
}

/** An island in its cavern, as `o` says (the shape's as it stands: `shapedAs`). */
export function buildIsland(group: Node, o: IslandOpts): Room {
  const id = o.id, rng = mulberry(o.seed);
  // (read as it's built: the shape is put back once the room is)
  const ceilingEye = ROOF - CEILING_UNDER;
  const wall = new Wall('village'), obstacles: Obstacle[] = [], updaters: Updater[] = [];
  const M = {
    // (its colour its vertices': the strata, the recesses, the cliffs going dark; the rock's relief its own)
    rock: new LitMaterial({ ...pbrMaterialMaps(limestone(11), 2, 1.6), color: new Color(0xffffff).multiplyScalar(2.6),
      vertexColors: true, roughness: 0.82 }),
    flags: new LitMaterial({ ...pbrMaterialMaps(granite(7), 0.5, 1.2), map: null, vertexColors: true, roughness: 0.88 }),
    // (what stands loose of it, the Waking Stone's own: the rock's grain in its cold grey)
    loose: new LitMaterial({ ...pbrMaterialMaps(granite(7), 0.7, 1.6), color: 0x5e6874, roughness: 0.92 }),
    // (the fallen boulders and the tunnel's steps and rockfall: shared limestone with per-vertex weathering)
    stones: new LitMaterial({ ...pbrMaterialMaps(limestone(11), 2, 1.8), color: new Color(0xffffff).multiplyScalar(1.65),
      vertexColors: true, roughness: 0.78 }),
    iron: new LitMaterial({ color: 0x2b2826, roughness: 0.78, metalness: 0.45 }),
    // (the Trial's broken columns: the granite's relief alone, its colour a pale worn grey: in the Waking Stone's own
    // dark picture they stood as black cut-outs against the shaft, whatever their colour)
    ruin: new LitMaterial({ ...pbrMaterialMaps(granite(7), 0.7, 1.6), map: null, color: 0x8c949c, roughness: 0.9 }),
    panes: nearGlow(new UnlitMaterial({ color: new Color(0xffb35a).multiplyScalar(2.2) })),
  };
  // --- the cavern, the island and the drop ---
  const cavern = buildCavern(group, updaters, M);
  // --- the tunnel he comes in by: down from the blocked crack, round its bend, down its stairs to the chamber ---
  const tunnel = o.tunnel ? buildTunnel(group, { rock: M.rock, stone: M.stones, iron: M.iron, panes: M.panes }) : null;
  // (its mouth framed in dressed stone, an arch on jambs into the cliff: round 15's 328, the flared rock read unmade)
  const portal = o.tunnel ? buildPortal(group, M.stones) : null;
  const flags = new Mesh(brokenFlags(o.ruins ? shrineFloors() : []), M.flags);
  flags.receiveShadow = true;
  flags.name = 'flagstones';
  group.add(flags);
  // (the floor as drawn under every loose piece, each set down onto it where its foot is, a piece standing out over
  // the drop or a crevice left out: laid at the floor's flat height, 6 and 38 stood in the air and 16 and 33 hung
  // over the drop in the chamber and the Deep, round 19: "properly placed, on the floor"; `lab trialrocks`)
  const floor = floorOf(['island', 'flagstones'].map((name) => group.getObjectByName(name) as Mesh));
  const onFloor = (g: Geometry, keepIt = false): Geometry | null => setDown(floor, g, keepIt);
  // --- low broken stones along the rim, gaps between them, the drop beyond plain through them (merged with the
  // fallen rock below, in its detail: Kenneth's round 6, "too low poly, everywhere") ---
  // (the small pieces in a mesh of their own that casts no shadow: under a knee's height their shadows go unseen,
  // and cast, every chip was drawn again in each casting light's map, round 7)
  const fallen: ReturnType<typeof weatheredBoulder>[] = [], chips: ReturnType<typeof weatheredBoulder>[] = [];
  // (each rock a body is kept off, by its footprint as drawn: kept off by its size and a tenth, a body stopped short of
  // it in the air, and two with a gap between them as drawn were joined)
  const kept: Kept[] = [];
  const keep = (x: number, z: number, r: number, h: number): void => {
    kept.push({ x, z, r });
    obstacles.push({ x, z, r: r + 0.05, h });
  };
  const spires: Spire[] = [];
  for (let k = 0; k < o.rim; k++) {
    const a = (k / o.rim) * TAU + (rng() - 0.5) * 0.03;
    if (frontOf(a) > 0.3 || rng() < 0.35) continue;
    // (round 7, "few stones at the rim": half again as large, from a shin's height to a knee's)
    const r = islandReach(a) - 0.4 - rng() * 0.2, size = RIM_STONES.least + rng() * RIM_STONES.more;
    const turn = rng() * TAU;
    const lip = onFloor(weatheredBoulder(1500 + k, size, turn, k + 3, size > 0.5 ? 3 : 2)
      .translate(Math.sin(a) * r, 0, Math.cos(a) * r));
    if (lip) (size > 0.45 ? fallen : chips).push(lip);
  }
  // (and blocks broken off the edge lying on it, a waist high, each with a piece or two by it: the rim read as a
  // lip of pebbles; out on the edge past the guard, so he still comes up to it between them; a stream of their own,
  // so nothing placed after them moves, and each kept off)
  const rimRng = mulberry(5507);
  for (let k = 0; k < o.rimBlocks; k++) {
    const a = (k / o.rimBlocks) * TAU + (rimRng() - 0.5) * 0.35, size = 0.45 + rimRng() * 0.35;
    const r = islandReach(a) - size * 0.8 - rimRng() * 0.2, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (frontOf(a) > 0.3 || keptClear(x, z, size + 0.6)) continue;
    const block = onFloor(weatheredBoulder(5600 + k, size, rimRng() * TAU, k + 1, 3).translate(x, 0, z));
    if (block) {
      fallen.push(block);
      // (past the guard, where no body goes: kept off, but no way round it to keep clear)
      obstacles.push({ x, z, r: footOf(block, x, z, FOOT_HIGH) + 0.05, h: size * 1.1 });
    }
    for (let n = 1 + Math.floor(rimRng() * 2); n > 0; n--) {
      const b = a + (rimRng() - 0.5) * 0.12, rr = r + (rimRng() - 0.3) * size * 1.6, bit = 0.12 + rimRng() * 0.2;
      const chip = onFloor(weatheredBoulder(5650 + k * 3 + n, bit, rimRng() * TAU, k + n + 2, 1)
        .translate(Math.sin(b) * rr, 0, Math.cos(b) * rr));
      if (block && chip) chips.push(chip);
    }
  }
  // --- an old kerb of dressed stone just past where he's stopped, all round but the way in: the floor's edge built,
  // so where he can walk reads at a glance (Kenneth's round 15: "should be more obvious where you can and where you
  // cant go"); a block missing here and there, some tipped or broken short, none over a crevice; a stream of its own ---
  const kerbRng = mulberry(5711);
  // (a mesh of its own, the boulders' material: it settles as the chamber wakes, round 21)
  const kerbs: Geometry[] = [];
  for (let a = 0; a < TAU; a += KERB.long / o.kerbAt) {
    const r = guardReach(a) + KERB.out, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (frontOf(a) > 0.3 || islandReach(a) < r + KERB.deep || kerbRng() < KERB.missing) continue;
    const broken = kerbRng() < 0.2, long = (KERB.long - 0.03) * (broken ? 0.45 + kerbRng() * 0.3 : 1);
    const high = KERB.high * (0.85 + kerbRng() * 0.3), tip = broken ? (kerbRng() - 0.5) * 0.3 : (kerbRng() - 0.5) * 0.04;
    kerbs.push(onFloor(dressedBlock(5720 + Math.round(a * 100), long, high, KERB.deep, 0.85, 0.8 + kerbRng() * 0.2)
      .rotateZ(tip).rotateY(a + Math.PI / 2).translate(x, high / 2, z), true) as Geometry);
  }
  // --- rock on the island: stalagmites and fallen boulders, clear of the stone and the way in, and of the Trial's
  // floor (`fightFloor`: among its columns, drums and shrines, a rock left pockets narrower than a guardian, which
  // walked into one and stood there, from round 15's walk measure); each still draws all it did, so nothing placed
  // after it moves ---
  for (let k = 0; k < o.rocks; k++) {
    const a = rng() * TAU, f = WAYS.from + rng() * (WAYS.to - WAYS.from), r = (guardReach(a) - 1.2) * f;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (keptClear(x, z, 1.2) || frontOf(a) > 0.5) continue;
    const laid = Math.hypot(x - STONE.x, z - STONE.z) >= o.fightFloor;
    if (rng() < 0.45) {
      const high = 1 + rng() * rng() * 4, thick = 0.3 + high * 0.12;
      // (in the fallen rock's detail and merged with it: round 6's were black pyramids, round 5's spires; set
      // down once every boulder is laid, off them all: round 7's stood up through a boulder, `spiresClear`)
      const turn = rng() * TAU;
      if (laid) spires.push({ seed: 700 + k, thick, high, turn, x, z });
    } else {
      const size = boulderSize(rng, 0.3, 1.5), turn = anyTurn(rng);
      if (laid) {
        const rock = onFloor(weatheredBoulder(500 + k, size, turn, k).translate(x, 0, z), true) as Geometry;
        const reach = footOf(rock, x, z, FOOT_HIGH);
        if (narrows(kept, x, z, reach)) continue;
        fallen.push(rock);
        keep(x, z, reach, size * 1.1);
      }
      // (smaller pieces broken off it, lying by it)
      for (let n = Math.floor(rng() * 3); n > 0; n--) {
        const a2 = rng() * TAU, d = size * (1.2 + rng() * 0.6), bit = 0.1 + rng() * size * 0.3, bitTurn = anyTurn(rng);
        if (!laid) continue;
        const chip = onFloor(weatheredBoulder(560 + k * 3 + n, bit, bitTurn, k + n)
          .translate(x + Math.sin(a2) * d, 0, z + Math.cos(a2) * d));
        if (chip) chips.push(chip);
      }
    }
  }
  // --- boulders fallen round the altar, from a fist to a man's height, a few heaped together ---
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU + (rng() - 0.5) * 0.35, size = boulderSize(rng, 0.18, 0.8);
    const r = PEDESTAL.round + 1.0 + size * 0.6 + rng() * 1.6, x = STONE.x + Math.sin(a) * r, z = STONE.z + Math.cos(a) * r;
    // (none on the way up to it, where he stands to touch it)
    if (Math.abs(x - STONE.x) < 1.6 && z > STONE.z) continue;
    const rock = onFloor(weatheredBoulder(1700 + k, size, anyTurn(rng), k).translate(x, 0, z), size > 0.35);
    if (!rock) continue;
    // (a small one is stepped over, kept off by nothing; a large one keeps the ways round it clear)
    if (size > 0.35) {
      const reach = footOf(rock, x, z, FOOT_HIGH);
      if (narrows(kept, x, z, reach)) continue;
      keep(x, z, reach, size * 1.1);
    }
    fallen.push(rock);
  }
  const standing = spiresClear(spires, [...fallen, ...chips], kept);
  for (const s of standing) obstacles.push({ x: s.x, z: s.z, r: s.reach + 0.15, h: s.high });
  const rocks = fallen.length;
  fallen.push(...standing.map((s) => onFloor(s.geometry, true) as Geometry));
  const pebbles = new Mesh(mergeGeometries(chips), M.stones);
  pebbles.receiveShadow = true;
  pebbles.name = 'chips of rock';
  group.add(pebbles);
  const boulders = new Mesh(mergeGeometries(fallen), M.stones);
  boulders.castShadow = boulders.receiveShadow = true;
  boulders.name = 'boulders';
  // (dev builds: which of its points are a spire's and which a rock's, so `lab trials` can test the spires against
  // the rock as drawn)
  if (import.meta.env.DEV) ROCKS_LAID[id] = { rocks: [...fallen, ...kerbs], chips: [...chips] };
  if (import.meta.env.DEV && o.tunnel) {
    Object.assign(TRIALS_ROCK, { geometry: boulders.geometry, pieces: piecesOf(fallen, rocks) });
  }
  group.add(boulders);
  const kerb = new Mesh(mergeGeometries(kerbs), M.stones);
  kerb.castShadow = kerb.receiveShadow = true;
  kerb.name = 'kerb';
  group.add(kerb);
  // --- clusters of crystal among the rocks near the rim, each a light of its own, glowing slowly out of time ---
  // (each a heart and lesser shafts out of a rocky foot, small ones round it: Kenneth's round 5, "crystals need work")
  const crystal = crystalMaterial(1);
  const tips: Vec3[] = [], shimmer = mulberry(1781);
  const lights: PointLight[] = [], grown: CrystalParts = { shafts: [], rock: [] };
  // (the island as drawn under them, its floor's skin and its cliffs: dev builds record it for `lab trials`)
  const island = ['island', 'cliffs'].map((name) => (group.getObjectByName(name) as Mesh).geometry);
  growsOn('floor crystals', { geometries: island, shell: false });
  const amongRocks = rocksBlock(fallen, kerbs);
  for (const a of [-1.62, -0.92, 1.4, 2.45]) {
    const r = guardReach(a) - 0.7, x = Math.sin(a) * r, z = Math.cos(a) * r;
    const first = grown.shafts.length;
    crystalCluster(2600 + Math.round(a * 10), 1.1 + rng() * 0.4, rng, grown, growingFrom(new Vec3(x, -0.1, z),
      new Vec3(-Math.sin(a) * 0.25, 1, -Math.cos(a) * 0.25).normalize(), rng() * TAU), 1, undefined,
    amongRocks);
    // Use the tip of a surviving shaft. A blocked crystal must leave no sparks behind.
    if (grown.shafts.length > first) tips.push(crystalTip(grown.shafts[first]));
    // (and two small ones a step off it)
    for (let n = 0; n < 2; n++) {
      const b = a + (rng() - 0.5) * 0.18, rr = r - 0.6 - rng() * 0.8;
      crystalCluster(2700 + Math.round(a * 10) * 3 + n, 0.35 + rng() * 0.3, rng, grown, growingFrom(
        new Vec3(Math.sin(b) * rr, -0.05, Math.cos(b) * rr), new Vec3((rng() - 0.5) * 0.5, 1, (rng() - 0.5) * 0.5).normalize(), rng() * TAU),
        1, undefined, amongRocks);
    }
    obstacles.push({ x, z, r: 0.8, h: 1.6 });
    const l = new PointLight(CHAMBER.vein, 14, 10, 2);
    l.position.set(x * 0.94, 1.1, z * 0.94);
    group.add(l);
    lights.push(l);
  }
  const shafts = new Mesh(mergeGeometries(grown.shafts), crystal);
  shafts.name = 'floor crystals';
  shafts.castShadow = true;
  group.add(shafts);
  const crystalRock = new Mesh(mergeGeometries(grown.rock), M.rock);
  crystalRock.name = 'floor crystals\' rock';
  crystalRock.receiveShadow = true;
  group.add(crystalRock);
  // --- two lanterns on posts at the rim behind the stone, old and warm against the cold: iron lanterns hung from a
  // bracket on a squared post, both lit (round 27, Kenneth: "Why only 1 light? Make sure they all emit light"; the
  // second's light was the stone's foot's, whose cyan blotched the altar's tiers) ---
  const timber = new LitMaterial({ color: 0x4a3626, roughness: 0.85 });
  const lamp = lantern();
  const rimLamps: PointLight[] = [];
  for (const [n, a] of [Math.PI - 0.55, Math.PI + 0.62].entries()) {
    const r = guardReach(a) - 0.35, x = Math.sin(a) * r, z = Math.cos(a) * r;
    const stand = new Node();
    stand.position.set(x, 0, z);
    // (its bracket toward the middle)
    stand.rotation.set(0, a + Math.PI, (rng() - 0.5) * 0.06);
    group.add(stand);
    const post = new Mesh(shapes.box(0.16, 2.7, 0.16).translate(0, 1.35, 0), timber);
    post.castShadow = true;
    stand.add(post);
    stand.add(new Mesh(shapes.box(0.2, 0.08, 0.2).translate(0, 2.72, 0), timber));
    const arm = new Mesh(bracket(0.5), M.iron);
    arm.position.set(0, 2.45, 0.08);
    stand.add(arm);
    const hung = new Node();
    hung.position.set(0, 2.42, 0.57);
    stand.add(hung);
    hung.add(new Mesh(lamp.iron, M.iron), new Mesh(lamp.panes, M.panes));
    obstacles.push({ x, z, r: 0.3, h: 2.7 });
    const l = new PointLight(0xffa850, 16, 11, 2);
    l.name = `rim lantern ${n}`;
    l.position.set(x - Math.sin(a) * 0.57, 2.05, z - Math.cos(a) * 0.57);
    group.add(l);
    rimLamps.push(l);
  }
  // (the tunnel's lantern, lit: the way in warm against the cold rock)
  // (round 8: reaching the rockfall 5 m past it, so the heap's broken faces catch it: at 9 m it was spent short of it)
  let tunnelLamp: PointLight | null = null;
  if (tunnel) {
    tunnelLamp = new PointLight(0xffa850, TUNNEL_LANTERN.strength, TUNNEL_LANTERN.reach, 2);
    tunnelLamp.name = 'tunnel lantern light';
    tunnelLamp.position.copy(tunnel.lanternAt);
    group.add(tunnelLamp);
  }
  // --- the Trial's ruins round the stone: broken columns, the sentinels' plinths, old arms (part 2) ---
  if (o.ruins) buildRuins(group, { loose: M.ruin, stones: M.stones, iron: M.iron }, obstacles);
  // --- the Waking Stone, floating over its pedestal in its shaft of light ---
  // (the chamber asleep or waking, round 21: stepped and drawn before the stone's own updater reads it, so the beam
  // strikes in the frame its time comes, never the frame after; the Deep's stone is awake as built)
  const sleeps = o.stone;
  if (sleeps) {
    updaters.push((dt) => {
      CHAMBER_WAKE.tick?.(dt);
      lookChamber(chamberNow());
      // (asleep, the chamber stands in a deeper dark: the frame's light let down, lifted as it wakes; round 22)
      if (!CHAMBER_WAKE.look && !CHAMBER_WAKE.isAwake()) liftScene(DORMANT_LIGHT);
    });
  }
  const stone = buildStone(group, updaters, M.loose, o.stone);
  obstacles.push({ x: STONE.x, z: STONE.z, r: PEDESTAL.round + 0.1, h: o.stone ? STONE.high : PEDESTAL.high });
  // --- its lights: the shaft's from high over it (casting), its own glow, the way up's cold light from above it
  // (casting): with the crystals' four, the rim's two lanterns and the tunnel's, 10; the Deep, with no tunnel, lights
  // the runes at its foot in the tunnel lantern's place ---
  const shaft = new PointLight(0xb8dcff, SHAFT_LIGHT, 50, 1.3);
  shaft.position.set(STONE.x, 26, STONE.z + 0.6);
  staticShadow(shaft);
  // (low, in the gap between the altar and the stone floating over it: lit from in front, 0.5 m from where he stands to
  // touch it, the hero glared white, Kenneth's round 5; from its middle the light is the stone's, and he's 3 m off it)
  // (round 27, Kenneth of the stone over its altar: "this is too bright": its glow a little over half as strong)
  const glow = new PointLight(CHAMBER.vein, GLOW_LIGHT.rest + GLOW_LIGHT.swell, 12, 1.6);
  glow.position.set(STONE.x, PEDESTAL.high + 0.45, STONE.z);
  const foot = tunnel ? null : new PointLight(CHAMBER.core, 14, 5, 2);
  foot?.position.set(STONE.x, PEDESTAL.high + 0.5, STONE.z);
  glow.name = 'stone glow';
  const above = new PointLight(0x9fb8e0, o.above.strength, o.above.reach, 1.2);
  above.position.set(0, o.above.high, Number.isNaN(o.above.z) ? cavern.front - 3 : o.above.z);
  staticShadow(above);
  for (const l of [shaft, glow, foot, above]) if (l) group.add(l);
  // --- slowly: the stone's lights with its veins, the crystals out of time with it; motes rise off it, drift down the
  // shaft ---
  let due = 0, glints = 0;
  // (the stone's own lights with its veins, the shaft's with its beam, as the waking has them: round 21)
  updaters.push((dt, t) => {
    const veins = sleeps ? 0.04 + 0.96 * STONE_WAKE.veins : 1, beam = sleeps ? STONE_WAKE.beam : 1;
    const pulse = stone.pulse();
    glow.intensity = (GLOW_LIGHT.rest + GLOW_LIGHT.swell * pulse) * veins;
    if (foot) foot.intensity = (9 + 10 * pulse) * veins;
    shaft.intensity = SHAFT_LIGHT * beam;
    const slow = 0.5 + 0.5 * Math.sin(t * TAU * CHAMBER.pulse * 0.6 + 2);
    // (the crystals and the rim's lantern lit as the chamber wakes: round 22, in place of the kerb's settle)
    const woken = sleeps ? chamberNow() : null, lit = woken ? 0.08 + 0.92 * woken.crystals : 1;
    crystal.emissiveIntensity = (0.94 + 0.46 * slow) * lit;
    lights.forEach((l, i) => { l.intensity = (7 + 4 * (i % 2 ? 1 - slow : slow)) * lit; });
    if (woken) for (const lamp of rimLamps) lamp.intensity = 16 * woken.lantern;
    // A few grains catching the light above the cuts, from the existing glow pool.
    if (lit > 0.5 && tips.length) {
      glints += dt * 4;
      if (glints >= 1) {
        glints %= 1;
        const tip = tips[Math.floor(shimmer() * tips.length)];
        particles.glow.spawn({
          x: tip.x + shimmer() * 0.34 - 0.17, y: tip.y - 0.1, z: tip.z + shimmer() * 0.34 - 0.17,
          vx: (shimmer() - 0.5) * 0.16, vy: 0.18 + shimmer() * 0.18, vz: (shimmer() - 0.5) * 0.16,
          life: 0.9 + shimmer(), size: 0.032, sizeEnd: 0.004, gravity: 0, drag: 0.2,
          color: col(0xc8ffff, 1.6), colorEnd: col(0x55cedf, 0.04),
        });
      }
    }
    due += dt * 9;
    for (; due >= 1; due--) {
      const inShaft = due % 2 < 1, a = rand(0, TAU), r = inShaft ? rand(0, 1.6) : rand(0.6, 1.6);
      particles.glow.spawn({
        x: STONE.x + Math.sin(a) * r, y: inShaft ? rand(2, 12) : rand(STONE.float - 1.5, STONE.float + 1.5), z: STONE.z + Math.cos(a) * r,
        vx: rand(-0.04, 0.04), vy: inShaft ? rand(-0.15, -0.05) : rand(0.12, 0.3), vz: rand(-0.04, 0.04),
        life: rand(3, 5), size: rand(0.02, 0.045), sizeEnd: 0.008,
        color: col(CHAMBER.core, 0.7), colorEnd: col(CHAMBER.vein, 0.05), gravity: 0, drag: 0.1,
      });
    }
  });
  // --- the zoom held close in the tunnel (round 15, 331: zoomed out there, he saw round the outside of it), the
  // chamber's own again past its mouth ---
  // (begun afresh each time the room is shown: its updaters stand still while it's away)
  let tunnelHeld = false, lastAt = -1;
  if (tunnel) updaters.push((_dt, t) => {
    if (t - lastAt > 0.5) tunnelHeld = false;
    lastAt = t;
    const p = G.player?.pos, held = !!p && G.arena.room === id && inTunnel(p.x, p.z);
    if (held === tunnelHeld) return;
    tunnelHeld = held;
    holdZoom(held ? TUNNEL_ZOOM : HOUSES[id].zoom ?? null);
  });
  // --- the guard: what the wall keeps a body inside of (never shown, never in the scene) ---
  wall.add(cavern.guard, true);
  if (tunnel) wall.add(tunnel.bounds, true, 'wall', true);
  wall.seal();
  const sides = [...cavern.slices,
    { group: cavern.ceiling, name: 'ceiling', outside: (e: { y: number }) => e.y > ceilingEye },
    ...(tunnel ? [{ group: tunnel.roof, name: 'tunnel roof', outside: (e: { y: number }) => e.y > tunnel.top }] : [])];
  for (const s of sides) keepApart(s.group, true);
  keepApart(stone.group);
  if (tunnel) keepApart(tunnel.group, true);
  if (tunnel) keepApart(tunnel.caps, true);
  if (portal) for (const part of [portal.stones, portal.glyphs]) keepApart(part);
  // (what the chamber's waking moves, kept out of the merge: round 21)
  if (o.stone) readyWake(group);
  mergeRoom(group);
  // --- what's seen round the tunnel (`TUNNEL_SPACES`): while he's in it and the eye stands outside its passage (from
  // above, the camera kept in it otherwise), every part of the room but the tunnel is dark, its walls capped where the
  // roof is cut, and the chamber shown only as he comes down the steps to its mouth, eased in under a veil of the
  // room's black (Kenneth: "just darkness around it, no matter where you look outside the tunnel"; then "You should be
  // able to see things if you are standing in front of them... Figure a system to make it all work, seamlessly").
  // Out of its mouth at a man's height the eye is in the chamber, which shows. ---
  const veil = tunnel ? chamberVeil() : null;
  if (veil) group.add(veil);
  // (the room's parts as they stand as the dark falls: its still parts are merged into it after it's built)
  const ownParts = new Set<Node | null>([tunnel?.group ?? null, tunnel?.roof ?? null, tunnel?.caps ?? null, veil]);
  const outsideParts = (): Node[] =>
    group.children.filter((c) => !ownParts.has(c) && !(c as PointLight).isLight);
  const shownBefore = new Map<Node, boolean>();
  const darkAround = (dark: boolean, chamber: boolean): void => {
    if (!dark) {
      for (const [part, shown] of shownBefore) part.visible = shown;
      shownBefore.clear();
      return;
    }
    if (!shownBefore.size) for (const part of outsideParts()) shownBefore.set(part, part.visible);
    for (const [part, shown] of shownBefore) part.visible = chamber && shown;
  };
  const eyeOutside = (eye: Vec3): boolean =>
    !eyeInTunnel(eye) && !(eye.z < TUNNEL.mouth - 0.4 && eye.y < MOUTH.high + 2);
  // (the chamber's share seen, eased; its lights go with it, as their glow in the air stood as blobs of light in the
  // dark round the tunnel, Kenneth's 363: "remove some myserious lights in the darkness". The tunnel's lantern stays.)
  let seen = 1, seenWanted = 1;
  const chamberLights = group.children.filter((c): c is PointLight => !!(c as PointLight).isLight && c !== tunnelLamp);
  const lightBase = new Map(chamberLights.map((l) => [l, l.intensity] as const));
  // --- the camera's own wall: the tunnel's bounds, which keep the camera over his shoulder in the passage while he's
  // in it (the room's camera passed everything, and from the rock beside it the walls, facing in, hid nothing) ---
  let camera: Wall | undefined;
  if (tunnel) {
    camera = new Wall('village');
    camera.add(tunnel.bounds, true, 'wall', true, undefined, () => !tunnelHeld);
    camera.seal();
  }
  return {
    id, group, wall, obstacles, seats: [],
    look: {
      ...LOOK, fog: { ...LOOK.fog!, far: o.fog }, envIntensity: LOOK.envIntensity! * o.lit,
      hemi: { ...LOOK.hemi!, intensity: LOOK.hemi!.intensity * o.lit },
    },
    relief: tunnel ? tunnelRelief() : flatRelief(),
    camera,
    update(dt, t) {
      for (const [light, base] of lightBase) light.intensity = base;
      for (const u of updaters) u(dt, t);
      seen += Math.max(-REVEAL.rate * dt, Math.min(REVEAL.rate * dt, seenWanted - seen));
      for (const light of chamberLights) light.intensity *= seen;
    },
    cutAway(eye) {
      const dark = tunnelHeld && eyeOutside(eye);
      const p = G.player?.pos;
      // (what the hero's place opens onto, wherever the eye over it stands)
      seenWanted = !dark ? 1 : p ? chamberSeenFrom(p.x, p.z) : 0;
      if (!dark) seen = 1;
      const chamber = seen > 0.001;
      darkAround(dark, chamber);
      // (the portal is the tunnel's front: from above beside the mouth its jambs stood between the eye and him in it,
      // so it shows only to an eye behind it, up the tunnel, where he stands before it)
      if (portal && chamber) {
        const behind = !dark || eye.z > TUNNEL.mouth + PORTAL_BEHIND;
        portal.stones.visible = behind;
        portal.glyphs.visible = behind;
      }
      for (const s of sides) {
        s.group.visible = !s.outside(eye)
          && (!dark || s.group === tunnel?.roof || (chamber && !OVER_TUNNEL.includes(s.name)));
      }
      const over = !!tunnel && dark && eye.y > tunnel.top;
      if (tunnel) tunnel.caps.visible = over;
      if (veil) {
        // (only as the chamber comes or goes: hidden whole, it needs none. Over the chamber the eye looks at the
        // tunnel across it, and the veil stood between them: the chamber comes in there at once)
        veil.visible = dark && seen > 0.001 && seen < 0.999 && eye.z > VEIL.front;
        (veil.material as UnlitMaterial).opacity = 1 - seen;
      }
    },
    showAll() {
      for (const s of sides) s.group.visible = true;
      darkAround(false, true);
      if (tunnel) tunnel.caps.visible = true;
      if (veil) veil.visible = true;
    },
    cutNow: () => sides.filter((s) => !s.group.visible).map((s) => s.name),
    // (the cavern is never half shown, and joins no house's scene: its rock is cut away or drawn, nothing a ghost)
    ghostNow: () => [],
    showSide() {},
    ghostSide() {},
  };
}
