// Where a study's books come from and how one is held through its beats (game/study.ts reads them in turn): the
// library's own shelf books at a hand's height (world/shelfSlots.ts, as Brother Hollis takes his), and the reading
// tables' (world/studyBooks.ts). A book is the shelves' own closed model in the hero's hands, its spine's map and colour
// the very book's, its instance hidden on its shelf while it's out; opened, the open book sized and coloured to it. Each
// beat is a place and turn for the book and an aim for each hand (entities/models/readPose.ts): his right hand to its
// spine and the book drawn out of its gap (from a table, both hands to its ends), brought to his chest on its boards,
// opened into the reading hold, and the same back. From Kenneth's play: "take each book like Hollis".
import { Color, LitMaterial, Mat4, Node, Quat, Texture, Vec2, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { HERO_RADIUS } from '../data/balance';
import { HOUSES } from '../data/houses';
import { study, STUDY_HEROES } from '../world/studyBooks';
import { CLAIM_NEAR, heroNear, shelfClaims, shelfSlots, showSlot, type ShelfSlot } from '../world/shelfSlots';
import { mixGoal, newGoal, openHold, readHold, type HandGoal, type Reading } from '../entities/models/readPose';
import { OPEN_SIZE } from '../entities/models/bookHold';
import { smooth } from '../util';
import { reaches } from '../world/walkPath';
import { resolveWorld } from '../world/collision';
import type { Player } from '../entities/player';

/** A book a study reads: one of the tables' (`id` its table) or of the shelves' (`id` its place in `heroSlots`). */
export interface Source { kind: 'table' | 'shelf'; id: number }

/** a study's beats (s): his hand to the book, the book drawn out of its gap (a shelf's alone), brought to his chest,
 *  opened; and back: closed, brought back, pushed in (a shelf's alone), his hands let go */
export const BOOK_BEATS = { reach: 0.55, pull: 0.5, cradle: 0.65, open: 0.4, close: 0.4, back: 0.65, push: 0.5, release: 0.4 };
/** the heights a hero takes a shelf's book from (m: mostly at his eyes, from Kenneth's play: "mostly at eye level so
 *  they're easy to reach"), and how far from its spine he may stand for it (m: the nearest of these clear of the room) */
const SHELF_REACH = { low: 1.15, high: 1.72, stands: [0.45, 0.6, 0.75] };
/** how wide a stretch of a case's front is one spot (m), and how near facing its books are (as Hollis's spots) */
const SPOT = { wide: 0.7, facing: 0.9 };
/** how likely a study's next book is a table's (the rest the shelves') */
const TABLE_SHARE = 0.2;
/** a table's book as it lies there: its size (thick, tall, deep: as a shelf's), its colours by table */
const TABLE_BOOK = { size: new Vec3(0.05, 0.24, 0.17), colours: [0x7a1e16, 0x2a4a2a, 0x24304e, 0x6a4418, 0x4a1c3a, 0x8a6a2a] };
/** how far from a table's middle its book lies toward where its reader stands (m): in its middle, 0.8 m from him, his
 *  arm stretched flat to it and short, and the book rose by itself (from Kenneth's clip) */
const TABLE_NEAR = 0.2;

/** a stretch of a case's front a hero stands at, and its books (indices into `heroSlots`) */
interface HeroSpot { stand: Vec2; out: Vec3; slots: number[] }
let slots: ShelfSlot[] | null = null, spots: HeroSpot[] = [];

/** whether a hero can stand at `p` (the room's frame) to take a book: inside the walls and clear of what stands there
 *  by his body's room, so nothing pushes him off it as he takes and reads it (the camera shook where it did) */
/** how far the world may push a body stood at a reading place and it still stand there (m) */
const STAYS = 0.03;

function standFree(p: Vec2): boolean {
  const [hx, hz] = HOUSES.library.half, room = G.arena.rooms.library;
  if (Math.abs(p.x) > hx - HERO_RADIUS - 0.1 || Math.abs(p.y) > hz - HERO_RADIUS - 0.1) return false;
  if (!room.obstacles.every((o) => o.r <= 0 || Math.hypot(p.x - o.x, p.y - o.z) >= o.r + HERO_RADIUS + 0.03)) return false;
  // (and where his body stays put, as the world pushes it (`resolveWorld`), low things too: stood where a stool's
  // circle reached, he was pushed 0.44 m off it, out of his arm's reach of the book, `lab insights`' every place)
  const at = study.group!.localToWorld(new Vec3(p.x, 0, p.y));
  const body = { x: at.x, z: at.z };
  for (let pass = 0; pass < 3; pass++) resolveWorld(body, HERO_RADIUS);
  return Math.hypot(body.x - at.x, body.z - at.z) < STAYS;
}

/** The shelves' books a hero may take (each at the nearest stand clear of the room), and their spots: made once the
 *  library's room is built. */
export function heroSlots(): ShelfSlot[] {
  // (worked out in the library alone: the walk grid is the place's that shows)
  if (slots || !study.shelves.length || G.arena.room !== 'library') return slots ?? [];
  const chosen = new Map<string, ShelfSlot>();
  for (const off of SHELF_REACH.stands) {
    for (const slot of shelfSlots(study.shelves, SHELF_REACH.low, SHELF_REACH.high, off)) {
      const key = `${slot.shelf}:${slot.index}`;
      if (!chosen.has(key) && standFree(slot.stand)) chosen.set(key, slot);
    }
  }
  slots = [...chosen.values()];
  spots = [];
  slots.forEach((slot, i) => {
    let spot = spots.find((sp) => sp.out.dot(slot.out) > SPOT.facing && sp.stand.distanceTo(slot.stand) < SPOT.wide);
    if (!spot) spots.push(spot = { stand: slot.stand.clone(), out: slot.out.clone(), slots: [] });
    spot.slots.push(i);
  });
  return slots;
}

/** whether a hero has a way to spot `i` at the shelves (the lab reads it) */
export const reachableSpots = (i: number): boolean => (heroSlots(), reachable(i));

/** the spots at the shelves (the lab reads them) */
export const heroSpots = (): readonly HeroSpot[] => (heroSlots(), spots);

/** Whether a place (the room's frame) is where Brother Hollis is or last went for a book. */
function nearHollis(at: Vec2): boolean {
  const body = G.arena.rooms.library.rounds?.()?.body;
  if (body && Math.hypot(body.x - at.x, body.z - at.y) < CLAIM_NEAR) return true;
  return !!shelfClaims.hollis && shelfClaims.hollis.distanceTo(at) < CLAIM_NEAR;
}

/** a harness's planted faults (`lab insights --canary`): every partner's books from one set, Hollis's place no bar to
 *  a hero's book, every book from one spot, the taken book left showing on its shelf, another book's colour in his
 *  hands, and a table's book lying the wrong way round (his hands crossing to it) */
export const sourcePlant: {
  sharedSpots: boolean; besideHollis: boolean; oneSpot: boolean; leaveOnShelf: boolean; otherBook: boolean; crossed: boolean;
  early: boolean;
  /** a harness's next pick, given once (`lab insights` takes a book at every table and shelf spot) */
  first: Source | null;
} = { sharedSpots: false, besideHollis: false, oneSpot: false, leaveOnShelf: false, otherBook: false, crossed: false, early: false, first: null };
/** the hands that hold his book this frame, each with its aim, and whether the book is off where it rests (for a
 *  harness: `lab insights` reads each such hand on the book frame by frame; a book that rose from its table as his
 *  arm still reached for it, from Kenneth's clip, is a hand off its aim) */
export const heldNow: { away: boolean; hands: { side: 'L' | 'R'; goal: HandGoal }[] } = { away: false, hands: [] };

/** The spots and tables hero `p` takes his books from: in a party, those of his slot's turn round them (a party of n
 *  takes every n-th from its slot's), so no two partners are ever sent to one book or one spot. */
export function spotsFor(p: Player): { spots: number[]; tables: number[] } {
  heroSlots();
  const party = Math.max(1, G.players.length), mine = (i: number) => party <= 1 || sourcePlant.sharedSpots || i % party === p.slot % party;
  return { spots: spots.map((_, i) => i).filter(mine), tables: study.spots.map((_, i) => i).filter(mine) };
}

/** when each spot was last read at (a count of the picks), so studies go round the shelves */
const readAt = new Map<number, number>();
let reads = 0;

/** of spots `ids`, the half read at longest ago (never first): picked at random among those, a few studies of four
 *  books came back to the same few spots of eleven */
function leastRead(ids: number[]): number[] {
  const by = [...ids].sort((a, b) => (readAt.get(a) ?? 0) - (readAt.get(b) ?? 0));
  return by.slice(0, Math.max(1, Math.ceil(by.length / 2)));
}

/** Whether a hero has a way to spot `i` from the middle of the room (asked once: the room never changes). */
function reachable(i: number): boolean {
  if (reached[i] === undefined) {
    const at = study.group!.localToWorld(new Vec3(spots[i].stand.x, 0, spots[i].stand.y));
    const middle = study.group!.localToWorld(new Vec3());
    reached[i] = reaches(middle.x, middle.z, at.x, at.z, HERO_RADIUS);
  }
  return reached[i];
}
const reached: boolean[] = [];

/** Whether a hero has a way to table `i`'s reading place from the middle of the room (asked once): a table moved
 *  against a wall can close the floor round it, as one under the front's east window did. */
export function tableReachable(i: number): boolean {
  if (tableReached[i] === undefined) {
    const at = standWorld({ kind: 'table', id: i });
    const middle = study.group!.localToWorld(new Vec3());
    tableReached[i] = reaches(middle.x, middle.z, at.x, at.z, HERO_RADIUS);
  }
  return tableReached[i];
}
const tableReached: boolean[] = [];

/** The next book for hero `p`: a table's now and then, else a shelf's at a spot of his he hasn't read at this study,
 *  clear of Brother Hollis and of every partner at the shelves. `usedSpots` is what this study has taken (spot keys). */
export function pickSource(p: Player, usedSpots: Set<string>): Source | null {
  if (sourcePlant.first) {
    const given = sourcePlant.first;
    sourcePlant.first = null;
    return given;
  }
  const { spots: mine, tables } = spotsFor(p);
  const clear = (at: Vec2) => (sourcePlant.besideHollis || !nearHollis(at)) && !heroNear(at, p.slot);
  const freeTables = tables.filter((i) => !usedSpots.has(`t${i}`) && clear(standOf({ kind: 'table', id: i }))
    && tableReachable(i));
  const open = mine.filter((i) => spots[i].slots.some((k) => clear(slots![k].stand)) && reachable(i));
  const fresh = open.filter((i) => !usedSpots.has(`s${i}`));
  if (freeTables.length && (!open.length || Math.random() < TABLE_SHARE)) {
    const id = freeTables[(Math.random() * freeTables.length) | 0];
    usedSpots.add(`t${id}`);
    return { kind: 'table', id };
  }
  const from = sourcePlant.oneSpot && open.length ? [open[0]] : leastRead(fresh.length ? fresh : open);
  if (!from.length) return freeTables.length ? { kind: 'table', id: freeTables[(Math.random() * freeTables.length) | 0] } : null;
  const spot = from[(Math.random() * from.length) | 0];
  readAt.set(spot, ++reads);
  usedSpots.add(`s${spot}`);
  // (a book of it clear of Hollis and every partner itself: a spot's books stand up to its width from its middle)
  const ids = spots[spot].slots.filter((i) => clear(slots![i].stand));
  if (!ids.length) return null;
  return { kind: 'shelf', id: ids[(Math.random() * ids.length) | 0] };
}

/** where a source's reader stands (the room's frame) */
export function standOf(src: Source): Vec2 {
  if (src.kind === 'shelf') return heroSlots()[src.id].stand;
  const s = study.spots[src.id];
  return new Vec2(s.stand[0], s.stand[1]);
}

/** A source's book as it lies or stands at its place (world): its middle, its turn (the closed model's frame: its
 *  thickness x, height y, depth z, its spine +z), its size, its colour, its spine's map and its pages' variant. */
export interface BookAt { at: Vec3; turn: Quat; size: Vec3; colour: Color; map: Texture | null; page: number }
const _gq = new Quat();

/** `src`'s book at its place (world), for a reader facing `facing` (a table's lies with its spine to him) */
export function bookAt(src: Source, facing: number, out: BookAt): BookAt {
  const g = study.group!;
  g.getWorldQuaternion(_gq);
  const first = (study.shelves[0]?.mesh.material as LitMaterial | undefined)?.map ?? null;
  if (src.kind === 'shelf') {
    const slot = heroSlots()[src.id], shelving = study.shelves[slot.shelf];
    out.at.copy(slot.at).applyMatrix4(g.matrixWorld);
    out.turn.copy(_gq).multiply(slot.turn);
    out.size.copy(slot.size);
    out.colour.copy(shelving.colours[slot.index]);
    out.map = (shelving.mesh.material as LitMaterial).map ?? first;
    out.page = shelving.offset + slot.index;
    return out;
  }
  const s = study.spots[src.id];
  out.size.copy(TABLE_BOOK.size);
  const toStand = Math.atan2(s.stand[0] - s.x, s.stand[1] - s.z);
  out.at.set(s.x + Math.sin(toStand) * TABLE_NEAR, s.top + TABLE_BOOK.size.x / 2, s.z + Math.cos(toStand) * TABLE_NEAR)
    .applyMatrix4(g.matrixWorld);
  // (lying on its boards, its height across his way, its spine toward him)
  const away = facing + (sourcePlant.crossed ? 0 : Math.PI);
  const toHim = new Vec3(Math.sin(away), 0, Math.cos(away));
  const bx = new Vec3(0, 1, 0), bz = toHim, by = new Vec3().crossVectors(bz, bx);
  out.turn.setFromRotationMatrix(new Mat4().makeBasis(bx, by, bz));
  out.colour.setHex(TABLE_BOOK.colours[src.id % TABLE_BOOK.colours.length]);
  out.map = first;
  out.page = 900 + src.id;
  return out;
}

/** the beats a book's held through, said in a hero's state (net/reading.ts) */
export type BookBeat = 'take' | 'read' | 'put';

/** How long `src`'s take and put take (s): a table's book is lifted, not drawn out of a gap. */
export function beatsOf(src: Source): { take: number; put: number } {
  const B = BOOK_BEATS, shelf = src.kind === 'shelf' ? 1 : 0;
  return { take: B.reach + B.pull * shelf + B.cradle + B.open, put: B.close + B.back + B.push * shelf + B.release };
}

const _b0 = { at: new Vec3(), turn: new Quat(), size: new Vec3(), colour: new Color(), map: null as Texture | null, page: 0 };
const _pulled = new Vec3(), _hold = new Vec3(), _read = new Quat(), _shut = new Quat();
const _bx = new Vec3(), _by = new Vec3(), _bz = new Vec3(), _m = new Mat4(), _q = new Quat();
const goals = { gripL: newGoal(), gripR: newGoal(), shutL: newGoal(), shutR: newGoal(), openL: newGoal(), openR: newGoal() };
const shown = { L: newGoal(), R: newGoal() };
/** what each hero's book was last set to (by its book's slot: closed, open), so a book is coloured once a take */
const setFor: (string | null)[] = Array.from({ length: STUDY_HEROES }, () => null);
/** whether each hero takes his shelf book with his left hand (it stands on his left as the take begins) */
const leftHand: boolean[] = Array.from({ length: STUDY_HEROES }, () => false);

/** each hand on the book at `at` turned `turn` of size `size` as it's taken: a shelf's by his right hand on its spine
 *  (his left let be), a table's by both at its ends */
function gripAims(src: Source, at: Vec3, turn: Quat, size: Vec3, reachL: number, reachR: number,
  left = false): void {
  _bx.set(1, 0, 0).applyQuaternion(turn); _by.set(0, 1, 0).applyQuaternion(turn); _bz.set(0, 0, 1).applyQuaternion(turn);
  const L = goals.gripL, R = goals.gripR;
  if (src.kind === 'shelf') {
    // (the hand on its side over its spine as it stands, its palm to it, his fingers up it: as Hollis's by the spine;
    // his right hand always, a book on his left drew it across his body, from Kenneth's play: "arms cross")
    const grip = left ? L : R, free = left ? R : L;
    grip.wrist.copy(at).addScaledVector(_bz, size.z / 2 + 0.035).addScaledVector(_by, -size.y * 0.2);
    grip.fingers.copy(_by); grip.palm.copy(_bz).negate();
    grip.board = { at: at.clone().addScaledVector(_bz, size.z / 2), normal: _bz.clone() };
    grip.reach = reachR;
    free.reach = 0;
    return;
  } else {
    // (both hands to its ends where it lies, palms in to them, fingers along it away from him: its +y is his left
    // as it lies (`bookAt`), so his left hand to its +y end; sent to its -y end, his arms crossed to take it)
    for (const [g, side] of [[L, 1], [R, -1]] as const) {
      g.wrist.copy(at).addScaledVector(_by, side * (size.y / 2 + 0.035)).addScaledVector(_bz, 0.02);
      g.fingers.copy(_bz).negate(); g.palm.copy(_by).multiplyScalar(-side);
      g.board = { at: at.clone().addScaledVector(_by, side * size.y / 2), normal: _by.clone().multiplyScalar(side) };
    }
    L.reach = reachL;
  }
  R.reach = reachR;
}

/** each hand on the shut book at `at` turned `turn` before his chest: on its spine and its fore-edge, palms in */
function shutAims(at: Vec3, turn: Quat, size: Vec3): void {
  _by.set(0, 1, 0).applyQuaternion(turn); _bz.set(0, 0, 1).applyQuaternion(turn);
  for (const [g, side] of [[goals.shutL, 1], [goals.shutR, -1]] as const) {
    g.wrist.copy(at).addScaledVector(_bz, side * (size.z / 2 + 0.03)).addScaledVector(_by, -size.y * 0.18);
    g.fingers.copy(_by); g.palm.copy(_bz).multiplyScalar(-side);
    g.board = { at: at.clone().addScaledVector(_bz, side * size.z / 2), normal: _bz.clone().multiplyScalar(side) };
    g.reach = 1;
  }
}

/**
 * Hero `p`'s book `src` as he is `t` s into `beat` (r set for his pose, eased by `dt`), his closed and open books
 * placed and shown, its own on the shelf hidden while it's out. His own game's hero and a partner's copy alike.
 */
export function holdBook(p: Player, src: Source, beat: BookBeat, t: number, r: Reading, dt: number): void {
  const k = p.slot % STUDY_HEROES, closed = study.closed[k], open = study.open[k], B = BOOK_BEATS;
  const shelf = src.kind === 'shelf';
  const book = bookAt(src, p.facing, _b0);
  const mine = p === G.player;
  if (mine) {
    heldNow.away = false;
    heldNow.hands.length = 0;
  }
  // (the very book: its spine's map and colour, and the open one sized and paged to it, set once a take)
  const key = `${src.kind}${src.id}`;
  if (setFor[k] !== key) {
    setFor[k] = key;
    // (his left is +x of his root: the book's side of him as he comes to it)
    leftHand[k] = shelf && (book.at.x - p.pos.x) * Math.cos(p.facing) - (book.at.z - p.pos.z) * Math.sin(p.facing) > 0
      && !sourcePlant.crossed;
    const m = study.closedGlow[k];
    m.map = book.map;
    m.color.copy(book.colour);
    if (sourcePlant.otherBook) m.color.offsetHSL(0.5, 0, 0);
    study.openAs[k](book.size, book.colour, book.page);
    open.userData.wide = open.scale.x;
  }
  open.scale.x = open.userData.wide ?? open.scale.x;
  // (out of its gap: a shelf's, drawn out its depth and a little more along its spine's way)
  _bz.set(0, 0, 1).applyQuaternion(book.turn);
  _pulled.copy(book.at).addScaledVector(_bz, shelf ? book.size.z + 0.04 : 0).addScaledVector(new Vec3(0, 1, 0), shelf ? 0 : 0.03);
  readHold(p.model.joints!, _hold, _read);
  // (shut before his chest: its front board to him, its spine on his left, upright as the open one is held)
  _bx.set(0, -1, 0).applyQuaternion(_read);
  _by.set(0, 0, 1).applyQuaternion(_read);
  _shut.setFromRotationMatrix(_m.makeBasis(_bx, _by, _bz.crossVectors(_bx, _by)));
  // (its size as it reads, opened full width: Hollis's hold on the same open book's model, `bookHold.ts`)
  r.size.copy(OPEN_SIZE).multiply(open.scale);
  r.size.x = OPEN_SIZE.x * (open.userData.wide ?? open.scale.x);
  openHold(_hold, _read, r.size, r.hand, r.t, r.read, { L: goals.openL, R: goals.openR });
  r.hands = shown;
  let at = book.at, turn = book.turn, isOpen = false, out = shelf;
  // (the hands holding it: a shelf's by the one on its side till it's opened, a table's by both)
  const grip: ('L' | 'R')[] = shelf ? [leftHand[k] ? 'L' : 'R'] : ['L', 'R'];
  let holders: ('L' | 'R')[] = grip;
  const reachIn = B.reach, pullEnd = reachIn + (shelf ? B.pull : 0), cradleEnd = pullEnd + B.cradle;
  if (beat === 'read') {
    r.read = Math.min(1, r.read + dt / 0.8);
    r.t += dt;
    r.hands = undefined;
    r.reach = 1;
    at = _hold; turn = _read; isOpen = true;
  } else {
    // (a put runs the take's beats back: the time from its end)
    const { take, put } = beatsOf(src);
    const u = beat === 'take' ? t : take - (t / put) * take;
    if (beat === 'put') r.read = Math.max(0, r.read - dt / 0.3);
    r.reach = 1;
    if (u < reachIn) {
      const k2 = smooth(u / reachIn);
      gripAims(src, book.at, book.turn, book.size, k2, k2, leftHand[k]);
      out = false;
      at = book.at; turn = book.turn;
      shown.L = goals.gripL; shown.R = goals.gripR;
      // (the canary's: the book rising toward his chest as his hands still reach for it)
      if (sourcePlant.early && mine && k2 > 0.05) at = new Vec3().lerpVectors(book.at, _hold, 0.6 * k2);
    } else if (u < pullEnd) {
      const k2 = smooth((u - reachIn) / B.pull);
      _q.copy(book.turn);
      const now = new Vec3().lerpVectors(book.at, _pulled, k2);
      gripAims(src, now, _q, book.size, 0, 1, leftHand[k]);
      at = now; turn = book.turn;
      shown.L = goals.gripL; shown.R = goals.gripR;
    } else if (u < cradleEnd) {
      const k2 = smooth((u - pullEnd) / B.cradle);
      const now = new Vec3().lerpVectors(_pulled, _hold, k2), q = new Quat().slerpQuaternions(book.turn, _shut, k2);
      gripAims(src, now, q, book.size, 1, 1, leftHand[k]);
      if (shelf) (leftHand[k] ? goals.gripR : goals.gripL).reach = k2;
      shutAims(now, q, book.size);
      shown.L = mixGoal(goals.gripL, goals.shutL, k2, newShown.L);
      shown.R = mixGoal(goals.gripR, goals.shutR, k2, newShown.R);
      if (shelf) {
        // (the hand that held nothing comes to its own side of the shut book from where it hung: mixed from its grip,
        // an aim left from an earlier book, it came across his body, from Kenneth's play: "arms cross")
        const free = leftHand[k] ? 'R' : 'L';
        const own = (free === 'L') !== sourcePlant.crossed ? 'shutL' : 'shutR';
        shown[free] = mixGoal(goals[own], goals[own], 0, newShown[free]);
        shown[free].reach = k2;
      }
      at = now; turn = q;
    } else {
      const k2 = smooth(Math.min(1, (u - cradleEnd) / B.open));
      shutAims(_hold, _shut, book.size);
      shown.L = mixGoal(goals.shutL, goals.openL, k2, newShown.L);
      shown.R = mixGoal(goals.shutR, goals.openR, k2, newShown.R);
      at = _hold; turn = _read; isOpen = true;
      holders = ['L', 'R'];
      // (opening out from its spine: its boards from shut to flat)
      open.scale.x = Math.max(0.15, k2) * open.userData.wide;
    }
  }
  r.at.copy(at);
  r.turn.copy(turn);
  // (which hands hold it, for a harness: off its rest, each one holding it at its full aim)
  if (mine && beat !== 'read' && at !== book.at) {
    heldNow.away = true;
    for (const side of holders) heldNow.hands.push({ side, goal: shown[side] });
  }
  // (its own on the shelf hidden from as it's drawn out to as it's pushed back in)
  if (shelf) showSlot(study.shelves, heroSlots()[src.id], !out || sourcePlant.leaveOnShelf);
  closed.visible = !isOpen;
  open.visible = isOpen;
  const target = isOpen ? open : closed;
  target.position.copy(target.parent!.worldToLocal(_pulled.copy(at)));
  target.quaternion.copy(target.parent!.getWorldQuaternion(_q).invert().multiply(turn));
  if (!isOpen) closed.scale.copy(book.size);
}
const newShown = { L: newGoal(), R: newGoal() };

/** hero `p`'s book let go of: his closed and open books hidden, its own back on its shelf */
export function letBook(p: Player, src: Source | null): void {
  const k = p.slot % STUDY_HEROES;
  study.closed[k].visible = false;
  study.open[k].visible = false;
  if (src?.kind === 'shelf') showSlot(study.shelves, heroSlots()[src.id], true);
}

/** `src`'s book lit where it lies or stands for hero `p` to find (his closed book there, its own hidden) */
export function showLit(p: Player, src: Source): Vec3 {
  const k = p.slot % STUDY_HEROES, closed = study.closed[k];
  const book = bookAt(src, p.facing, _b0);
  setFor[k] = null;
  holdFrame(closed, book.at, book.turn);
  closed.scale.copy(book.size);
  const m = study.closedGlow[k];
  m.map = book.map;
  m.color.copy(book.colour);
  closed.visible = true;
  study.open[k].visible = false;
  if (src.kind === 'shelf') showSlot(study.shelves, heroSlots()[src.id], false);
  return book.at.clone();
}

/** `o` placed at `at` turned `turn` (world) */
function holdFrame(o: Node, at: Vec3, turn: Quat): void {
  o.position.copy(o.parent!.worldToLocal(at.clone()));
  o.quaternion.copy(o.parent!.getWorldQuaternion(_q).invert().multiply(turn));
}

/** the place to stand for `src` (world), and the book's middle (world) */
export function standWorld(src: Source): Vec3 {
  const s = standOf(src);
  return study.group!.localToWorld(new Vec3(s.x, 0, s.y));
}
