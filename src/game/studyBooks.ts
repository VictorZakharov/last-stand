// Where a study's books come from and how one is taken, read and put back (game/study.ts reads them in turn): the
// library's own shelf books at Brother Hollis's heights (world/shelfSlots.ts, the books his rounds take), each taken,
// read and put back on Hollis's own beats, his rounds run on the hero (world/scholarRounds.ts `RoundsAs.reader`, one a
// hero: from Kenneth's play, "take animations from Hollis, have him grab the same way... Have him take books on eye
// level only, like Hollis... I want EXACT animation from Hollis, not similar"), and the hero posed by them as Hollis is
// (entities/models/actPose.ts). A book is the shelves' own closed model in his hands, its instance hidden on its shelf
// while it's out; opened, the open book sized and coloured to it. The reading tables' books are gone: Hollis takes no
// book from a table.
import { Color, LitMaterial, Mat4, Node, Quat, Texture, Vec2, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { HERO_RADIUS } from '../data/balance';
import { HOUSES } from '../data/houses';
import { study, STUDY_HEROES } from '../world/studyBooks';
import { onStorey } from '../world/ground';
import { CLAIM_NEAR, heroNear, shelfClaims, showSlot, type ShelfSlot } from '../world/shelfSlots';
import { AT_CASE, type Rounds } from '../world/scholarRounds';
import { handLength } from '../entities/models/readPose';
import { newActState, type ActState } from '../entities/models/actPose';
import type { ScholarAct } from '../entities/models/scholar';
import { reaches } from '../world/walkPath';
import { resolveProps } from '../world/collision';
import type { Relaxed } from '../world/seats';
import type { Player } from '../entities/player';
import type { Model } from '../types';

/** A book a study reads: one of the shelves' (`id` its place in `heroSlots`). */
export interface Source { kind: 'shelf'; id: number }

/** the beats a book is read through, said in a hero's state (net/reading.ts): Hollis's take (his turn to the case,
 *  his look along it, the book drawn out and looked over), his read, his put-back */
export type BookBeat = 'take' | 'read' | 'put';

/** how wide a stretch of a case's front is one spot (m), and how near facing its books are (as Hollis's spots) */
const SPOT = { wide: 0.7, facing: 0.9 };
/** how far the world may push a body stood at a reading place and it still stand there (m) */
const STAYS = 0.03;

/** a stretch of a case's front a hero stands at, and its books (indices into `heroSlots`) */
interface HeroSpot { stand: Vec2; out: Vec3; slots: number[] }
let slots: ShelfSlot[] | null = null, spots: HeroSpot[] = [];

/** A hero's reader: Brother Hollis's rounds on his stand-in (its act read by his pose), for his model now, and his
 *  pose's own memory. */
export interface Reader { rounds: Rounds; act: ScholarAct; model: Model; pose: ActState }
const readers = new Map<Player, Reader>();

/** how much further out and up than Hollis a hero holds the open book to read (m): held as Hollis holds his, his
 *  neck bowed 40 degrees and his chin on his chest, from Kenneth's play: "he looks down too far while reading" */
export const HERO_READ = { out: 0.12, up: 0.05 };

/** Hero `p`'s reader, made for his model as it is (a model changed, made again: his height and hand are its own). */
export function readerOf(p: Player): Reader | null {
  const j = p.model.joints, hands = p.model.hands;
  if (!study.reader || !j || !hands) return null;
  const was = readers.get(p);
  if (was?.model === p.model) return was;
  was?.rounds.stand();
  const act: ScholarAct = { sit: 0, walk: 0, look: null, handL: null, handR: null, reachL: 0, reachR: 0, grip: 0 };
  // (his height against Hollis's (his model's scale: the rig is Hollis's own), his hand's length, his right hand)
  j.root.updateMatrixWorld(true);
  const rounds = study.reader({ act, root: new Node(), update: () => undefined, calm: true }, p.slot % STUDY_HEROES,
    { reader: { tall: j.root.scale.x, hand: handLength(hands.R), handR: () => j.handR, read: HERO_READ } });
  const reader: Reader = { rounds, act, model: p.model, pose: newActState() };
  readers.set(p, reader);
  return reader;
}

/** what a hero reading stands nearer than his body's room: the cases' fronts, as near as Hollis stands to them (his
 *  `AT_CASE.near`), so he takes his book from Hollis's place */
export function relaxedFor(): Relaxed | null {
  return study.cases.length ? { circles: study.cases, r: AT_CASE.near } : null;
}

/** whether a hero can stand at `p` (the room's frame) to take a book: inside the walls, clear of what stands there by
 *  his body's room (the cases' fronts by Hollis's), and where the world leaves his body put */
function standFree(p: Vec2): boolean {
  const [hx, hz] = HOUSES.library.half, room = G.arena.roomOf('library');
  if (Math.abs(p.x) > hx - HERO_RADIUS - 0.1 || Math.abs(p.y) > hz - HERO_RADIUS - 0.1) return false;
  const near = (o: { r: number }) => (study.cases.includes(o as never) ? AT_CASE.near : HERO_RADIUS + 0.03);
  if (!room.obstacles.every((o) => o.r <= 0 || o.aloft || Math.hypot(p.x - o.x, p.y - o.z) >= o.r + near(o))) return false;
  const at = study.group!.localToWorld(new Vec3(p.x, 0, p.y));
  const body = { x: at.x, z: at.z };
  for (let pass = 0; pass < 3; pass++) {
    resolveProps(body, HERO_RADIUS, relaxedFor());
    G.arena.wall.keepIn(body, HERO_RADIUS);
  }
  return Math.hypot(body.x - at.x, body.z - at.z) < STAYS;
}

/** The shelves' books a hero may take: Hollis's (at his heights, his stand before them) where a hero's body stands too
 *  and steps straight back into the room to where he has a way from its middle (`wayTo`), and their spots: made once
 *  in the library. */
export function heroSlots(): ShelfSlot[] {
  if (slots || G.arena.room !== 'library') return slots ?? [];
  const reader = readerOf(G.player);
  if (!reader) return [];
  // (the shelves stand on the lower floor, wherever he is when they're first asked for)
  slots = onStorey(false, () => reader.rounds.slots.filter((slot) => standFree(slot.stand) && wayTo(slot)));
  spots = [];
  slots.forEach((slot, i) => {
    let spot = spots.find((sp) => sp.out.dot(slot.out) > SPOT.facing && sp.stand.distanceTo(slot.stand) < SPOT.wide);
    if (!spot) spots.push(spot = { stand: slot.stand.clone(), out: slot.out.clone(), slots: [] });
    spot.slots.push(i);
  });
  return slots;
}

/** how far straight out from a book's stand a hero must step clear of all but the cases (m: past `ARRIVE.stuck` in
 *  game/study.ts, the most he's eased onto a stand through whatever stands between), how near to that place the walk's
 *  grid must reach (m), and how much of his body the step keeps clear (walkPath.ts's `STEP_BODY`) */
const BACK = { out: 0.8, last: 0.35, body: 0.9 };

/** Whether a hero takes `slot`'s book from where he walks: from its stand he steps straight back into the room, nothing
 *  but the cases in his way, to a place with a way to it from the room's middle. Asked by the walk's grid alone (a
 *  place counts as reached with an open cell up to a metre off it, `reaches`), a stand behind the back tables passed
 *  by a cell on the table's far side: he walked there, was eased onto the stand through the table (`ARRIVE`), and
 *  stood stuck behind it walking to his next book, at the west case's end and between the east table and the globe
 *  (`lab insights`). And his walk away from the stand must find its way too: one by the east case found none (no
 *  open cell he stepped to straight), so he walked straight at his next book, past the hearth into a gap narrower
 *  than he is. */
function wayTo(slot: ShelfSlot): boolean {
  const room = G.arena.roomOf('library'), body = HERO_RADIUS * BACK.body;
  const ax = slot.stand.x, az = slot.stand.y, bx = ax + slot.out.x * BACK.out, bz = az + slot.out.z * BACK.out;
  const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
  for (const o of room.obstacles) {
    if (o.r <= 0 || o.aloft || study.cases.includes(o as never)) continue;
    const k = Math.min(1, Math.max(0, ((o.x - ax) * dx + (o.z - az) * dz) / len2));
    if (Math.hypot(ax + dx * k - o.x, az + dz * k - o.z) < o.r + body) return false;
  }
  const at = study.group!.localToWorld(new Vec3(bx, 0, bz));
  const stand = study.group!.localToWorld(new Vec3(ax, 0, az));
  const middle = study.group!.localToWorld(new Vec3());
  return reaches(middle.x, middle.z, at.x, at.z, HERO_RADIUS, BACK.last)
    && reaches(stand.x, stand.z, middle.x, middle.z, HERO_RADIUS);
}

/** whether a hero has a way to spot `i` at the shelves (the lab reads it) */
export const reachableSpots = (i: number): boolean => (heroSlots(), reachable(i));

/** the spots at the shelves (the lab reads them) */
export const heroSpots = (): readonly HeroSpot[] => (heroSlots(), spots);

/** Whether a place (the room's frame) is where Brother Hollis is or last went for a book. */
function nearHollis(at: Vec2): boolean {
  const body = G.arena.rooms.library?.rounds?.()?.body;
  if (body && Math.hypot(body.x - at.x, body.z - at.y) < CLAIM_NEAR) return true;
  return !!shelfClaims.hollis && shelfClaims.hollis.distanceTo(at) < CLAIM_NEAR;
}

/** a harness's planted faults (`lab insights --canary`): every partner's books from one set, Hollis's place no bar to
 *  a hero's book, every book from one spot, the taken book left showing on its shelf */
export const sourcePlant: {
  sharedSpots: boolean; besideHollis: boolean; oneSpot: boolean; leaveOnShelf: boolean;
  /** a harness's next pick, given once (`lab insights` takes a book at every shelf spot) */
  first: Source | null;
} = { sharedSpots: false, besideHollis: false, oneSpot: false, leaveOnShelf: false, first: null };

/** The spots hero `p` takes his books from: in a party, those of his slot's turn round them (a party of n takes every
 *  n-th from its slot's), so no two partners are ever sent to one book or one spot. */
export function spotsFor(p: Player): number[] {
  heroSlots();
  // (dealt by his rank among the party's slots, not his slot itself: slots 0 and 2 of a party of two took every
  // other spot from the same half, and one partner's turn was every spot)
  const ranks = G.players.map((q) => q.slot).sort((a, b) => a - b);
  const party = Math.max(1, ranks.length), rank = Math.max(0, ranks.indexOf(p.slot));
  const mine = (i: number) => party <= 1 || sourcePlant.sharedSpots || i % party === rank;
  return spots.map((_, i) => i).filter(mine);
}

/** when each spot was last read at (a count of the picks), so studies go round the shelves */
const readAt = new Map<number, number>();
let reads = 0;

/** of spots `ids`, the half read at longest ago */
function leastRead(ids: number[]): number[] {
  const by = [...ids].sort((a, b) => (readAt.get(a) ?? 0) - (readAt.get(b) ?? 0));
  return by.slice(0, Math.max(1, Math.ceil(by.length / 2)));
}

/** Whether a hero has a way to spot `i` from the middle of the room (asked once: the room never changes). */
function reachable(i: number): boolean {
  if (reached[i] === undefined) {
    const at = study.group!.localToWorld(new Vec3(spots[i].stand.x, 0, spots[i].stand.y));
    const middle = study.group!.localToWorld(new Vec3());
    reached[i] = onStorey(false, () => reaches(middle.x, middle.z, at.x, at.z, HERO_RADIUS));
  }
  return reached[i];
}
const reached: boolean[] = [];

/** The next book for hero `p`: a shelf's at a spot of his he hasn't read at this study, clear of Brother Hollis and of
 *  every partner at the shelves. `usedSpots` is what this study has taken (spot keys). */
export function pickSource(p: Player, usedSpots: Set<string>): Source | null {
  if (sourcePlant.first) {
    const given = sourcePlant.first;
    sourcePlant.first = null;
    return given;
  }
  const mine = spotsFor(p);
  const clear = (at: Vec2) => (sourcePlant.besideHollis || !nearHollis(at)) && !heroNear(at, p.slot);
  const open = mine.filter((i) => spots[i].slots.some((k) => clear(slots![k].stand)) && reachable(i));
  const fresh = open.filter((i) => !usedSpots.has(`s${i}`));
  const from = sourcePlant.oneSpot && open.length ? [open[0]] : leastRead(fresh.length ? fresh : open);
  if (!from.length) return null;
  const spot = from[(Math.random() * from.length) | 0];
  readAt.set(spot, ++reads);
  usedSpots.add(`s${spot}`);
  // (a book of it clear of Hollis and every partner itself: a spot's books stand up to its width from its middle)
  const ids = spots[spot].slots.filter((i) => clear(slots![i].stand));
  if (!ids.length) return null;
  return { kind: 'shelf', id: ids[(Math.random() * ids.length) | 0] };
}

/** where a source's reader stands (the room's frame): Hollis's stand before its book */
export const standOf = (src: Source): Vec2 => heroSlots()[src.id].stand;

/** A source's book as it stands at its place (world): its middle, its turn (the closed model's frame: its thickness x,
 *  height y, depth z, its spine +z), its size, its colour, its spine's map and its pages' variant. */
export interface BookAt { at: Vec3; turn: Quat; size: Vec3; colour: Color; map: Texture | null; page: number }
const _gq = new Quat();

/** `src`'s book at its place (world) */
export function bookAt(src: Source, out: BookAt): BookAt {
  const g = study.group!;
  g.getWorldQuaternion(_gq);
  const slot = heroSlots()[src.id], shelving = study.shelves[slot.shelf];
  out.at.copy(slot.at).applyMatrix4(g.matrixWorld);
  out.turn.copy(_gq).multiply(slot.turn);
  out.size.copy(slot.size);
  out.colour.copy(shelving.colours[slot.index]);
  out.map = (shelving.mesh.material as LitMaterial).map ?? null;
  out.page = shelving.offset + slot.index;
  return out;
}

const _b0 = { at: new Vec3(), turn: new Quat(), size: new Vec3(), colour: new Color(), map: null as Texture | null, page: 0 };
const _q = new Quat();

/** hero `p`'s lit book put out again: his closed and open books hidden, its own back on its shelf (his reader's beats
 *  take it from there as Hollis takes his) */
export function letBook(p: Player, src: Source | null): void {
  const k = p.slot % STUDY_HEROES;
  study.closed[k].visible = false;
  study.open[k].visible = false;
  if (src) showSlot(study.shelves, heroSlots()[src.id], true);
}

/** `src`'s book lit where it stands for hero `p` to find (his closed book there, its own hidden) */
export function showLit(p: Player, src: Source): Vec3 {
  const k = p.slot % STUDY_HEROES, closed = study.closed[k];
  const book = bookAt(src, _b0);
  closed.position.copy(closed.parent!.worldToLocal(book.at.clone()));
  closed.quaternion.copy(closed.parent!.getWorldQuaternion(_q).invert().multiply(book.turn));
  closed.scale.copy(book.size);
  const m = study.closedGlow[k];
  m.map = book.map;
  m.color.copy(book.colour);
  closed.visible = true;
  study.open[k].visible = false;
  showSlot(study.shelves, heroSlots()[src.id], false);
  return book.at.clone();
}

/** the place to stand for `src` (world), in `out` (a frame's caller passes its own, so nothing is made a frame) */
export function standWorld(src: Source, out = new Vec3()): Vec3 {
  return placeWorld(standOf(src), out);
}

/** `place` on the library's floor (the room's frame) in the world. */
export function placeWorld(place: Vec2, out: Vec3): Vec3 {
  return study.group!.localToWorld(out.set(place.x, 0, place.y));
}

/** Where a reader is in his book's beats, by what his rounds say he's doing: `read` once he reads it, `put` after it,
 *  `done` once he stands with his hands let go. */
export function beatOf(doing: string, readSeen: boolean): BookBeat | 'done' {
  if (doing === 'reading a book standing') return 'read';
  if (doing === 'standing') return 'done';
  return readSeen ? 'put' : 'take';
}

/** each hero's reader let go of (the library left) */
export function dropReaders(): void {
  for (const r of readers.values()) r.rounds.stand();
  readers.clear();
}

/** the readers of heroes gone from the game let go of (a partner left, a hero changed): each held his Player and
 *  model for as long as the library stayed up */
export function dropGoneReaders(): void {
  for (const [p, r] of readers) {
    if (G.players.includes(p)) continue;
    r.rounds.stand();
    readers.delete(p);
  }
}

/** hero `p`'s reader as it is, never made (for one gone from the game, whose model may be let go) */
export const readerKept = (p: Player): Reader | null => readers.get(p) ?? null;

const _dir = new Vec3(), _inverse = new Mat4();
/** a yaw in the world (a hero's facing) as the library's room has it, and back */
export function roomYaw(worldYaw: number): number {
  _dir.set(Math.sin(worldYaw), 0, Math.cos(worldYaw)).transformDirection(_inverse.copy(study.group!.matrixWorld).invert());
  return Math.atan2(_dir.x, _dir.z);
}
export function worldYaw(yaw: number): number {
  _dir.set(Math.sin(yaw), 0, Math.cos(yaw)).transformDirection(study.group!.matrixWorld);
  return Math.atan2(_dir.x, _dir.z);
}
