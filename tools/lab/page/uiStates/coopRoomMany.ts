// `lab ui`'s `coopRoomMany` state (`../uiKit.ts` `Steps`): a room of 32 with 16 in it, its party list compact, in
// two columns where the dialog is wide.
import { closeCoopRoom, COOP_ROOM_CANARY, coopRoomShown, openCoopRoom } from '../uiCoopRoom';
import { caught } from '../uiKit';
import { STILL_CANARY } from '../uiCoopStill';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 186,
  open: (lab) => openCoopRoom(lab, false, false, { players: 16, max: 32 }),
  close: closeCoopRoom,
  check: (canary, lab) => coopRoomShown('coopRoomMany', canary, lab),
  canary: caught(COOP_ROOM_CANARY, STILL_CANARY),
};
export default STATE;
