// The doors a walk of `lab mapwalk` goes through: each only from the floor it's on. From the galleries over the keep's
// door he was let out through the floor (from play: "how did he reach keep's door from the 2nd floor ?"): a door that
// named no floor was on whichever he stood on, and the walk still ended where the map said, so nothing here saw it.
import { UPPER } from '../../../src/data/castleKeep';
import { HOUSE_OBJECTS, HOUSES, type RoomId } from '../../../src/data/houses';
import { VILLAGE_OBJECTS, type VillageObject } from '../../../src/data/village';
import { roomHere } from '../../../src/game/rooms';
import { G } from '../../../src/state';
import { groundHeight, onStorey } from '../../../src/world/ground';
import type { Lab } from './lab';
import { KEEP_EXIT } from './mapWalks';

/** how far past a door's reach he may stand as he goes through (m), and how far off its floor (m) */
const PAST_REACH = 0.6;
const FLOOR_OFF = 1.2;
/** how long E is held at a door he must not be let out by (frames): longer than any door takes */
const HOLDS = 150;

/** Where a door leads from its room, or undefined where it's none. */
function leadsTo({ use, into, room }: VillageObject): RoomId | null | undefined {
  if (use === 'enter') return into;
  return use === 'leave' && room ? HOUSES[room].from ?? null : undefined;
}

/** Every door and the floor its data gives it, read before a canary moves one. */
const DOORS = [...VILLAGE_OBJECTS, ...HOUSE_OBJECTS]
  .filter((object) => leadsTo(object) !== undefined)
  .map((object) => ({ object, floor: object.floor }));

/** He as a frame left him: in which room, where, and how high he stands. */
interface Stood {
  room: RoomId | null;
  x: number;
  z: number;
  high: number;
}

/** Where he stands now. */
function stoodNow(): Stood {
  const { x, z } = G.player.pos;
  return { room: roomHere() ?? null, x, z, high: groundHeight(x, z) };
}

/** The doors of a walk, read a frame at a time. */
export class DoorsTaken {
  /** each time he left a room by no door on his own floor */
  readonly problems: string[] = [];
  private last = stoodNow();
  /** Every place in order, including a return to the ward from the keep. */
  readonly places: string[] = [this.last.room ?? 'village'];
  /** the heights of the doors by him that name no floor: the lower one's there, read while he's in their place */
  private readonly lower = new Map<string, number>();

  constructor(private readonly walk: string) {
    this.noteLower(this.last);
  }

  /** A frame of the walk. */
  read(): void {
    const now = stoodNow(), { last } = this;
    this.last = now;
    this.noteLower(now);
    if (now.room === last.room) return;
    this.places.push(now.room ?? 'village');
    const by = DOORS.filter(({ object }) => (object.room ?? null) === last.room && leadsTo(object) === now.room
      && Math.hypot(object.at[0] - last.x, object.at[1] - last.z) < object.reach + PAST_REACH);
    const floorOf = ({ object, floor }: (typeof DOORS)[number]): number => floor ?? this.lower.get(object.id) ?? 0;
    if (by.some((door) => Math.abs(floorOf(door) - last.high) < FLOOR_OFF)) return;
    const near = by.map((door) => `${door.object.name}, ${floorOf(door).toFixed(1)} m up`).join('; ') || 'none by him';
    this.problems.push(`${this.walk}: he went from ${last.room ?? 'the village'} to ${now.room ?? 'the village'} from `
      + `${last.high.toFixed(1)} m up, by no door on his floor (${near})`);
  }

  private noteLower({ room, x, z }: Stood): void {
    for (const { object, floor } of DOORS) {
      const [atX, atZ] = object.at;
      if (floor !== undefined || (object.room ?? null) !== room) continue;
      if (Math.hypot(atX - x, atZ - z) > object.reach + PAST_REACH) continue;
      this.lower.set(object.id, onStorey(false, () => groundHeight(atX, atZ)));
    }
  }
}

/** Check both gallery starts after collisions settle. At the very edge of reach E did nothing even with the bug. */
export function checkAboveDoor(): void {
  const { room, x, z, high } = stoodNow();
  const { at, reach } = KEEP_EXIT;
  const far = Math.hypot(x - at[0], z - at[1]);
  if (room !== 'castleKeep' || Math.abs(high - UPPER.top) >= FLOOR_OFF || far >= reach) {
    throw new Error(`lab: mapwalk: expected the gallery over the door, got ${room}, ${high} m up, ${far} m away`);
  }
}

/** The keep's way out put on the galleries over it for as long as `does` takes, as it was for one up there. */
export async function withDoorUpstairs(does: () => Promise<void>): Promise<void> {
  const { floor } = KEEP_EXIT;
  KEEP_EXIT.floor = UPPER.top;
  try {
    await does();
  } finally {
    KEEP_EXIT.floor = floor;
  }
}

/** E held where he stands: whether he's still in the room he was in. */
export async function staysHolding(lab: Lab): Promise<boolean> {
  const room = roomHere();
  const rooms = await lab.step(HOLDS, () => ({ keys: ['e'] }), () => roomHere());
  await window.__labClock.realFrame();
  await lab.step(2);
  return rooms.every((here) => here === room) && roomHere() === room;
}
