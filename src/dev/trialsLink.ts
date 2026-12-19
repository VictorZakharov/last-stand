// The Trials' link (first PR 1518's preview seed, the top view's zoom there): `?at=trials` takes the hero down into
// the Stone Chamber once the lobby is open (a first visit: once a hero is chosen) and stands him before the Waking
// Stone, and `?at=deep` goes on into the Guardian's Deep, so their camera can be tried without the walk, the quest or
// the key. The way down is taken as open and the chamber as awake for this page alone (`openRuinsForPage`,
// `wakeChamberForPage`): his save keeps the quest where it was. It lives in the developer mode (a PR's preview, a dev
// build), so it is in no production build.
import { Vec3 } from '../engine/api/index.ts';
import { faceCamera, settleCamera } from '../core/renderer';
import { enterRoom, roomHere } from '../game/rooms';
import { openRuinsForPage, wakeChamberForPage } from '../game/trialsQuest';
import { villageObject } from '../game/village';
import type { RoomId } from '../data/houses';
import { G } from '../state';
import { isReadying } from '../game/warm';
import { heroSelectOpen } from '../ui/heroSelect';
import { loadingLeft } from '../ui/loading';

/** the room each `?at=` names */
const ROOMS: Record<string, RoomId> = { trials: 'trials', deep: 'trialsDeep' };
/** how long a room is waited for once asked (ms): a return's boot readies the fight first, 20 s and more */
const WAIT_MS = 60000;
/** the least time between two asks (ms): an ask's bar starts a frame or more after it */
const ASK_EVERY_MS = 1000;

/** Stand him before the Waking Stone, facing it, the camera behind him there at once. */
function beforeTheStone(): void {
  const stone = villageObject('trialStone');
  if (!stone?.stand) return;
  const [x, z] = stone.stand;
  const facing = Math.atan2(stone.at[0] - x, stone.at[1] - z);
  G.player.place(new Vec3(x, G.player.pos.y, z), facing);
  faceCamera(facing);
  settleCamera(G.player.pos);
}

/** Into `id` and `then` once he stands there, or give up after `WAIT_MS`. A way in is taken only if he still stands
 *  where he asked for it once its room is ready (`stillAsked` in game/rooms.ts), and a return's boot moves him to
 *  his place in the lobby while the fight readies, so it's asked again from where he stands whenever nothing is
 *  readying: asked once, the bar ran and he stayed in the village (from play: "did not teleport me into trials after
 *  progress bar saying teleporting finished"). */
function into(id: RoomId, then: () => void): void {
  const until = performance.now() + WAIT_MS;
  let asked = -Infinity;
  const check = (): void => {
    if (roomHere() === id) {
      then();
      return;
    }
    if (G.mode !== 'menu' || performance.now() > until) return;
    if (!isReadying() && performance.now() - asked > ASK_EVERY_MS) {
      asked = performance.now();
      G.player.walkTo = null;
      enterRoom(id);
    }
    requestAnimationFrame(check);
  };
  check();
}

/** Into the Stone Chamber, or on into the Deep, once the lobby is open, when the link asks (`?at=trials|deep`). */
export function startTrialsLink(): void {
  const query = new URLSearchParams(location.search);
  const room = ROOMS[query.get('at') ?? ''];
  if (!room || query.has('room')) return;
  openRuinsForPage();
  wakeChamberForPage();
  const enter = (): void => {
    if (G.mode !== 'menu' || roomHere()) return;
    if (heroSelectOpen() || G.arena.hallShown) {
      requestAnimationFrame(enter);
      return;
    }
    into('trials', () => {
      if (room === 'trials') beforeTheStone();
      else into(room, () => {});
    });
  };
  void loadingLeft.then(enter);
}
