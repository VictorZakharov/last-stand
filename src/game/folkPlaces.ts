// Where the folk who work about their rooms are (Bertram, Odo; Brother Hollis's rounds say his own): each is talked to
// where he is, so what E, a click and his name are on goes with him.
import { villagerFor, offDuty } from '../chess/villagers';
import { headingHome } from '../world/chessVisit';
import type { VillageObject } from '../data/village';
import type { Node } from '../engine/api/index.ts';
import { castleBodies, castleHeads } from '../world/castle/talking';
import { G } from '../state';

/** His body as he goes about his work, or none for one who doesn't, or isn't in his room yet. */
export function walkerOf(him: VillageObject): Node | undefined {
  const room = him.room ? G.arena.rooms?.[him.room] : undefined;
  return him.id === 'shopCounter' ? room?.odo?.()?.root : him.id === 'keeper' ? room?.keeper?.()?.root : castleBodies.get(him.id);
}

/** The joint his head turns on, or none while he isn't in his room. */
export function headOf(him: VillageObject): Node | null | undefined {
  const room = him.room ? G.arena.rooms?.[him.room] : undefined;
  return him.id === 'scholar' ? room?.folk?.()?.head
    : (him.id === 'shopCounter' ? room?.odo?.() : him.id === 'keeper' ? room?.keeper?.() : undefined)?.joints.head ?? castleHeads.get(him.id);
}

/** the place each is met at while he isn't there to follow (at a game of chess, whose board has E there) */
const usual = new Map<string, readonly [number, number]>();

/** `him` put where he is now. */
export function keepWithHim(him: VillageObject): void {
  if (him.use !== 'talk') return;
  const root = walkerOf(him), person = villagerFor(him.id);
  if (!root) return;
  if (!usual.has(him.id)) usual.set(him.id, [him.at[0], him.at[1]]);
  // (on his way back from a game he's beside the hero again: with his place left behind the bar, E did nothing there)
  const playing = person && offDuty(person) && !headingHome(person);
  [him.at[0], him.at[1]] = playing ? usual.get(him.id)! : [root.position.x, root.position.z];
}
