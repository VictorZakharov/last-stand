// Co-op: a partner gone into one of the village's houses (game/rooms.ts) is shown to the others outside, as he isn't
// drawn there (`syncAway`): his name over the house's door, as the partners' name tags look (a label in the world's
// overlay, ui/overlay), a dot at its door on the minimap, and his name under the house's on the village's map
// (ui/villageMap.ts reads `partnersByHouse`). Read from the room each partner's state says (net/session.ts
// `partnersInHouses`): nothing new is sent.
import { G } from '../state';
import { HOUSES, ROOM_IDS, houseDoor, sameScene, type RoomId } from '../data/houses';
import { COTTAGES } from '../data/village';
import { Vec3 } from '../engine/api/index.ts';
import { atticAim } from '../game/atticQuest';
import { hollisGiftAction, hollisHasGift } from '../game/challengeReward';
import { drawText, measure, vertical, type TextStyle } from './overlay/paint';
import { villageObject } from '../game/village';
import { trialsStarted } from '../game/trialsQuest';
import { hollisAwaits, updateSealedDoorMark } from './sealedDoorMark';
import { partnersInHouses } from '../net/session';
import { isCoop } from '../net/role';
import { groundHeight } from '../world/ground';
import { anchorLabel, project, textArt } from './floaters';
import { ORDER, type Label, type LabelArt } from './overlay/layer';
import { ALLY_NAME } from './overlay/bars';
import { nameOf } from './coop';
import { showWhoIsInside } from './villageMap';
import { villageCardOf } from './villageCard';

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

/** A small enamel sign with a gilt rim and a stone pointing to the door or the scholar. */
function giftSign(action: string, heading = 'Hollis'): LabelArt {
  const title: TextStyle = { face: 'display', size: 17, weight: 700, spacing: 1.5, color: '#ffe0a0', upper: true };
  const body: TextStyle = { face: 'body', size: 17, weight: 500, color: '#fff3dc' };
  const name = measure(heading, title), text = measure(action, body);
  const w = Math.ceil(Math.max(text.w + 40, name.w + 72)), mid = w / 2;
  const foot = 15 + name.h + text.h, line = 10 + name.h / 2;
  return { w, h: foot + 15, paint(c, scale) {
    c.save();
    c.beginPath();
    c.moveTo(13, 6); c.lineTo(w - 13, 6); c.lineTo(w - 6, 13);
    c.lineTo(w - 6, foot - 7); c.lineTo(w - 13, foot);
    c.lineTo(mid + 11, foot); c.lineTo(mid, foot + 11); c.lineTo(mid - 11, foot);
    c.lineTo(13, foot); c.lineTo(6, foot - 7); c.lineTo(6, 13); c.closePath();
    c.shadowColor = '#000b'; c.shadowBlur = 5 * scale; c.shadowOffsetY = 2 * scale;
    c.fillStyle = vertical(c, 6, foot, ['#263647', '#101923', '#101319']);
    c.fill();
    c.shadowColor = 'transparent';
    c.strokeStyle = vertical(c, 6, foot, ['#f5d18a', '#966835', '#e6bb70']);
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = '#c99d59';
    const run = mid - name.w / 2 - 22;
    c.fillRect(15, line, run, 1); c.fillRect(w - 15 - run, line, run, 1);
    drawText(c, name, mid - name.w / 2, 10, title, scale);
    drawText(c, text, mid - text.w / 2, 9 + name.h, body, scale);
    c.translate(mid, foot + 1); c.rotate(Math.PI / 4);
    c.fillStyle = '#93e7ef'; c.fillRect(-3.5, -3.5, 7, 7);
    c.strokeStyle = '#eabd6c'; c.strokeRect(-4, -4, 8, 8);
    c.restore();
  } };
}

/** Keep the target itself in view too. The minimap handles directions off screen. */
function visibleSign(x: number, floor: number, z: number, height: number) {
  const target = project(x, floor + 1.2, z);
  if (target.behind || target.x < 0 || target.x > innerWidth || target.y < 0 || target.y > innerHeight) return null;
  return { x, y: floor + height, z };
}

// Only the first uncollected furniture order in this save needs directions.
// Indoor and outdoor signs share Hollis's hand-in art and the same minimap convention.
let firstDelivery = false;
let delivery: Label | undefined;
let deliveryText = '';
export const deliveryWanted = () => firstDelivery;
export const deliveryMark = () => deliveryText;
export function pointToDelivery(first: boolean) { firstDelivery = first; }

function deliveryAt() {
  if (!firstDelivery || G.mode !== 'menu') return null;
  if (outside()) {
    const door = houseDoor('records');
    return visibleSign(door.x, groundHeight(door.x, door.z), door.z,
      2.87 * (COTTAGES[HOUSES.records.cottage ?? -1]?.size ?? 1));
  }
  const cases = villageObject('odoDelivery')!;
  if (!sameScene(G.arena.room, 'records') || cases.away?.()) return null;
  const [x, z] = cases.at;
  // Give the nearby E prompt its place, also on subsequent deliveries.
  if (Math.hypot(G.player.pos.x - x, G.player.pos.z - z) <= cases.reach) return null;
  return visibleSign(x, 0, z, cases.label - .18);
}

let handIn: Label | null = null;
let handInSaid = '';

/** Whether Hollis is wanted now: the hunt's pages all found, or the sealed Sunken Door tried with the Trials' wave
 *  reached and their quest not yet taken up (ui/sealedDoorMark.ts). */
const hollisWanted = (): boolean => hollisHasGift() || hollisAwaits(trialsStarted());

/** Where the hand-in marker stands: over the library's door, or nowhere (null hides it). */
function handInAt(): { x: number; y: number; z: number } | null {
  if (!handIn || !hollisWanted() || !outside() || villageCardOf()?.use === 'warTable') return null;
  const door = houseDoor('library');
  return visibleSign(door.x, groundHeight(door.x, door.z), door.z, 3.05 * (COTTAGES[HOUSES.library.cottage ?? -1]?.size ?? 1));
}

/** The hand-in marker as drawn, and what it says (`lab quest` holds it shown with all ten found). */
export const hollisHandInMark = (): { label: Label; says: string } | undefined =>
  handIn ? { label: handIn, says: handInSaid } : undefined;

/** How far over Hollis's seat the indoor marker stands (m): over his head as he sits at his table. */
const TALK_HIGH = 2.0;

let odoSign: Label | null = null;
let odoSaid = '';
/** Odo's own sign (game/atticQuest.ts): over his shop's door while something's on his mind, over him as he leads. */
function odoSignAt(): { x: number; y: number; z: number } | null {
  const aim = atticAim();
  return aim && outside() ? visibleSign(aim.x, groundHeight(aim.x, aim.z), aim.z, aim.high) : null;
}

let talk: Label | null = null;
let talkSaid = '';
const _talkAt = new Vec3();

/** Where the indoor marker stands: over Hollis's head, or nowhere (null hides it). */
function talkAt(): { x: number; y: number; z: number } | null {
  if (!talk || !hollisWanted() || G.arena.room !== 'library') return null;
  const root = G.arena.rooms?.library?.folk?.()?.root ?? null;
  if (!root) return null;
  root.getWorldPosition(_talkAt);
  return visibleSign(_talkAt.x, _talkAt.y, _talkAt.z, TALK_HIGH);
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
  const guide = firstDelivery && (outside() || (sameScene(G.arena.room, 'records') && !villageObject('odoDelivery')!.away?.()))
    ? outside() ? 'Collect your order' : 'Open the crates' : '';
  if (guide !== deliveryText) {
    deliveryText = guide;
    if (guide) {
      delivery ??= anchorLabel(ORDER.marker, deliveryAt, 'fade');
      delivery.scale = .9;
      delivery.show(giftSign(guide, outside() ? 'Homestead' : 'Delivery'));
    }
  }
  handIn ??= anchorLabel(ORDER.marker, handInAt, 'fade');
  talk ??= anchorLabel(ORDER.marker, talkAt, 'fade');
  odoSign ??= anchorLabel(ORDER.marker, odoSignAt, 'fade');
  const odoSays = outside() ? atticAim()?.says ?? '' : '';
  if (odoSays !== odoSaid) {
    odoSaid = odoSays;
    odoSign.scale = 0.9;
    if (odoSays) odoSign.show(giftSign(odoSays, 'Odo'));
  }
  const action = hollisHasGift() ? hollisGiftAction() : hollisWanted() ? 'Ask about the ruins' : '';
  const found = action && outside() ? 'Hollis · ' + action : '';
  if (found !== handInSaid) {
    handInSaid = found;
    if (found) handIn.show(giftSign(action));
  }
  const talked = action && G.arena.room === 'library' ? 'Hollis · ' + action : '';
  if (talked !== talkSaid) {
    talkSaid = talked;
    talk.scale = 0.9;
    if (talked) talk.show(giftSign(action));
  }
}
