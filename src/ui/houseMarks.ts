// Co-op: a partner gone into one of the village's houses (game/rooms.ts) is shown to the others outside, as he isn't
// drawn there (`syncAway`): his name over the house's door, as the partners' name tags look (a label in the world's
// overlay, ui/overlay), a dot at its door on the minimap, and his name under the house's on the village's map
// (ui/villageMap.ts reads `partnersByHouse`). Read from the room each partner's state says (net/session.ts
// `partnersInHouses`): nothing new is sent.
import { G } from '../state';
import { HOUSES, ROOM_IDS, houseDoor, type RoomId } from '../data/houses';
import { COTTAGES } from '../data/village';
import { Vec3 } from '../engine/api/index.ts';
import { questFound } from '../game/hollisQuest';
import { trialsStarted } from '../game/trialsQuest';
import { hollisAwaits, updateSealedDoorMark } from './sealedDoorMark';
import { OUTLINE } from './overlay/paint';
import { partnersInHouses } from '../net/session';
import { isCoop } from '../net/role';
import { groundHeight } from '../world/ground';
import { anchorLabel, textArt } from './floaters';
import { ORDER, type Label } from './overlay/layer';
import { ALLY_NAME } from './overlay/bars';
import { nameOf } from './coop';
import { showWhoIsInside } from './villageMap';

/** how high over the door's foot the marker stands (m): over the sign on its head */
const MARK_HIGH = 4.5;

/** each house's marker over its door, and what it last said */
const marks = new Map<RoomId, { label: Label; says: string }>();
/** the partners in each house this frame, by name */
let byHouse = new Map<RoomId, string[]>();

/** Whether the village outside is what this game shows now (not a house's room, the hall, nor a run). */
const outside = (): boolean => G.mode === 'menu' && G.arena?.place === 'village' && !G.arena.hallShown && !G.arena.room;

/** The partners in each house now, by name (the village's map). */
export const partnersByHouse = (): ReadonlyMap<RoomId, readonly string[]> => byHouse;

/** House `id`'s marker as drawn, and what it says (tools/lab `coop --scenarios houses`). */
export const houseMarkOf = (id: RoomId): { label: Label; says: string } | undefined => marks.get(id);

/** The marker over house `id`'s door, made as it's first wanted. */
function markOf(id: RoomId): { label: Label; says: string } {
  let m = marks.get(id);
  if (m) return m;
  const door = houseDoor(id);
  const label = anchorLabel(ORDER.tag, () => (byHouse.has(id) && outside()
    ? { x: door.x, y: groundHeight(door.x, door.z) + MARK_HIGH * (COTTAGES[HOUSES[id].cottage ?? -1]?.size ?? 1), z: door.z } : null), true);
  m = { label, says: '' };
  marks.set(id, m);
  return m;
}

/** The hand-in marker over the library's door while the hunt waits on Hollis (issue #1186): a big gold
 *  "Hollis · Collect reward ▼" in the tutorial marker's look (`game/tutorial.ts`), stood over the door as high as a
 *  partner's tag and shown only with every page found and the hero outside in the village. Its art is painted once;
 *  the anchor hides it everywhere else. */
let handIn: Label | null = null;
let handInSaid = '';

/** Whether Hollis is wanted now: the hunt's pages all found, or the sealed Sunken Door tried with the Trials' wave
 *  reached and their quest not yet taken up (ui/sealedDoorMark.ts). */
const hollisWanted = (): boolean => questFound() || hollisAwaits(trialsStarted());

/** Where the hand-in marker stands: over the library's door, or nowhere (null hides it). */
function handInAt(): { x: number; y: number; z: number } | null {
  if (!hollisWanted() || !outside()) return null;
  const door = houseDoor('library');
  return { x: door.x, y: groundHeight(door.x, door.z) + MARK_HIGH * (COTTAGES[HOUSES.library.cottage ?? -1]?.size ?? 1), z: door.z };
}

/** The hand-in marker as drawn, and what it says (`lab quest` holds it shown with all ten found). */
export const hollisHandInMark = (): { label: Label; says: string } | undefined =>
  handIn ? { label: handIn, says: handInSaid } : undefined;

/** How far over Hollis's seat the indoor marker stands (m): over his head as he sits at his table. */
const TALK_HIGH = 2.0;

/** The smaller hand-in marker above Hollis himself while the hero is in the library with the hunt waiting on him
 *  (the door's marker is out of sight indoors): a small gold "Talk to Hollis · hand in the quest ▼". */
let talk: Label | null = null;
let talkSaid = '';
const _talkAt = new Vec3();

/** Where the indoor marker stands: over Hollis's head, or nowhere (null hides it). */
function talkAt(): { x: number; y: number; z: number } | null {
  if (!hollisWanted() || G.arena.room !== 'library') return null;
  const root = G.arena.rooms?.library?.folk?.()?.root ?? null;
  if (!root) return null;
  root.getWorldPosition(_talkAt);
  return { x: _talkAt.x, y: _talkAt.y + TALK_HIGH, z: _talkAt.z };
}

/** The indoor marker as drawn, and what it says (`lab quest` holds it shown at his table with all ten found). */
export const hollisHandInTalkMark = (): { label: Label; says: string } | undefined =>
  talk ? { label: talk, says: talkSaid } : undefined;

/** Every frame: who's in which house, each house's marker painted again as what it says changes. */
export function updateHouseMarks(): void {
  const next = new Map<RoomId, string[]>();
  if (isCoop()) {
    for (const { player, room } of partnersInHouses()) next.set(room, [...(next.get(room) ?? []), nameOf(player)]);
  }
  byHouse = next;
  showWhoIsInside(byHouse);
  for (const id of ROOM_IDS) {
    const names = byHouse.get(id);
    if (!names && !marks.has(id)) continue;
    const m = markOf(id);
    const says = names ? `${names.join(', ')} · inside` : '';
    if (says === m.says) continue;
    m.says = says;
    if (says) m.label.show(textArt(says, { ...ALLY_NAME, size: 14, weight: 700 }));
  }
  updateSealedDoorMark();
  handIn ??= anchorLabel(ORDER.marker, handInAt, true);
  const found = !outside() ? '' : questFound() ? 'Hollis · Collect reward ▼' : hollisWanted() ? 'Hollis · Ask about the ruins ▼' : '';
  if (found !== handInSaid) {
    handInSaid = found;
    if (found) handIn.show(textArt(found, { face: 'display', size: 22, weight: 700, spacing: 0.5, color: '#ffc85a', shadows: OUTLINE }));
  }
  talk ??= anchorLabel(ORDER.marker, talkAt, true);
  const talked = G.arena.room !== 'library' ? '' : questFound() ? 'Talk to Hollis · hand in the quest ▼'
    : hollisWanted() ? 'Talk to Hollis · the ruins ▼' : '';
  if (talked !== talkSaid) {
    talkSaid = talked;
    if (talked) talk.show(textArt(talked, { face: 'display', size: 15, weight: 700, spacing: 0.5, color: '#ffc85a', shadows: OUTLINE }));
  }
}
