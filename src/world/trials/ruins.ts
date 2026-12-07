// The ruins on the stone chamber's island, where the Trial is fought (game/trialFight.ts): a ring of broken columns
// round the Waking Stone, each tall enough to stand behind as the Lantern Warden's beam sweeps (entities/warden.ts
// stops it at the first thing taller than the beam, `propTopAt`), drums of the fallen ones lying by them, the four
// plinths the Stone Sentinels stand on as statues till they wake, and what's left of those who came before: broken
// blades and split shields among the rubble. The columns and plinths are the chamber's loose grey stone, the rubble its
// boulders', the old iron its lanterns'. What a body meets is returned as obstacles.
import { type Geometry, Mesh, type Material, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { STONE } from '../../data/houses/trials';
import { TRIAL_ARENA } from '../../data/trials';
import { mulberry, TAU } from '../../util';
import { weatheredBoulder } from './boulders';
import type { Obstacle } from '../../types';

/** a column: its radius, its height standing whole (m), and how much its broken top falls short at most */
const COLUMN = { round: 0.42, high: 3.6, broken: 1.1, sides: 14 };
/** a sentinel's plinth: its half width and height (m) */
const PLINTH = { half: 0.75, high: 0.32 };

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
    // (a drum of it fallen beside it, outward, and chips of its break at its foot)
    const out = a + (rng() - 0.5) * 1.2, d = 1.3 + rng() * 0.6;
    const fx = x + Math.sin(out) * d, fz = z + Math.cos(out) * d;
    stone.push(fallenDrum(fx, fz, out + Math.PI / 2 + (rng() - 0.5), 0.7 + rng() * 0.4));
    obstacles.push({ x: fx, z: fz, r: 0.55, h: COLUMN.round * 1.8 });
    for (let k = 0; k < 3; k++) {
      const b = rng() * TAU, r = 0.6 + rng() * 0.5;
      rubble.push(weatheredBoulder(7400 + rubble.length, 0.1 + rng() * 0.14, rng() * TAU, k)
        .translate(x + Math.sin(b) * r, 0.04, z + Math.cos(b) * r));
    }
  }
  // (the plinths the sentinels stand on, cracked and worn)
  for (const spot of TRIAL_ARENA.sentinels) {
    const x = STONE.x + Math.sin(spot) * TRIAL_ARENA.sentinelReach, z = STONE.z + Math.cos(spot) * TRIAL_ARENA.sentinelReach;
    stone.push(shapes.box(PLINTH.half * 2, PLINTH.high, PLINTH.half * 2).rotateY(spot).translate(x, PLINTH.high / 2, z));
  }
  // (old arms of those who came before, among the columns)
  for (const a of TRIAL_ARENA.columns) {
    const r = TRIAL_ARENA.columnReach - 1.6 - rng() * 1.2, b = a + 0.45;
    iron.push(...oldArms(STONE.x + Math.sin(b) * r, STONE.z + Math.cos(b) * r, rng));
  }
  const parts: [Geometry[], Material, string, boolean][] = [
    [stone, M.loose, 'trial columns', true],
    [rubble, M.stones, 'trial rubble', false],
    [iron, M.iron, 'trial old arms', false],
  ];
  for (const [list, material, name, casts] of parts) {
    const mesh = new Mesh(mergeGeometries(list), material);
    mesh.name = name;
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
