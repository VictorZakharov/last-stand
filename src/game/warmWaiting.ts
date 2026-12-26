// What the lab's boot still waits on, by name (`window.__dev.warmWaiting`, dev builds): each piece `allWarm` asks for
// that isn't ready, so a boot that times out says which (a partner's boot in `lab coop --party 8` timed out at 180 s
// saying only "the warm-ups after the lobby weren't done").
import { ENEMIES, type EnemyId } from '../data/enemies';
import { BIOME_IDS } from '../data/biomes';
import { sceneOf, type RoomId } from '../data/houses';
import { isLazyFoe } from '../entities/bosses';
import { sculptPiecesBegun } from '../entities/models/form/sculpts';
import { biomeReady } from './biomeReady';
import { hallSlots } from './hall';
import { LAB_READIES, roomReady } from './roomsAhead';
import { warmingNote } from './warm';
import { ROOM_MARK } from '../world/roomMarks';
import { foeWarm } from './warmup';

/** A room's last step of its opening, as its marks on the browser's timeline have it (`library (worker answered ...
 *  at 3.2 s)`, roomMarks.ts), or that none was marked. */
function roomStep(id: RoomId): string {
  const marks = performance.getEntriesByType('mark').filter((mark) => mark.name.startsWith(`${ROOM_MARK}${sceneOf(id)}: `));
  const last = marks[marks.length - 1];
  if (!last) return `${id} (nothing marked)`;
  const what = last.name.slice(ROOM_MARK.length + sceneOf(id).length + 2);
  return `${id} (${what}, at ${(last.startTime / 1000).toFixed(1)} s)`;
}

/** The pieces not ready yet (`warming: fight 40% asked`, `hall: 1 of 3 heroes built`, `bosses: ...`, `biomes:
 *  ...`, `rooms: ...`): empty once everything the lab's boot waits for is. */
export function warmWaiting(): string[] {
  const waiting: string[] = [];
  const warming = warmingNote();
  if (warming) waiting.push(warming);
  const slots = hallSlots();
  const built = slots.filter((slot) => slot.hero).length;
  if (built < slots.length) waiting.push(`hall: ${built} of ${slots.length} heroes built`);
  const bosses = (Object.keys(ENEMIES) as EnemyId[]).filter((id) => isLazyFoe(id) && !foeWarm(id));
  // (with the pieces begun: ten bosses' sculpting outlasts the lab's 30 s of nothing moving on a laptop others share)
  if (bosses.length) waiting.push(`bosses: ${bosses.join(', ')} (${sculptPiecesBegun()} pieces begun)`);
  const biomes = BIOME_IDS.filter((id) => !biomeReady(id));
  if (biomes.length) waiting.push(`biomes: ${biomes.join(', ')}`);
  const rooms = LAB_READIES.filter((id) => !roomReady(id));
  if (rooms.length) waiting.push(`rooms: ${rooms.map(roomStep).join(', ')}`);
  return waiting;
}
