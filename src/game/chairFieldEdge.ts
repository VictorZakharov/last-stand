// The chair field's way back (PR 1537's demonstration, data/houses/chairs.ts): past the tape round the field
// (world/chairTape.ts) a countdown is shown, and at its end he's taken back to the village, out on the square where
// the room's way leads, said over his head as it runs (ui/chairFieldSay.ts). Stepped back inside the tape before it
// ends, it's called off and the warning taken down.
import { G } from '../state';
import { leaveRoom } from './rooms';
import { sayTeleport } from '../ui/chairFieldSay';
import { TAPE } from '../data/houses/chairs';

/** The lab's switch: `cancels` false (its canary) leaves the countdown running once begun, inside or out. */
export const CHAIR_EDGE = { cancels: true };

/** how long he's stood past the tape (s), 0 inside it */
let past = 0;

/** Whether he stands past the tape. */
export function pastTape(x: number, z: number): boolean {
  return Math.max(Math.abs(x), Math.abs(z)) > TAPE.at;
}

/** A frame in the chair field's room: the countdown past the tape run, shown, called off or ended. */
export function stepChairFieldEdge(dt: number): void {
  if (G.arena.room !== 'chairs') {
    past = 0;
    sayTeleport(0);
    return;
  }
  const out = pastTape(G.player.pos.x, G.player.pos.z);
  if (!out && past > 0 && CHAIR_EDGE.cancels) {
    past = 0;
    sayTeleport(0);
    return;
  }
  if (!out && past === 0) return;
  past += dt;
  if (past >= TAPE.seconds) {
    past = 0;
    sayTeleport(0);
    leaveRoom();
    return;
  }
  sayTeleport(Math.ceil(TAPE.seconds - past));
}
