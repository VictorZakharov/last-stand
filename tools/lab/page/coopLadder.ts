// `lab coop --scenarios ladder`'s side on each page (node/coopLadder.mjs): a partner on a watchtower's ladder is seen
// climbing it.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { fromTower, ladderId, TOWER, TOWERS } from '../../../src/data/watchtowers';
import { climbing, ladderPlant } from '../../../src/game/watchtowers';
import { goUse, villageObject } from '../../../src/game/village';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { input, spendPress } from '../../../src/core/input';
import { groundHeight } from '../../../src/world/ground';
import type { Lab } from './lab';

/** This game's hero stood `back` m out from tower `index`'s ladder, facing it, his camera behind him. */
export function coopStandByLadder(_lab: Lab, { index, back }: { index: number; back: number }): void {
  const tower = TOWERS[index], facing = tower.turn + Math.PI;
  const [x, z] = fromTower(tower, [0.6, TOWER.half + back]);
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  faceCamera(facing);
  settleCamera(G.player.pos);
}

/** This game's hero sent to use tower `index`'s ladder, as E, a click or the touch Use button sends him. */
export function coopUseLadder(_lab: Lab, { index, down = false }: { index: number; down?: boolean }): void {
  goUse(villageObject(ladderId(TOWERS[index].id, down))!);
}

/** Where this game's hero is on a ladder, and his partner's copy (its body's height, m). */
export interface LadderSeen { climbing: boolean; y: number; partner: { onLadder: boolean; y: number } | null }

/** Read the climber’s position on this player’s copy of the ladder. */
export function coopLadderSeen(): LadderSeen {
  const partner = G.players.find((p) => !p.local);
  const height = (p: typeof G.player): number => p.ladder?.y ?? p.obj.position.y;
  return {
    climbing: climbing(), y: height(G.player),
    partner: partner ? { onLadder: !!partner.ladder, y: height(partner) } : null,
  };
}

/** This game's hero takes hold of tower `index`'s ladder as E does (nothing sends him on), and whether he did: held by
 *  a partner's boots or hands, it isn't there to be used. */
export function coopTakeLadder(_lab: Lab, { index, down = false }: { index: number; down?: boolean }): boolean {
  const ladder = villageObject(ladderId(TOWERS[index].id, down))!;
  if (ladder.away?.()) return false;
  input.pressed.add('e');
  goUse(ladder);
  spendPress('e');
  return climbing();
}

/** `--canary`: the partners' ladders forgotten, as a game that never read them. */
export function coopLadderUnheard(): void {
  ladderPlant.partnersUnheard = true;
}
