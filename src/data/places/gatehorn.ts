// The Homeward Horn over the gate by the crypt's way, where Odo hung it (his quest: game/atticQuest.ts): the beam it
// hangs from, its post's foot where a hero may sound it.
import { ENTRANCES, type VillageObject } from '../village';

/** the beam across the way's gap: how far its posts stand from the middle, how high it is over the ground, how far in
 *  from the palisade's line (m), and how much larger than a man's own the horn is seen to be from the ground */
// (a number of its own, 0.42 m inside `GAP_HALF`: village.ts reads every place as it loads, before it has its own)
export const GATE_HORN = { half: 3.78, high: 4.35, in: 0.55, size: 2.1 };

/** A point of the gate's frame (across, up, toward the village: m) in the village's. */
export function atGate(across: number, up: number, inward: number): [x: number, y: number, z: number] {
  const { gap: [x, z], out: [ox, oz] } = ENTRANCES.crypt;
  return [x + oz * across - ox * inward, up, z - ox * across - oz * inward];
}
/** the way into the village from it (rad about y) */
export const gateFacing = (): number => Math.atan2(-ENTRANCES.crypt.out[0], -ENTRANCES.crypt.out[1]);

export const place = (): VillageObject => {
  const [x, , z] = atGate(GATE_HORN.half, 0, GATE_HORN.in), [sx, , sz] = atGate(GATE_HORN.half - 0.35, 0, GATE_HORN.in + 0.95);
  return {
    id: 'gateHorn', use: 'gateHorn', name: 'The Homeward Horn', verb: 'Pull the cord',
    at: [x, z], stand: [sx, sz], reach: 1.5, label: 2.1, tall: 2.6,
  };
};
