// `lab coop --scenarios attic`' side on each page (node/coopAttic.mjs): the hall's ladder climbed by one of a party
// (`climbSaid`, `showClimb` in game/ladderClimb.ts), as each game shows him, and each game's own horn over the gate.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import type { RoomId } from '../../../src/data/houses';
import { ATTIC, climbToAttic } from '../../../src/game/atticQuest';
import { climbedTo } from '../../../src/game/ladderClimb';
import { leaveRoom } from '../../../src/game/rooms';
import { villageObject } from '../../../src/game/village';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { groundHeight } from '../../../src/world/ground';
import { gateHornNode } from '../../../src/world/places/gatehorn';
import type { Player } from '../../../src/entities/player';
import type { Lab } from './lab';

/** where the watcher stands off the ladder's stand, down the hall (m) */
const WATCHES = { x: -2.2, z: -2.6 };

/** This game's hero with Odo's quest done or never begun, stood at the ladder's foot or down the hall to watch it. */
export function coopAtticStand(_lab: Lab, { done, climbs }: { done: boolean; climbs: boolean }): void {
  G.profile.questAttic = done ? ATTIC.done : ATTIC.none;
  const [sx, sz] = villageObject('atticLadder')!.stand;
  const x = sx + (climbs ? 0 : WATCHES.x), z = sz + (climbs ? 0 : WATCHES.z);
  const facing = climbs ? Math.PI : Math.atan2(sx - x, sz - z);
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  faceCamera(facing);
  settleCamera(G.player.pos);
}

/** This game's hero sent up the ladder, or back down it out of the attic. */
export function coopAtticClimb(_lab: Lab, { up }: { up: boolean }): void {
  if (up) climbToAttic(); else leaveRoom();
}

/** A hero as a game shows him: where his body is (world, m), whether he's drawn, whether he's posed on the ladder. */
interface ClimberSeen { at: [number, number, number]; shown: boolean; climbs: boolean }
/** What this game shows: its own hero and its copy of the first partner, and whether its horn hangs over the gate. */
export interface AtticSeen {
  mode: string; room: RoomId | null; up: number | null; held: boolean; lift: number; own: ClimberSeen;
  partner: ClimberSeen | null; horn: boolean;
}

const _at = new Vec3();
function seen(p: Player): ClimberSeen {
  p.model.root.getWorldPosition(_at);
  return { at: [_at.x, _at.y, _at.z], shown: p.obj.visible, climbs: !!p.climb };
}

/** What this game shows now. */
export function coopAtticSeen(): AtticSeen {
  const partner = G.players.find((p) => !p.local);
  return {
    mode: G.mode, room: G.arena.room, up: climbedTo(), held: G.player.seized, lift: G.player.lift,
    own: seen(G.player), partner: partner ? seen(partner) : null, horn: !!gateHornNode()?.visible,
  };
}
