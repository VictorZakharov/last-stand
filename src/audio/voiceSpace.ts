// How big a space a voice rings in. A house of the village is one room; a floor of the castle is ten or more, and the one the
// speaker stands in is what's heard (from the owner: "too much echo when talking to people inside the keep, make it
// realistic": taken as one box 32 m by 24, the whole floor rang for over six seconds behind every word).
import { CELLAR_PLAN, CELLARS_HIGH } from '../data/castleCellars';
import { HIGH_CEILING, HIGH_PLAN } from '../data/castleHigh';
import { ceilingOf, floorOf, KEEP_ROOMS, keepRoomAt } from '../data/castleRooms';
import { HOUSES, type RoomId } from '../data/houses';
import type { PlanRoom } from '../data/castlePlans';

/** A space a voice rings in: how far it is across, along and up (m), how long it rings (s), and how loud that is against the
 *  voice from close by. */
export interface VoiceSpace { id: string; across: number; along: number; high: number; decay: number; wet: number }

/** the village's rooms: how loud their ring is, and how long it is by their size */
const HOUSE = { wet: 0.18, least: 0.16, aCubicMetre: 0.001 };
/** The castle's: a furnished room rings little and soon stops; the biggest rings `most` seconds longer at the outside, a
 *  room of `half` cubic metres half of that. (Its rugs, hangings and folk take up what bare stone would give back.) */
const FURNISHED = { wet: 0.1, least: 0.16, most: 0.62, half: 900 };
/** the cellars': bare vaults, with nothing hung in them */
const VAULTED = { wet: 0.13, least: 0.3, most: 0.7, half: 500 };

/** A room's space by its walls' faces and its height. */
function spaceOf({ id, west, east, north, south }: PlanRoom, high: number, kind: typeof FURNISHED): VoiceSpace {
  const [across, along] = [east - west, south - north];
  const volume = across * along * high;
  const decay = kind.least + (kind.most * volume) / (volume + kind.half);
  return { id, across, along, high, decay, wet: kind.wet };
}

/** A whole house as one space. */
function houseSpace(room: RoomId): VoiceSpace {
  const { half: [x, z], high } = HOUSES[room];
  const decay = HOUSE.least + HOUSE.aCubicMetre * (4 * x * z * high);
  return { id: room, across: 2 * x, along: 2 * z, high, decay, wet: HOUSE.wet };
}

/** The space a voice at (x, z), its feet `y` up, rings in; none out of doors. In a doorway, no room's: the last it was in is
 *  kept (`undefined`). */
export function spaceAt(room: RoomId, x: number, z: number, y: number): VoiceSpace | null | undefined {
  switch (room) {
    // (the open ward's sky isn't a ceiling)
    case 'castle': return null;
    case 'castleKeep': {
      const on = keepRoomAt(x, z, y > floorOf(KEEP_ROOMS.riders) - 1);
      return on ? spaceOf(on, ceilingOf(on) - floorOf(on), FURNISHED) : undefined;
    }
    case 'castleHigh': {
      const on = HIGH_PLAN.roomAt(x, z, false);
      return on ? spaceOf(on, HIGH_CEILING, FURNISHED) : undefined;
    }
    case 'castleCellars': {
      const on = CELLAR_PLAN.roomAt(x, z, false);
      return on ? spaceOf(on, CELLARS_HIGH, VAULTED) : undefined;
    }
    default: return houseSpace(room);
  }
}
