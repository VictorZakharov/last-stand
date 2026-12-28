// A room's candle flames alive (from play, "candles frozen in time"): every candle's flame, the chronicle's lectern's
// (`candle` in rooms.ts, `candleKit.ts`), its tongue, its core and the glow round it each drawn as one mesh in the
// room's group, its points moved each frame, swaying, stretching and leaning as a candle's flame does in a room's draughts, and the candle's
// light (or its lantern's) breathing with it by a few hundredths of its strength: never a flash (the root AGENTS.md's
// bright effects). Merged with the room's still parts, the flames stood frozen; built as the game's fires (the hall of
// heroes' torches') they read as "a small torch, not a candle" (a review). A flame on a wall the camera cuts away is
// hidden with it (its points drawn in to its foot).
import {
  Attribute, DynamicDrawUsage, Euler, Mat4, mergeGeometries, Mesh, Node, PointLight, Vec3,
} from '../engine/api/index.ts';
import type { Updater } from './props';

/** what `candle` marks a flame's meshes with (`userData.candleFlame`) */
export type FlamePart = 'tongue' | 'core' | 'halo';
/** the instanced meshes' names, which `lab dressing` reads */
export const FLAME_NAMES: Record<FlamePart, string> = {
  tongue: 'candle flames', core: 'candle flame cores', halo: 'candle glows',
};

/** how far a flame stretches up and how far it leans (a share of its height, and rad), and how fast it wavers (rad/s,
 *  three waves): a stretch of 14% moved under a pixel from where the player stands, and read as frozen still */
const STRETCH = 0.28;
const LEAN = 0.2;
const WAVES = [7.1, 12.7, 3.3] as const;
/** how often the flames' vertices move (s): their waves sway at 1-2 Hz, so ~48 Hz looks the same while cutting
 *  144 Hz vertex transforms and GPU buffer uploads 3x (Homestead joins two rooms' 39 candles) */
const SWAY_STEP = 1 / 48;
/** how much a candle's or a lantern's light breathes with its flame (a share of its strength) */
const BREATHES = 0.07;

/** One flame: where it stood, its own phase, and the cut-away wall it's hidden with, if any. */
interface Lit {
  at: Mat4;
  phase: number;
  draught: boolean;
  hiddenWith: Node | null;
  // Furniture is a direct room child. Keep the wick in its local frame,
  // even though the flame vertices share the room's three draw calls.
  wick?: Mat4;
  wasHidden: boolean;
}

/** A part's flames drawn as one mesh: their points moved from the part's own shape (`shape`, its points'
 *  positions as built), each flame's `points` of them in turn. */
interface Flames {
  mesh: Mesh;
  lit: Lit[];
  shape: Float32Array;
  points: number;
  lastT: number;
}

/** A wavering from -1 to 1 at time `t`, a candle's own by `phase`: three waves, none a steady beat. */
function waver(t: number, phase: number, by: number): number {
  const [a, b, c] = WAVES;
  return 0.5 * Math.sin(t * a + phase * by) + 0.3 * Math.sin(t * b + phase * 2.3 * by) + 0.2 * Math.sin(t * c + phase);
}

/** the first of `hidable` over `object` up to `room`, the wall it's cut away with */
function holderOf(object: Node, room: Node,
  hidable: ReadonlySet<Node>): Node | null {
  for (let up = object.parent; up && up !== room; up = up.parent) if (hidable.has(up)) return up;
  return null;
}

/** each candle's phase, by where it stands: a flame's tongue, core and glow share it, and waver as one */
function phaseAt(matrix: Mat4): number {
  const [x, z] = [matrix.elements[12], matrix.elements[14]];
  return x * 3.1 + z * 1.7;
}

/** how far past its flames' box a part's sphere reaches, so a flame stretched and leant stays inside it (m) */
const SWAY_ROOM = 0.06;

/** The room's flames of one part (`part`), taken out of where they stood and drawn as one mesh. Drawn as an instanced
 *  mesh, the engine drew each flame apart: a draw a candle, the tavern's 18 (`lab village --only sweepWithinBudgets`). */
function gather(room: Node, part: FlamePart, hidable: ReadonlySet<Node>): Flames | null {
  const found: Mesh[] = [];
  room.traverse((object) => { if (object.userData.candleFlame === part) found.push(object as Mesh); });
  if (!found.length) return null;
  room.updateMatrixWorld(true);
  const toRoom = room.matrixWorld.clone().invert();
  const lit = found.map((flame) => {
    const at = toRoom.clone().multiply(flame.matrixWorld);
    const hiddenWith = holderOf(flame, room, hidable);
    const wick = hiddenWith?.userData.furniture ? hiddenWith.matrix.clone().invert().multiply(at) : undefined;
    return { at, phase: phaseAt(at), draught: !!flame.userData.draught, hiddenWith, wick, wasHidden: false };
  });
  // (keep indexed: converting to non-indexed inflated Homestead's 39 candles 5x to 27,144 vertices, 3.3 ms/frame)
  const own = found[0].geometry.clone();
  const shape = (own.attributes.position.array as Float32Array).slice();
  const points = own.attributes.position.count;
  const geometry = mergeGeometries(lit.map(({ at }) => own.clone().applyMatrix4(at)));
  (geometry.attributes.position as Attribute).setUsage(DynamicDrawUsage);
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += SWAY_ROOM;
  const mesh = new Mesh(geometry, found[0].material);
  mesh.name = FLAME_NAMES[part];
  // (each flame's points, which `lab dressing` reads flame by flame)
  mesh.userData.flamePoints = points;
  for (const flame of found) flame.removeFromParent();
  room.add(mesh);
  // (kept out of the room's merge, as `keepApart` in rooms.ts marks a part: imported, that would import this file back)
  mesh.userData.noMerge = true;
  return { mesh, lit, shape, points, lastT: -1 };
}

const sway = new Mat4(), turn = new Euler(), scale = new Vec3(), placed = new Mat4(), scaling = new Mat4();

/** Each flame stood where it was, stretched and leant as it wavers now; its points all at its foot where its wall is
 *  cut away. */
function move(flames: Flames, t: number): void {
  const { mesh, lit, shape, points } = flames;
  let visChanged = false;
  for (let k = 0; k < lit.length; k++) {
    const one = lit[k];
    const hidden = !!(one.hiddenWith && !one.hiddenWith.visible);
    if (one.wick && one.hiddenWith && !hidden) {
      placed.multiplyMatrices(one.hiddenWith.matrix, one.wick);
      if (!one.at.equals(placed)) {
        one.at.copy(placed);
        visChanged = true;
      }
    }
    if (hidden !== one.wasHidden) { one.wasHidden = hidden; visChanged = true; }
  }
  if (!visChanged && flames.lastT >= 0 && Math.abs(t - flames.lastT) < SWAY_STEP) return;
  flames.lastT = t;
  const position = mesh.geometry.attributes.position as Attribute;
  const out = position.array as Float32Array;
  const len = points * 3;
  for (let k = 0; k < lit.length; k++) {
    const one = lit[k];
    const dstBase = k * len;
    if (one.wasHidden) {
      const ae = one.at.elements;
      const fx = ae[12], fy = ae[13], fz = ae[14];
      for (let i = 0; i < len; i += 3) {
        out[dstBase + i] = fx;
        out[dstBase + i + 1] = fy;
        out[dstBase + i + 2] = fz;
      }
      continue;
    }
    const up = 1 + (one.draught ? 0.11 : STRETCH) * waver(t, one.phase, 1);
    // (leant from its foot, where the wick holds it: a flame's lathe has its foot at its origin)
    const lean = one.draught ? 0.068 : LEAN;
    turn.set(lean * waver(t * 0.9, one.phase, 1.7), 0, lean * waver(t * 1.1, one.phase, 2.9));
    const xz = 1 / Math.sqrt(up);
    scale.set(xz, up, xz);
    sway.makeRotationFromEuler(turn).multiply(scaling.makeScale(scale.x, scale.y, scale.z));
    placed.multiplyMatrices(one.at, sway);
    const e = placed.elements;
    const e0 = e[0], e1 = e[1], e2 = e[2];
    const e4 = e[4], e5 = e[5], e6 = e[6];
    const e8 = e[8], e9 = e[9], e10 = e[10];
    const e12 = e[12], e13 = e[13], e14 = e[14];
    // The tip follows the belly a little later. Each layer at the same height moves by the same amount.
    const belly = one.draught ? 0.0032 * waver(t * 1.9, one.phase, 2.3) : 0;
    const tip = one.draught ? 0.005 * waver((t - 0.074) * 1.9, one.phase, 2.3) : 0;
    for (let i = 0; i < len; i += 3) {
      const x = shape[i], y = shape[i + 1], z = shape[i + 2];
      const h = y / 0.049;
      const bend = one.draught ? h * h * (tip * h + 4 * belly * (1 - h)) : 0;
      out[dstBase + i] = e0 * x + e4 * y + e8 * z + e12 + bend;
      out[dstBase + i + 1] = e1 * x + e5 * y + e9 * z + e13;
      out[dstBase + i + 2] = e2 * x + e6 * y + e10 * z + e14 + bend * 0.45;
    }
  }
  position.needsUpdate = true;
  if (visChanged && lit.some(one => one.wick)) {
    mesh.geometry.computeBoundingSphere();
    mesh.geometry.boundingSphere!.radius += SWAY_ROOM;
  }
}

/** A light breathing with its candle's flame: its strength as built and its candle's phase. */
interface Breath { light: PointLight; strength: number; phase: number }

/** The lights the candles' tongues name (`userData.light`: a candle's own, or its lantern's), each breathing about its
 *  own strength with its flame, but a light marked steady (`userData.steady`: the chess table's near candle's). */
function breathing(room: Node): Breath[] {
  const lights: Breath[] = [];
  room.updateMatrixWorld(true);
  room.traverse((object) => {
    const light = object.userData.candleFlame === 'tongue' ? object.userData.light as PointLight | undefined : undefined;
    if (light && !light.userData.steady) lights.push({ light, strength: light.intensity, phase: phaseAt(object.matrixWorld) });
  });
  return lights;
}

/** A room's flames gathered (`gatherFlames`): each part's mesh and its flames, and the lights breathing with them.
 *  Data alone, so a room built in a worker carries it to the page (#1506), which makes it live (`flamesLive`). */
export interface GatheredFlames { parts: Flames[]; breaths: Breath[] }

/** The room's candles' flames gathered, their tongues, cores and glows one mesh each, and their lights noted:
 *  `hidable`, what the camera cuts away (its walls and what stands against them). */
export function gatherFlames(room: Node, hidable: ReadonlySet<Node>): GatheredFlames {
  const breaths = breathing(room);
  const parts: Flames[] = [];
  for (const part of ['tongue', 'core', 'halo'] as const) {
    const made = gather(room, part, hidable);
    if (made) parts.push(made);
  }
  return { parts, breaths };
}

/** Gathered flames made live: each part's flames moved and the lights breathing, by the room's `updaters`. */
export function flamesLive({ parts, breaths }: GatheredFlames, updaters: Updater[]): void {
  for (const made of parts) updaters.push((dt, t) => move(made, t));
  if (!breaths.length) return;
  updaters.push((dt, t) => {
    // (a light that moves between a house's floors has a strength of its own now: world/tavernLoftLive.ts)
    for (const { light, strength, phase } of breaths) {
      light.intensity = ((light.userData.strength as number | undefined) ?? strength) * (1 + BREATHES * waver(t, phase, 1));
    }
  });
}

/** The room's candles' flames made live: their tongues, cores and glows one mesh each, moved by the room's
 *  updaters, their lights breathing. `hidable`: what the camera cuts away (its walls and what stands against them).
 *  Called as the room is finished. */
export function liveFlames(room: Node, hidable: ReadonlySet<Node>, updaters: Updater[]): void {
  flamesLive(gatherFlames(room, hidable), updaters);
}
