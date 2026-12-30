// Where the names stand on a large map (ui/villageMap.ts): each over its place, moved aside or under it till no two lie over one
// another. A place's own map (ui/placeSheets.ts) names its rooms in the middle of each, and may have more names than a small
// screen holds: a room too small for its name has a number (ui/roomKey.ts), and of the rest those wanted least are left out there.
import { nameInWords, numberRooms } from './roomKey';
import { letterRooms, roomLeft } from './roomLettering';
import { uiScales } from './scale';

/** the least gap between two names side by side, how far in a pointer stays from its name's corners, and the rounds
 *  names are pushed apart in (css px, at the reference layout's scale for the first two) */
const NAME_GAP = 3, TAIL_IN = 3, NAME_ROUNDS = 12;
/** the least gap between two rooms' names, which have a wall between them (css px) */
const ROOM_GAP = 1;
/** how far a name stands over or under its place, for its pointer (px of the reference layout: `ui(8px)` in
 *  _villageMap.scss) */
const NAME_OFF = 8;
/** how much two names may lie over one another before one is left out (css px) */
const TOUCHING = 0.5;
/** half his mark's side (px of the reference layout: `ui(22px)` in _villageMap.scss), the least gap left round it as a
 *  name gives way, and how much further off he goes before it's put back (css px) */
const MARK = 11, MARK_GAP = 1, MARK_LEFT = 4;

/** A name on the map as `layNames` lays it out (css px of the sheet): its middle at its place, how far aside it's
 *  moved, and whether it stands beside or below its place. */
interface LaidName {
  el: HTMLElement;
  beside: boolean;
  /** in the middle of its place, with no pointer: a room's, and how far aside it may go to the west and the east */
  room: { west: number; east: number } | null;
  below: boolean;
  /** its place on the sheet */
  placeX: number;
  placeY: number;
  x: number;
  y: number;
  wide: number;
  tall: number;
  aside: number;
  /** how far it's moved off his mark (`clearOfHim`) */
  given: Given;
}
/** A name moved off his mark: aside and down (css px). */
interface Given { aside: number; down: number }
const STAYS: Given = { aside: 0, down: 0 };

/** `name`'s middle as it stands over its place, beside it or below it (its pointer between). */
function standName(name: LaidName): void {
  const { el } = name;
  name.x = name.placeX + (name.beside ? (el.offsetHeight + el.offsetWidth) / 2 : 0);
  // (its middle as drawn: its pointer's room, `ui(8px)` in _villageMap.scss, and half its height off its place)
  const off = NAME_OFF * uiScales.ui + el.offsetHeight / 2;
  name.y = name.placeY + (name.beside || name.room ? 0 : name.below ? off : -off);
  name.wide = el.offsetWidth;
  name.aside = 0;
}

/** the parts of the building a place's own map has in its middle (css px of the sheet), for the names of what's beside it to keep off:
 *  over it they hid its rooms and its stairs, and each floor's names pushed them somewhere else */
let building: NameBox[] = [];

/** How far aside `name` may stand, its pointer reaching `reach`: within the sheet `across` wide, and off the building. */
function asideOf(name: LaidName, across: number, reach: number): [number, number] {
  let least = name.wide / 2 - name.x, most = across - name.wide / 2 - name.x;
  for (const { x, y, w, h } of building) {
    if (Math.abs(name.y - y) >= (name.tall + h) / 2) continue;
    const off = (w + name.wide) / 2 + NAME_GAP;
    if (name.placeX < x - w / 2) most = Math.min(most, Math.max(-reach, x - off - name.x));
    else if (name.placeX > x + w / 2) least = Math.max(least, Math.min(reach, x + off - name.x));
  }
  return [least, most];
}

/** How far aside a room's name `el` may go within what its room leaves it: past it, it's in its middle. */
function roomFor(el: HTMLElement, across: number): LaidName['room'] {
  const { wide, west, east } = roomLeft(el, across), spare = (wide - el.offsetWidth) / 2;
  return spare + (west + east) / 2 < 0 ? { west: 0, east: 0 } : { west: -spare - west, east: spare + east };
}

/** the least gap between two names */
const gapOf = (a: LaidName, b: LaidName): number => (a.room && b.room ? ROOM_GAP : NAME_GAP);

/** How far `a` and `b` overlap across, if they lie in one row (0: clear of each other): one a row apart from the
 *  other by less than the gap is in it (on a 751x298 phone the Campfire's touched the Sparring Shade's from below). */
function overlapAcross(a: LaidName, b: LaidName): number {
  if (Math.abs(a.y - b.y) >= (a.tall + b.tall) / 2 + gapOf(a, b)) return 0;
  const [left, right] = a.x + a.aside <= b.x + b.aside ? [a, b] : [b, a];
  const apart = right.x + right.aside - (left.x + left.aside);
  return Math.max(0, (left.wide + right.wide) / 2 + gapOf(a, b) - apart);
}

/** The names pushed apart across, within the sheet `across` wide, each no further than its pointer reaches. */
function pushApart(names: LaidName[], across: number): void {
  for (let round = 0; round < NAME_ROUNDS; round++) {
    for (const [i, a] of names.entries()) {
      for (const b of names.slice(i + 1)) {
        const short = overlapAcross(a, b);
        if (short <= 0) continue;
        const [left, right] = a.x + a.aside <= b.x + b.aside ? [a, b] : [b, a];
        left.aside -= short / 2;
        right.aside += short / 2;
      }
    }
    for (const name of names) {
      if (name.room) {
        name.aside = Math.min(name.room.east, Math.max(name.room.west, name.aside));
        continue;
      }
      // (moved no further than its pointer reaches under it, its place kept: widened to reach instead, the names of a
      // phone's crowded row grew past the sheet and over each other; the one still lying on another stands below)
      // (one beside its place not at all: its pointer is at its end, and any way aside took it off its place)
      const reach = name.beside ? 0 : name.wide / 2 - TAIL_IN;
      const [least, most] = asideOf(name, across, reach);
      name.aside = Math.min(most, reach, Math.max(least, -reach, name.aside));
    }
  }
}

/** How much the names lie over one another in all (px across), as `pushApart` left them. */
function overlapsOf(names: LaidName[]): number {
  let sum = 0;
  for (const [i, a] of names.entries()) {
    for (const b of names.slice(i + 1)) sum += overlapAcross(a, b);
  }
  return sum;
}

/** The names laid out again from their places, each that's `below` standing below its own. */
function relay(names: LaidName[], across: number): number {
  for (const name of names) standName(name);
  pushApart(names, across);
  return overlapsOf(names);
}

/** The name stood below its place that leaves the names lying least over one another (on the sheet `across` by
 *  `down`), if any lessens it: whether one was. Every name of a crowded row lowered, they lay over each other below
 *  it as they had above; the first that lessened it taken, a phone's (751x298) Campfire went down onto the Sparring
 *  Shade's. */
function lowerOne(names: LaidName[], across: number, down: number): boolean {
  const before = overlapsOf(names);
  if (before <= 0.5) return false;
  const free = names.filter((n) => !n.beside && !n.room && !n.below && n.placeY + 2 * n.tall <= down);
  const crowded = free.filter((n) => names.some((o) => o !== n && overlapAcross(n, o) > 0.5));
  let best: LaidName | null = null;
  let least = before - 0.5;
  for (const name of crowded) {
    name.below = true;
    const left = relay(names, across);
    name.below = false;
    if (left < least) {
      least = left;
      best = name;
    }
  }
  if (best) best.below = true;
  relay(names, across);
  return best !== null;
}

/** The names left once those wanted least (the last of `names`) that still lie over another are taken out. */
function thinned(names: LaidName[], across: number, down: number): LaidName[] {
  let left = names;
  while (overlapsOf(left) > TOUCHING) {
    const over = left.findLastIndex((name) => left.some((other) => other !== name && overlapAcross(name, other) > TOUCHING));
    if (over < 0) break;
    left = left.filter((_, nth) => nth !== over);
    for (const name of left) name.below = false;
    relay(left, across);
    for (let lowered = 0; lowered < left.length && lowerOne(left, across, down); lowered++);
  }
  return left;
}

/** A name `wide` px across stood `aside`, its pointer still at its place. */
function writeAside(el: HTMLElement, aside: number, wide: number): void {
  const reach = wide / 2 - TAIL_IN;
  el.style.setProperty('--aside', `${aside.toFixed(1)}px`);
  el.style.setProperty('--tail', `${Math.min(reach, Math.max(-reach, -aside)).toFixed(1)}px`);
}

/** The names of a place's own map as they're laid, for them to give way to his mark. */
let standing: LaidName[] = [];

/** `name`'s box, moved as `given` has it. */
const boxOf = ({ x, y, aside, wide, tall }: LaidName, given: Given): { x: number; y: number; w: number; h: number } =>
  ({ x: x + aside + given.aside, y: y + given.down, w: wide, h: tall });
type NameBox = ReturnType<typeof boxOf>;
/** Whether two boxes given by their middles lie nearer than `gap` both ways. */
const near = (a: NameBox, b: NameBox, gap: number): boolean =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap;

/** How far down its place's other side is, its pointer turned. */
const otherSide = (name: LaidName): number => 2 * (name.placeY - name.y);

/** The ways a room's name gets off his mark: aside within its own room, then past it up or down, the nearer first. */
function roomWays(name: LaidName, { west, east }: { west: number; east: number }, mark: NameBox): Given[] {
  const clear = (mark.w + name.wide) / 2 + MARK_GAP, past = (mark.h + name.tall) / 2 + MARK_GAP;
  const asides = [mark.x - clear, mark.x + clear].map((x) => x - name.x - name.aside)
    .filter((aside) => name.aside + aside >= west && name.aside + aside <= east);
  const nearest = (ways: number[]): number[] => ways.sort((one, other) => Math.abs(one) - Math.abs(other));
  return [
    ...nearest(asides).map((aside): Given => ({ aside, down: 0 })),
    ...nearest([mark.y - past, mark.y + past].map((y) => y - name.y)).map((down): Given => ({ aside: 0, down })),
  ];
}

/** The ways a place's name gets off his mark: turned to its place's other side, there aside past a name in its way as far as
 *  its pointer reaches, the least first, and last past him the way it stands. */
function placeWays(name: LaidName, mark: NameBox): Given[] {
  const turned: Given = { aside: 0, down: otherSide(name) }, there = boxOf(name, turned);
  const asides = standing.filter((other) => other !== name && near(there, boxOf(other, other.given), 0)).flatMap((other) => {
    const { x, w } = boxOf(other, other.given), clear = (w + name.wide) / 2 + ROOM_GAP;
    return [x - clear, x + clear].map((to) => to - there.x);
  }).filter((aside) => Math.abs(name.aside + aside) <= name.wide / 2 - TAIL_IN);
  const past = (mark.h + name.tall) / 2 + MARK_GAP;
  return [
    turned,
    ...asides.sort((one, other) => Math.abs(one) - Math.abs(other)).map((aside): Given => ({ ...turned, aside })),
    { aside: 0, down: (name.below ? mark.y + past : mark.y - past) - name.y },
  ];
}

/** How `name` is moved off his mark: not at all where it's clear of it, null where no way is free. */
function givenWay(name: LaidName, mark: NameBox): Given | null {
  const moved = name.given.aside || name.given.down;
  if (!near(boxOf(name, STAYS), mark, moved ? MARK_LEFT : 0)) return STAYS;
  const ways = name.room ? roomWays(name, name.room, mark) : placeWays(name, mark);
  return ways.find((way) => !near(boxOf(name, way), mark, 0)
    && !standing.some((other) => other !== name && near(boxOf(name, way), boxOf(other, other.given), 0))) ?? null;
}

/** The names of a place's own map off his mark, which stands at (x, y) on the sheet (css px): one under it gives way while
 *  he's there, and a room's that has no way to is left out, but his own in words (its number is lit in the key). Called each frame: the page is written only as
 *  one moves. */
export function clearOfHim(x: number, y: number): void {
  const side = 2 * MARK * uiScales.ui;
  const mark = { x, y, w: side, h: side };
  const his = standing.find(({ room }) => room);
  for (const name of standing) {
    if (name.beside) continue;
    const way = givenWay(name, mark), named = name === his && !name.el.classList.contains('keyed');
    const out = !way && !!name.room && !named;
    if (name.el.hidden !== out) name.el.hidden = out;
    const { aside, down } = way ?? STAYS;
    // (one past his mark follows him by whole pixels, not each hair's breadth)
    const still = Math.abs(aside - name.given.aside) < 1 && Math.abs(down - name.given.down) < 1;
    if (still && !!(aside || down) === !!(name.given.aside || name.given.down)) continue;
    name.given = { aside, down };
    const turned = !name.room && !!down && down === otherSide(name);
    name.el.classList.toggle('below', name.below !== turned);
    name.el.style.setProperty('--down', `${(turned ? 0 : down).toFixed(1)}px`);
    writeAside(name.el, name.aside + aside, name.wide);
  }
}

/**
 * The names moved aside as far as they need to lie clear of each other and within the sheet, each pointer still at its
 * place: the Chronicle and the Stash stand either side of the hall's porch, and the one lay over the other (from play,
 * "need to fix the map, there is overlap"). A name that still lies on another stands below its place, its pointer up:
 * on a phone held sideways (844x390) the sheet is some 420 px across, and the six names along its lower row (the
 * Thornwood's portal, Odo's, the Library, the Campfire, the yard, the rack) took some 600, pushed off the sheet and
 * over each other. Their sizes follow the UI's scale and the sheet the window's, so it's done for the size it's shown at.
 * With `fewer`, those that find no room are left out, the last named first. Those beside a building keep off its `parts`
 * (each by two corners, shares of the sheet). Returns the rooms shown by a number, in its order: as they were numbered with the sheet
 * brought `closer`.
 */
export function layNames(
  sheet: HTMLElement, fewer = false, parts: readonly (readonly (readonly number[])[])[] = [], closer = false,
): HTMLElement[] {
  const across = sheet.clientWidth, down = sheet.clientHeight;
  building = parts.map(([[u0, v0], [u1, v1]]) =>
    ({ x: ((u0 + u1) / 2) * across, y: ((v0 + v1) / 2) * down, w: (u1 - u0) * across, h: (v1 - v0) * down }));
  const all = [...sheet.querySelectorAll<HTMLElement>('.vm-name')];
  // (each measured at its own width and over its place, a widening and a lowering of a size before let go)
  for (const el of all) {
    el.style.width = '';
    el.classList.remove('below');
    el.style.removeProperty('--down');
    el.hidden = false;
  }
  const rooms = all.filter((el) => el.dataset.wide);
  nameInWords(rooms);
  const keyed = numberRooms([...letterRooms(rooms, across)], !closer);
  const names: LaidName[] = all.map((el) => {
    const name = {
      el, beside: el.classList.contains('beside'), room: el.dataset.wide ? roomFor(el, across) : null, below: false,
      placeX: (parseFloat(el.style.left) / 100) * across, placeY: (parseFloat(el.style.top) / 100) * down,
      x: 0, y: 0, wide: 0, tall: el.offsetHeight, aside: 0, given: STAYS,
    };
    standName(name);
    return name;
  });
  pushApart(names, across);
  for (let lowered = 0; lowered < names.length && lowerOne(names, across, down); lowered++);
  const kept = fewer ? thinned(names, across, down) : names;
  for (const el of all) el.hidden = !kept.some((name) => name.el === el);
  for (const { el, wide, aside, below } of kept) {
    el.classList.toggle('below', below);
    if (wide > el.offsetWidth) el.style.width = `${wide.toFixed(1)}px`;
    writeAside(el, aside, wide);
  }
  standing = fewer ? kept : [];
  return keyed;
}
