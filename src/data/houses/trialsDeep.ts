// The Guardian's Deep, where the Trial is fought (the Trials, part 2; its island built by world/houses/trialsDeep.ts): a
// room as a house's is, but walked into from no door of the village. The Waking Stone's Begin lifts the hero out of the
// stone chamber and sets him down here (game/trialRise.ts), and the trial won, lost or left puts him back before the
// stone (`from`). An island of rock in a far greater cavern than the chamber's (Kenneth's round 15: "boss fight should
// not be happning in the cave lobby, it should be happning somehwere else, but similar spot with island, but much
// larger"), built only as a trial first needs it (`later`). Read by data/houses.ts with every other house's file in
// this folder: its place in `ROOM_IDS` is on the wire (net/protocol.ts' `trials-deep-1`).
import type { House } from '../houses';
import { CAMERA } from '../balance';

declare module '../houses' {
  interface RoomIds { trialsDeep: true }
}

/** the Deep's island: how far it reaches round its middle (m, before its lumps and crevices), and where he's set down
 *  (in its frame: x across, z toward its front) and faces, the stone before him */
export const DEEP = { name: 'The Guardian\'s Deep', reach: 30, arrive: { x: 0, z: 21, facing: Math.PI } };

export const HOUSE: House = {
  id: 'trialsDeep', name: DEEP.name, half: [DEEP.reach + 1, DEEP.reach + 1], high: 66,
  // (more of it seen from above than the chamber as he comes in: the fight reaches 18 m round the stone; in as close
  // as anywhere by the wheel, as the chamber's)
  zoom: { least: CAMERA.minZoom, most: 1.6, start: 0.95 },
  from: 'trials', later: true,
  inside: DEEP.arrive,
  // (the way back to the chamber: the trial called off, a ring of light behind where he was set down)
  out: { name: 'The way back', verb: 'Leave the trial', at: [0, 24.6], stand: [0, 23.4] },
};
