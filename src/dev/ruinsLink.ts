// The ruins' waking (PR 1637's preview seed: that PR lays the court and the stair's rubble anew): `?at=ruins` stands the
// hero at the sunken stair with the Sunken Key in hand and the ruins asleep, once the lobby is open (a first visit: once
// a hero is chosen), so E held there plays their cutscene (game/ruinsWake.ts); a reload sets it again. He turns the key
// himself: the browser lets no music play before a press. His quest is put at that step in this host's own save. It lives
// in the developer mode (a PR's preview, a dev build), so it is in no production build.
import { Vec3 } from '../engine/api/index.ts';
import { faceCamera, settleCamera } from '../core/renderer';
import { CRACK, CRACK_OUT } from '../data/sunkenTrials';
import { forgetDiscovered } from '../game/discovered';
import { roomHere } from '../game/rooms';
import { isReadying } from '../game/warm';
import { groundHeight } from '../world/ground';
import { G } from '../state';
import { heroSelectOpen } from '../ui/heroSelect';
import { loadingLeft } from '../ui/loading';

/** Him at the stair's head, facing down it, the camera behind him there at once. */
function atTheStair(): void {
  const x = CRACK.x + Math.sin(CRACK.facing) * CRACK_OUT;
  const z = CRACK.z + Math.cos(CRACK.facing) * CRACK_OUT;
  const facing = CRACK.facing + Math.PI;
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  faceCamera(facing);
  settleCamera(G.player.pos);
}

/** The key in hand at the sleeping ruins, once the lobby is open, when the link asks (`?at=ruins`). */
export function startRuinsLink(): void {
  const query = new URLSearchParams(location.search);
  if (query.get('at') !== 'ruins' || query.has('room')) return;
  const enter = (): void => {
    if (G.mode !== 'menu' || roomHere()) return;
    // (a return's boot moves him to his place in the lobby while the fight readies: placed once nothing is readying)
    if (heroSelectOpen() || G.arena.hallShown || isReadying()) {
      requestAnimationFrame(enter);
      return;
    }
    forgetDiscovered('ruins');
    (G as unknown as { trialsQuest: { setRuins: (state: 'key') => void } }).trialsQuest.setRuins('key');
    atTheStair();
  };
  void loadingLeft.then(enter);
}
