// Hollis's lost-parchment scavenger hunt (issue #929): pure tuning data, no behaviour.
// Ten parchments scattered round the village and its houses' rooms; find them all and
// the House of Records' shelf bears Hollis's Circlet: +2% movement speed, every hero, forever.
import type { RoomId } from '../houses';
import { NOTICE, YARD, yardToWorld } from '../village';
import { grown } from '../villageGrown';

export interface ParchmentSpot {
  id: string;
  /** short hint Hollis gives (never a coordinate dump: a place as the village names it) */
  hint: string;
  /** where it lies: the village, or a house's room (its frame, x across, z back(-) to door(+)) */
  room?: RoomId;
  at: [number, number];
  /** where the hero stands to take it, where the default (0.6 m on toward +z) is in something (the notice board) */
  stand?: [number, number];
  /** the grass cleared round it out of doors, so it lies on bare earth (world/village.ts's meadow mask) */
  bare?: boolean;
  /** by what stood as it did as the village grew (the yard and its road): laid there, never moved out with the rest */
  stays?: boolean;
}

/** the ten as laid out, before the village grew */
const LAID: readonly ParchmentSpot[] = [
  { id: 'fountain', hint: 'where the water remembers', at: [2.2, 6.2] },
  // (behind the board on the bare trodden ground by its lamp: in the grass beside it, it was hidden, from play)
  { id: 'notice', hint: 'behind the board that teaches', at: [NOTICE.x, NOTICE.z - 0.93],
    stand: [NOTICE.x, NOTICE.z - 1.55], bare: true },
  { id: 'campfire', hint: 'where parties gather', at: [-20.8, 0.1] },
  // (on the road before the gate: moved out with the village, it lay across the road's end, half of it off the cobbles)
  { id: 'yardgate', hint: 'by the yard where shades spar', at: yardToWorld(YARD.gateAt - 0.6, -YARD.halfZ - 0.9), stays: true },
  { id: 'cryptway', hint: 'on the road to the crypt', at: [16.0, -6.4] },
  { id: 'forestway', hint: 'on the road to the thornwood', at: [-15.2, 5.4] },
  { id: 'hallstair', hint: 'at the foot of the great stair', at: [2.2, -5.7] },
  { id: 'library', hint: 'among Hollis’s own shelves', room: 'library', at: [3.4, -2.2] },
  { id: 'records', hint: 'where the ledgers sleep', room: 'records', at: [-2.6, 0.6] },
  { id: 'tavern', hint: 'behind Bertram’s bar', room: 'tavern', at: [1.8, -1.4] },
];
/** the ten, in a fixed order (the tracker's count is of these: collected of ten): out of doors, each where it was laid
 *  in the village grown (data/villageGrown.ts) */
export const PARCHMENTS: readonly ParchmentSpot[] = LAID.map((spot) => spot.room || spot.stays ? spot
  : { ...spot, at: grown(spot.at), stand: spot.stand && grown(spot.stand) });

export const HOLLIS_QUEST = {
  id: 'hollis-parchment',
  title: 'Hollis’s Lost Parchments',
  giver: 'Brother Hollis',
  need: 10,
  rewardShort: '+2% movement speed, every hero, forever',
  rewardItem: 'Hollis’s Circlet',
  blurb: 'Ten pages torn from the charters lie scattered round the village and its houses. Bring them all home.',
} as const;
