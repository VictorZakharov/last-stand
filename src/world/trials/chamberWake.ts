// The Stone Chamber asleep and waking (round 21, Kenneth: the chamber dormant till he first comes down, then
// assembling to its song): asleep, the Wardens are sunk under the floor, the towers of rock under the water, the fall
// dry, the seam dark, the cleft in the roof shut, the crystals and the rim's lantern out, and the Waking Stone
// resting on its altar, its shards heaped round it, no beam on it (world/trials/stone.ts `STONE_WAKE`). Round 22
// (Kenneth: "cut the small stones moving an inch, show bigger things"): the kerb's and the flagstones' 3.5 cm settle
// is gone, the crystals and the lantern lighting in its place (their lights' share, houses/trials.ts). Each is
// woken by a share (0 asleep, 1 awake as built) set from one `ChamberLook`: game/chamberWake.ts's cutscene eases them
// in time with the song; outside it the chamber is as its hero's save says. What moves is found by name in the built
// room, kept out of its merge (`moving`) and its matrix made as it's placed (the room freezes what it builds:
// `mergeRoom` in world/rooms.ts).
import type { Material, Mesh, Node, UnlitMaterial } from '../../engine/api/index.ts';
import { STONE_WAKE } from './stone';
import { DROP } from './shape';

/** How far each part of the chamber is woken (0 asleep, 1 awake): the Wardens risen, the towers risen out of the
 *  water, the crystals among the rocks lit (their glow and lights, houses/trials.ts), the rim's lantern lit, the fall
 *  running, the seam lit, the roof's cleft open, and the stone's (`STONE_WAKE`: its veins, its rise, its shards, its
 *  rings, the beam, the shockwave, and its shards' dance, s since it began, -1 none). */
export interface ChamberLook {
  statues: number; towers: number; crystals: number; lantern: number; fall: number; seam: number; crack: number;
  stone: {
    veins: number; afloat: number; shards: number | readonly number[]; rings: number; beam: number; shock: number;
    ripple?: number; dance: number;
  };
}

/** The chamber all asleep, or all awake. */
export const chamberAll = (awake: boolean): ChamberLook => {
  const k = awake ? 1 : 0;
  return {
    statues: k, towers: k, crystals: k, lantern: k, fall: k, seam: k, crack: k,
    stone: { veins: k, afloat: k, shards: k, rings: k, beam: k, shock: 0, ripple: 0, dance: -1 },
  };
};

/** how far under the water the Wardens' heads and the towers' tops are sunk asleep (m: the water is opaque, and
 *  sunk under the floor alone a Warden 34 m tall still stood across the drop) */
const SUNK = { statues: 2, towers: 2 };

/** What the room's waking moves, as found in it once it's built. */
interface WakeParts {
  /** each part raised from asleep to its place: its node and how far it's sunk asleep (m) */
  risers: { node: Node; sunk: number; kind: 'statues' | 'towers' }[];
  /** each part faded in: its material and its opacity awake, and which share fades it */
  faders: { material: Material; full: number; kind: 'fall' | 'seam' }[];
  /** the roof's cleft (opened by its scale) */
  crack: Node | null;
}

/** The chamber's waking: what it moves (none till its room's built), the look a cutscene asks for (null: as the save
 *  says), and whether this hero's chamber is awake (game/chamberWake.ts sets it). */
export const CHAMBER_WAKE: {
  parts: WakeParts | null; look: ChamberLook | null; isAwake: () => boolean; tick: ((dt: number) => void) | null;
} = { parts: null, look: null, isAwake: () => true, tick: null };

/** The meshes under `group` whose names start with one of `names`. */
function named(group: Node, names: readonly string[]): Mesh[] {
  const found: Mesh[] = [];
  group.traverse((o) => { if ((o as Mesh).isMesh && names.some((n) => o.name.startsWith(n))) found.push(o as Mesh); });
  return found;
}

/** How far `mesh`'s top stands over `y` (m), as built. */
function topOver(mesh: Mesh, y: number): number {
  mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox!.max.y + mesh.position.y - y;
}

/** The chamber's waking parts found in its built room `group`, each kept out of its merge; call before the merge. */
export function readyWake(group: Node): void {
  const risers: WakeParts['risers'] = [];
  for (const mesh of named(group, ['warden'])) {
    risers.push({ node: mesh, sunk: topOver(mesh, -DROP) + SUNK.statues, kind: 'statues' });
  }
  // Their tops differ by metres. Move both batches by the same distance to keep every shaft rooted.
  const towers = named(group, ['towers', 'tower crystals']);
  const sunk = Math.max(0, ...towers.map((mesh) => topOver(mesh, -DROP))) + SUNK.towers;
  for (const mesh of towers) risers.push({ node: mesh, sunk, kind: 'towers' });
  const faders: WakeParts['faders'] = [];
  for (const mesh of [...named(group, ['fall ']), ...named(group, ['crystal seam'])]) {
    const material = mesh.material as UnlitMaterial;
    faders.push({ material, full: material.opacity, kind: mesh.name.startsWith('fall') ? 'fall' : 'seam' });
  }
  const crack = group.getObjectByName('light crack') ?? null;
  for (const part of [...risers.map((r) => r.node), ...named(group, ['fall ', 'crystal seam']), crack]) {
    if (part) part.userData.moving = part.userData.noMerge = true;
  }
  for (const riser of risers) riser.node.userData.restY = riser.node.position.y;
  CHAMBER_WAKE.parts = { risers, faders, crack };
}

/** Eased in and out (0 to 1). */
const smooth = (t: number): number => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

/** The chamber as it's drawn now: the cutscene's look, else as the save says. */
export const chamberNow = (): ChamberLook => CHAMBER_WAKE.look ?? chamberAll(CHAMBER_WAKE.isAwake());

/** The chamber drawn as `look` says. */
export function lookChamber(look: ChamberLook): void {
  Object.assign(STONE_WAKE, look.stone);
  const parts = CHAMBER_WAKE.parts;
  if (!parts) return;
  for (const riser of parts.risers) {
    const k = smooth(look[riser.kind]);
    // (never hidden: drawn under the water asleep, so its pipeline is the room's from the start)
    riser.node.position.y = (riser.node.userData.restY as number) - riser.sunk * (1 - k);
    riser.node.updateMatrix();
  }
  for (const fader of parts.faders) {
    const k = smooth(look[fader.kind]);
    (fader.material as UnlitMaterial).opacity = fader.full * k;
  }
  if (parts.crack) {
    const k = smooth(look.crack);
    parts.crack.scale.setScalar(Math.max(0.001, k));
    parts.crack.updateMatrix();
  }
}
