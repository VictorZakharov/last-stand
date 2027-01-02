// `lab coop --scenarios lodger-doors`' side on each page (node/coopLodgerDoors.mjs): the Ember & Oak's upstairs doors,
// which must stand alike in both games.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { setAloft } from '../../../src/world/ground';
import { TAVERN_LOFT } from '../../../src/data/houses/tavern';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { doorLine } from '../../../src/world/tavernDoors';
import { TAVERN_LEAF } from '../../../src/world/tavernLoft';
import { coopInspectView } from './coopInspect';
import { builtRoom } from './roomFrame';
import type { Lab } from './lab';

/** the doors as the party has them (an A/B's older side has none, and a missing file would stop the page loading
 *  there) */
interface DoorsLive {
  lodgerDoors: { open: boolean[]; ask(k: number, open: boolean): void };
}
const live = import.meta.glob<DoorsLive>('../../../src/world/tavernDoorsLive.ts');
const doorsOf = async () => (await Object.values(live)[0]()).lodgerDoors;

/** the door the two share: the second room's, which swings the widest */
const DOOR = 1;

/** This game's hero stood in the corridor before door 2, or inside by it in its very way; the door used, if `uses`. */
export async function coopLodgersDoor(_lab: Lab, { inside, uses }: { inside: boolean; uses: boolean }): Promise<void> {
  const { door } = TAVERN_LOFT.rooms[DOOR], z = TAVERN_LOFT.corridor.back + (inside ? -0.95 : 0.75);
  setAloft(true);
  G.player.walkTo = null;
  G.player.sitting.clear();
  G.player.place(new Vec3(door, TAVERN_LOFT.top, z), inside ? 0 : Math.PI);
  faceCamera(inside ? 0 : Math.PI);
  settleCamera(G.player.pos);
  if (!uses) return;
  const doors = await doorsOf();
  doors.ask(DOOR, !doors.open[DOOR]);
}

/** How door 2 stands in this game: as the party has it, its leaf as drawn (rad), and how near the leaf each hero is. */
export async function coopLodgersDoorSeen(): Promise<{ open: boolean; at: number; nearest: number }> {
  const { door: x, hinge, open } = TAVERN_LOFT.rooms[DOOR];
  const leaf = builtRoom('tavern').group.getObjectByName(`${TAVERN_LEAF} ${DOOR + 1}`)!;
  const at = -leaf.rotation.y * hinge;
  const { px, pz, ex, ez } = doorLine({ x, hinge, open, number: DOOR + 1 }, at, -1, 0.1);
  const off = G.players.map(({ pos }) => {
    const [rx, rz, lx, lz] = [pos.x - px, pos.z - TAVERN_LOFT.corridor.back - pz, ex - px, ez - pz];
    const share = Math.max(0, Math.min(1, (rx * lx + rz * lz) / (lx * lx + lz * lz)));
    return Math.hypot(rx - lx * share, rz - lz * share);
  });
  return { open: (await doorsOf()).open[DOOR], at, nearest: Math.min(...off) };
}

/** Every door asked to stand shut if it's one of `shut`, open if not, as using it does. */
export async function coopLodgersAsk(_lab: Lab, { shut }: { shut: number[] }): Promise<void> {
  const doors = await doorsOf();
  TAVERN_LOFT.rooms.forEach((_, k) => doors.ask(k, !shut.includes(k)));
}

/** Every door as this game has it, and its leaf as drawn (rad open). */
export async function coopLodgersDoorsSeen(): Promise<{ open: boolean; at: number }[]> {
  const { open } = await doorsOf(), { group } = builtRoom('tavern');
  return TAVERN_LOFT.rooms.map((_, k) => (
    { open: open[k], at: Math.abs(group.getObjectByName(`${TAVERN_LEAF} ${k + 1}`)!.rotation.y) }));
}

/** The canary: this game never asks the host how the doors stand. */
export async function coopLodgersDeaf(): Promise<void> {
  Object.assign(await doorsOf(), { heed: () => undefined });
}

/** how far along the corridor each stands from the door he's pictured by, and how far off its wall (m) */
const PICTURED = { along: 1.5, off: 1.1 };

/** This game's hero stood in the corridor to `side` of door 2, looking at it over his shoulder; 0, the view put back.
 *  */
export async function coopLodgersLook(lab: Lab, { side }: { side: -1 | 0 | 1 }): Promise<void> {
  await coopInspectView(lab, { view: side ? 'third' : 'top' });
  if (!side) return;
  const { door } = TAVERN_LOFT.rooms[DOOR], x = door + side * PICTURED.along;
  const facing = Math.atan2(door - x, -PICTURED.off);
  setAloft(true);
  G.player.place(new Vec3(x, TAVERN_LOFT.top, TAVERN_LOFT.corridor.back + PICTURED.off), facing);
  faceCamera(facing);
  settleCamera(G.player.pos);
}
