// The village's map (M, or the touch Map button, in the lobby): a sheet of parchment painted with the village as the
// minimap draws it close up (villageMapArt.ts), creased where it's folded (villageMapPaper.ts); each object's name on
// it a button that walks the hero there and uses it, and a mark where he stands. It unfolds as a real sheet of paper
// (villageMapFold.ts, villageMapLeaves.ts): before the eyes the folded packet comes up, the half folded up behind it
// drops open and its leaves are drawn out one after another; through his eyes he opens it in his own hands
// (entities/heldMap.ts), a concertina drawn apart by its sides, nothing of it moving that a hand doesn't move. Each
// leaf is shaded by how far it's turned from the light, and it folds back the same way as it's put away. The fold is stepped by the game's frames (`updateVillageMap`); the sheet is drawn
// once, as it opens at a size it hasn't been drawn at. The whole of it: docs/agents/village-map.md.
import { HOUSES, HOUSE_OBJECTS, type RoomId } from '../data/houses';
import { G } from '../state';
import { COTTAGES, VILLAGE_OBJECTS, YARD, yardToWorld, type VillageObject } from '../data/village';
import { canvasOf, ctx2d } from '../core/textures';
import { sfx } from '../core/audio';
import { completeStep } from '../game/training';
import { input, isDown } from '../core/input';
import { viewMode, viewSettled } from '../core/renderer';
import { uiScales } from './scale';
import { villageTrees } from '../world/villageTreesSeen';
import { drawMap, drawMapSteps, toSheet } from './villageMapArt';
import { FOLDS, leavesAt } from './villageMapFold';
import { hideLeaves, leavesBeforeCamera, putLeavesAway, type MapLeaves } from './villageMapLeaves';
import { BEHIND, PAPER } from './villageMapPaper';
import { holdMap, mapHoldable } from '../entities/heldMap';
import { raiseSpeed, stowFor } from '../entities/mapStow';

/** the least gap between two names side by side, how far in a pointer stays from its name's corners, and the rounds
 *  names are pushed apart in (css px, at the reference layout's scale for the first two) */
const NAME_GAP = 3, TAIL_IN = 3, NAME_ROUNDS = 12;
/** how far a name stands over or under its place, for its pointer (px of the reference layout: `ui(8px)` in
 *  _villageMap.scss) */
const NAME_OFF = 8;
/** the objects named beside their places (to the east), not over them: the rack's, which over it stood in one row with
 *  the Sparring Shade's and the campfire's, the three pushed into strips across a phone's sheet */
const NAMED_BESIDE = new Set(['rack']);
/** where in the training yard its name points: a share of the way from its middle to its back */
const YARD_NAMED_AT = 0.45;
/** how long it takes to unfold or fold away (s): the packet up, the half behind it dropped, its leaves drawn out
 *  (1.5 and, in his hands, 2.1 till the owner asked: "map should unfold 1.5x faster") */
const FOLD_TIME = 1;
/** and in his own hands, through his eyes (entities/heldMap.ts): his hands down for it, the closed concertina
 *  brought up between them and drawn apart */
export const HELD_TIME = 1;
/** in his hands, how long his arms first take to swing what he holds down out of his sight, and after the sheet has
 *  gone, to bring it back up (s); and that as a share of the whole opening (from the owner: "weapon should not
 *  suddenly appear", "weapon goes down, map unfolds... and reverse, map folds, weapon goes up"). Put out of sight
 *  where his arms stood, the ranger's bow came back in his hand from nowhere as the sheet went; at 0.4 s the
 *  fighter's axe, out of sight after a little of the swing, came back into sight in 13 frames (`lab ui --states
 *  villageMapSwap`: 15 at the least) */
export const LOWER_TIME = 0.5;
const LOWER_SHARE = LOWER_TIME / (LOWER_TIME + HELD_TIME);
/** how many panels the sheet is cut into */
const PANELS = FOLDS.across * FOLDS.down;

export interface VillageMapHooks {
  /** an object picked on the map: the hero walks there and uses it */
  go(o: VillageObject): void;
  /** a place picked on the map that has nothing to use (the training yard): the hero walks there */
  walk(x: number, z: number): void;
}

let hooks: VillageMapHooks;
let root: HTMLElement, sheet: HTMLElement, you: HTMLElement;
/** each house's name on the sheet, its line naming the partners inside, and what that last said (ui/houseMarks.ts) */
const houseNames = new Map<RoomId, { button: HTMLElement; inside: HTMLElement; says: string }>();
const panels: { el: HTMLElement; canvas: HTMLCanvasElement }[] = [];
/** the real sheet to stand before the camera this frame, once the camera is placed (none in his hands or flat) */
let beforeCamera: MapLeaves | null = null;
/** whether it's wanted open, how far it's open (0 folded away, 1 flat), and the size it was last drawn at */
let wanted = false, open = 0, drawnAt = '';
/** how far it's seen through as he walks (0 not at all, 1 as far as `SEE_THROUGH`) */
let seenThrough = 0;
/** the page's `--ui` the names were last laid out at. They're sized by it, and the page is told a new scale only once
 *  a window's size has stood (`markStood` in ui/scale.ts, 150 ms after its last resize): laid out by the resize alone,
 *  they were measured at the scale before, and lay over each other once the page was told the new one (a window
 *  dragged or a phone turned with the map open, or the map opened within that wait: `lab ui --states villageMap` on a
 *  phone's `--screen`, "Library" over "Training Yard") */
let laidAtScale = '';
/** the UI's scale as the page's stylesheet was last told it (`<html>`'s own style: no style is computed to read it) */
const styledScale = (): string => document.documentElement.style.getPropertyValue('--ui');
/** while he's walked with it open, how much of it is left, and how fast it goes and comes back (1/s): from play, "make
 *  map semi-transparent if user opens a map and attempts to walk... if not attempt to walk, then keep opaque". The whole
 *  map's opacity, as its rehearsal under the loading screen draws it (`.ahead`), so no new program is drawn with */
const SEE_THROUGH = 0.35, SEE_RATE = 8;
/** the keys that walk him, and the least push of the touch stick that does */
const WALK_KEYS = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
const STICK_WALKS = 0.1;

/** Whether the player is walking him now: a walking key held, or the touch stick pushed. */
const walking = (): boolean => WALK_KEYS.some(isDown) || Math.hypot(input.stick.x, input.stick.y) > STICK_WALKS;

/** A house, a door in it (inline SVG, in the name's colour): a house to go into. */
const HOUSE_ICON = '<svg class="vm-house" viewBox="0 0 16 16" aria-hidden="true">'
  + '<path d="M1.5 8 8 2l6.5 6h-2v6h-9V8z" fill="currentColor"/>'
  + '<path d="M6.5 14v-4h3v4z" fill="#f0e2c4"/></svg>';

/** The map's markup filled in: its panels, its names, its mark. */
export function initVillageMap(h: VillageMapHooks): void {
  hooks = h;
  root = document.querySelector<HTMLElement>('#vmap')!;
  sheet = root.querySelector<HTMLElement>('.vm-sheet')!;
  const holder = sheet.querySelector<HTMLElement>('.vm-panels')!;
  for (let i = 0; i < PANELS; i++) {
    const el = document.createElement('div');
    el.className = 'vm-panel';
    const canvas = document.createElement('canvas');
    el.append(canvas);
    holder.append(el);
    panels.push({ el, canvas });
  }
  const names = sheet.querySelector<HTMLElement>('.vm-names')!;
  for (const o of VILLAGE_OBJECTS) {
    const b = document.createElement('button');
    b.className = 'vm-name';
    b.dataset.use = o.use;
    b.classList.toggle('beside', NAMED_BESIDE.has(o.id));
    if (o.biome) b.dataset.biome = o.biome;
    b.textContent = o.name;
    const [u, v] = toSheet(o.at[0], o.at[1]);
    b.style.left = `${u * 100}%`;
    b.style.top = `${v * 100}%`;
    b.addEventListener('click', () => {
      sfx.click();
      setVillageMap(false);
      hooks.go(o);
    });
    names.append(b);
  }
  // (the houses walked into, a house drawn before each name: from play, "something that indicates that you can go in
  // it"; its tail on the house's middle, a click walking him to its door and in)
  for (const o of HOUSE_OBJECTS) {
    if (o.room || !o.into) continue;
    const b = document.createElement('button');
    b.className = 'vm-name';
    b.dataset.use = o.use;
    b.innerHTML = `${HOUSE_ICON}<span></span><small class="vm-inside" hidden></small>`;
    b.querySelector('span')!.textContent = o.name;
    houseNames.set(o.into, { button: b, inside: b.querySelector<HTMLElement>('.vm-inside')!, says: '' });
    b.setAttribute('aria-label', `${o.name}: go in`);
    const cottage = COTTAGES[HOUSES[o.into].cottage!];
    const [u, v] = toSheet(cottage.x, cottage.z);
    b.style.left = `${u * 100}%`;
    b.style.top = `${v * 100}%`;
    b.addEventListener('click', () => {
      sfx.click();
      setVillageMap(false);
      hooks.go(o);
    });
    names.append(b);
  }
  // (the training yard has nothing to use, but is a place to go: from play, "why I cannot click training yard ?")
  const yard = document.createElement('button');
  yard.className = 'vm-name';
  yard.dataset.use = 'yard';
  yard.textContent = 'Training Yard';
  // (its name points into its back half, where nothing else is named: at its middle the name stood in one row with the
  // Weapons Rack's, beside it at the fence, and on a 1920x1080 screen the two were pushed apart, the rack's 83 px off
  // its swords and still on the yard's)
  const [yx, yz] = yardToWorld(0, 0), [yu, yv] = toSheet(...yardToWorld(0, YARD_NAMED_AT * YARD.halfZ));
  yard.style.left = `${yu * 100}%`;
  yard.style.top = `${yv * 100}%`;
  yard.addEventListener('click', () => {
    sfx.click();
    setVillageMap(false);
    hooks.walk(yx, yz);
  });
  names.append(yard);
  you = sheet.querySelector<HTMLElement>('.vm-you')!;
  root.querySelector<HTMLElement>('.vm-close')!.addEventListener('click', () => setVillageMap(false));
  // (a click on the parchment's margin, off the sheet, folds it away)
  root.addEventListener('click', (e) => { if (e.target === root) setVillageMap(false); });
  addEventListener('resize', () => {
    drawnAt = '';
    if (!wanted) return;
    drawSheet();
    layPanels();
    layNames();
  });
}

/** Whether the map is open (or opening). */
export const villageMapOpen = (): boolean => wanted;

/** The map opened, or folded away. */
export function setVillageMap(on: boolean): void {
  if (on === wanted) return;
  wanted = on;
  if (on) {
    completeStep('map');
    // (shown first: hidden, the sheet has no size to be drawn at)
    root.classList.remove('hidden');
    drawSheet();
    layPanels();
    layNames();
    root.setAttribute('aria-hidden', 'false');
    sfx.click();
  }
  root.classList.toggle('open', on);
}

/** a stage of the map's rehearsal under the loading screen (`layOutMapAhead`) */
export type MapAhead = 'folding' | 'flat' | 'done';

/**
 * The map shown over the loading screen unseen (`.ahead`: 0.4% opaque, one level of a colour's 255, nothing taking a
 * click), half folded and then flat with its names, so Chrome builds the Skia programs its first raster and its turned
 * panels' drawing take while the hero is built; `done` puts it away. A first visit's first opening of it held Chrome's
 * GPU process 4.0 s, then 0.85 s as it unfolded and 0.78 s as it lay flat (`npm run stalls -- --scenario walks`).
 * Over the loading screen, not under it: Chrome draws nothing an opaque layer covers, and a turned panel's programs
 * are its drawing's.
 */
/** Paced boot version of `layOutMapAhead` that yields via `yieldStep` between map-painting stages. */
export async function layOutMapAheadPaced(stage: MapAhead, yieldStep: () => Promise<void>): Promise<void> {
  root.classList.toggle('ahead', stage !== 'done');
  if (stage === 'done') {
    if (wanted) return;
    root.classList.add('hidden');
    root.classList.remove('open', 'flat');
    root.style.removeProperty('--vm-open');
    return;
  }
  root.classList.remove('hidden');
  root.classList.add('open');
  await drawSheetPaced(yieldStep);
  layNames();
  const flat = stage === 'flat';
  layPanels();
  root.style.setProperty('--vm-open', flat ? '1' : '0.5');
  root.classList.toggle('flat', flat);
}

/** The sheet drawn in yielded steps during boot so the loading screen keeps painting. */
async function drawSheetPaced(yieldStep: () => Promise<void>): Promise<void> {
  const ratio = devicePixelRatio || 1;
  const w = Math.round(sheet.clientWidth * ratio), h = Math.round(sheet.clientHeight * ratio);
  const key = `${w}x${h}|${villageTrees.length}`;
  if (!w || !h || drawnAt === key) return;
  drawnAt = key;
  const whole = canvasOf(w, h);
  for (const _ of drawMapSteps(ctx2d(whole), w, h)) await yieldStep();
  const pw = Math.ceil(w / FOLDS.across), ph = Math.ceil(h / FOLDS.down);
  for (const [i, { canvas }] of panels.entries()) {
    const column = i % FOLDS.across, row = Math.floor(i / FOLDS.across);
    canvas.width = pw;
    canvas.height = ph;
    ctx2d(canvas).drawImage(whole, column * pw, row * ph, pw, ph, 0, 0, pw, ph);
  }
}

export function layOutMapAhead(stage: MapAhead): void {
  root.classList.toggle('ahead', stage !== 'done');
  if (stage === 'done') {
    if (wanted) return;
    root.classList.add('hidden');
    root.classList.remove('open', 'flat');
    root.style.removeProperty('--vm-open');
    return;
  }
  root.classList.remove('hidden');
  root.classList.add('open');
  drawSheet();
  layNames();
  const flat = stage === 'flat';
  layPanels();
  root.style.setProperty('--vm-open', flat ? '1' : '0.5');
  root.classList.toggle('flat', flat);
}

/** Whether he holds the map in his own hands: seen through his eyes, the sheet is a real one in his view
 *  (entities/heldMap.ts), and only its names, his mark and Close are drawn over the screen. */
const inHands = (): boolean => viewMode() === 'first' && viewSettled() && !!G.player.model.hands && mapFitsHands();

/** Whether the sheet is wide enough on this screen for two hands to hold it by its ends (a phone held upright: no,
 *  and there it opens before his eyes in every view). */
export const mapFitsHands = (): boolean => mapHoldable(sheet.clientWidth / innerWidth);

/** The map as a real sheet of paper this frame (ui/villageMapLeaves.ts), `seen` opaque: in his hands, or before the
 *  camera until it has settled `flat` (the kit's sheet in its place then, the real one out of sight, its pictures
 *  kept for folding it away); none where motion is reduced out of his hands, a fade of the flat sheet alone. */
function showAsPaper(handsOn: boolean, reduced: boolean, seen: number, flat: number): void {
  const real = handsOn || (!reduced && open < 1);
  const { sheet: unfolded, lowered, emptied } = handsShares(handsOn, reduced);
  const state: MapLeaves | null = !real ? null : {
    open: unfolded, fade: reduced ? open : null, lowered, emptied, seen, drawn: drawnAt, paper: PAPER,
    stow: stowFor(G.player.gear, G.player.model),
    // (the world behind as dark as the flat sheet's backdrop will have it, less what that has laid on already)
    dim: handsOn ? 0 : 1 - (1 - BEHIND * open) / (1 - BEHIND * flat),
    wide: sheet.clientWidth / innerWidth, tall: sheet.clientHeight / innerHeight,
    panels: panels.map((panel) => panel.canvas),
  };
  holdMap(handsOn ? state : null);
  beforeCamera = handsOn ? null : state;
  if (!real) hideLeaves();
}

/** How far the sheet is unfolded this frame, how far his arms have swung down for it and whether what he held is
 *  put away: in his hands the arms swing first and the sheet comes after (none of that where motion is reduced: what
 *  he holds goes at once, his arms still). */
function handsShares(handsOn: boolean, reduced: boolean): { sheet: number; lowered: number; emptied: boolean } {
  if (!handsOn) return { sheet: open, lowered: 0, emptied: false };
  if (reduced) return { sheet: open, lowered: 0, emptied: open > 0 };
  const down = Math.min(1, open / LOWER_SHARE);
  const sheet = Math.max(0, (open - LOWER_SHARE) / (1 - LOWER_SHARE));
  return { sheet, lowered: down, emptied: down >= 1 };
}

/** The map's real sheet stood before the camera, once the frame's camera is placed (main.ts). */
export function showVillageMapSheet(): void {
  if (beforeCamera) leavesBeforeCamera(beforeCamera, G.camera);
}

/** The map's frame: its fold stepped toward open or away, the hero's mark where he stands. */
export function updateVillageMap(dt: number): void {
  if (!wanted && open === 0) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const handsOn = inHands();
  const time = reduced ? 0.25 : handsOn ? HELD_TIME + LOWER_TIME : FOLD_TIME;
  const raising = !wanted && handsOn && !reduced && open <= LOWER_SHARE;
  const speed = raising ? raiseSpeed(stowFor(G.player.gear, G.player.model), open / LOWER_SHARE) : 1;
  open = Math.min(1, Math.max(0, open + (wanted ? 1 : -1) * dt * speed / time));
  root.classList.toggle('in-hands', handsOn && open > 0);
  if (!wanted && open === 0) {
    holdMap(null);
    beforeCamera = null;
    putLeavesAway();
    root.classList.add('hidden');
    root.setAttribute('aria-hidden', 'true');
    seenThrough = 0;
    root.style.removeProperty('opacity');
    return;
  }
  if (wanted && styledScale() !== laidAtScale) {
    drawSheet();
    layPanels();
    layNames();
  }
  seenThrough += ((wanted && walking() ? 1 : 0) - seenThrough) * (1 - Math.exp(-SEE_RATE * dt));
  if (seenThrough < 0.001) root.style.removeProperty('opacity');
  else root.style.opacity = (1 - (1 - SEE_THROUGH) * seenThrough).toFixed(3);
  // (how much of the flat sheet shows: none in his hands, a fade where motion is reduced, else as the real one settles)
  const flat = handsOn ? 0 : reduced ? open : leavesAt(open, false).settled;
  showAsPaper(handsOn, reduced, 1 - (1 - SEE_THROUGH) * seenThrough, flat);
  root.style.setProperty('--vm-open', handsShares(handsOn, reduced).sheet.toFixed(3));
  root.style.setProperty('--vm-flat', flat.toFixed(3));
  root.classList.toggle('flat', open === 1);
  const p = G.player.pos;
  const [u, v] = toSheet(p.x, p.z);
  you.style.transform = `translate(${(u * sheet.clientWidth).toFixed(1)}px, ${(v * sheet.clientHeight).toFixed(1)}px)` +
    ` rotate(${(-G.player.facing * 180 / Math.PI + 180).toFixed(1)}deg)`;
}

/** Each house's name says who of the party is inside (ui/houseMarks.ts, every frame), the page touched only as it
 *  changes, and the names laid clear of each other again as one grows. */
export function showWhoIsInside(inside: ReadonlyMap<RoomId, readonly string[]>): void {
  let changed = false;
  for (const [id, name] of houseNames) {
    const names = inside.get(id);
    const says = names ? `${names.join(', ')} inside` : '';
    if (says === name.says) continue;
    name.says = says;
    name.inside.textContent = says;
    name.inside.hidden = !says;
    name.button.classList.toggle('occupied', !!says);
    changed = true;
  }
  if (changed && wanted) layNames();
}

/** Each panel of the flat sheet stood in its place on it (the kit reads where: villageMapSheet.ts). */
function layPanels(): void {
  const wide = sheet.clientWidth / FOLDS.across, tall = sheet.clientHeight / FOLDS.down;
  panels.forEach(({ el }, i) => {
    const column = i % FOLDS.across, row = Math.floor(i / FOLDS.across);
    el.style.transform = `translate(${(column * wide).toFixed(1)}px, ${(row * tall).toFixed(1)}px)`;
  });
}

/** A name on the map as `layNames` lays it out (css px of the sheet): its middle at its place, how far aside it's
 *  moved, and whether it stands beside or below its place. */
interface LaidName {
  el: HTMLElement;
  beside: boolean;
  below: boolean;
  /** its place on the sheet */
  placeX: number;
  placeY: number;
  x: number;
  y: number;
  wide: number;
  tall: number;
  aside: number;
}

/** `name`'s middle as it stands over its place, beside it or below it (its pointer between). */
function standName(name: LaidName): void {
  const { el } = name;
  name.x = name.placeX + (name.beside ? (el.offsetHeight + el.offsetWidth) / 2 : 0);
  // (its middle as drawn: its pointer's room, `ui(8px)` in _villageMap.scss, and half its height off its place)
  const off = NAME_OFF * uiScales.ui + el.offsetHeight / 2;
  name.y = name.placeY + (name.beside ? 0 : name.below ? off : -off);
  name.wide = el.offsetWidth;
  name.aside = 0;
}

/** How far `a` and `b` overlap across, if they lie in one row (0: clear of each other): one a row apart from the
 *  other by less than the gap is in it (on a 751x298 phone the Campfire's touched the Sparring Shade's from below). */
function overlapAcross(a: LaidName, b: LaidName): number {
  if (Math.abs(a.y - b.y) >= (a.tall + b.tall) / 2 + NAME_GAP) return 0;
  const [left, right] = a.x + a.aside <= b.x + b.aside ? [a, b] : [b, a];
  const apart = right.x + right.aside - (left.x + left.aside);
  return Math.max(0, (left.wide + right.wide) / 2 + NAME_GAP - apart);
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
      const least = name.wide / 2 - name.x;
      const most = across - name.wide / 2 - name.x;
      // (moved no further than its pointer reaches under it, its place kept: widened to reach instead, the names of a
      // phone's crowded row grew past the sheet and over each other; the one still lying on another stands below)
      // (one beside its place not at all: its pointer is at its end, and any way aside took it off its place)
      const reach = name.beside ? 0 : name.wide / 2 - TAIL_IN;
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
  const free = names.filter((n) => !n.beside && !n.below && n.placeY + 2 * n.tall <= down);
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

/**
 * The names moved aside as far as they need to lie clear of each other and within the sheet, each pointer still at its
 * place: the Chronicle and the Stash stand either side of the hall's porch, and the one lay over the other (from play,
 * "need to fix the map, there is overlap"). A name that still lies on another stands below its place, its pointer up:
 * on a phone held sideways (844x390) the sheet is some 420 px across, and the six names along its lower row (the
 * Thornwood's portal, Odo's, the Library, the Campfire, the yard, the rack) took some 600, pushed off the sheet and
 * over each other. Their sizes follow the UI's scale and the sheet the window's, so it's done for the size it's shown at.
 */
function layNames(): void {
  laidAtScale = styledScale();
  const across = sheet.clientWidth, down = sheet.clientHeight;
  const all = [...sheet.querySelectorAll<HTMLElement>('.vm-name')];
  // (each measured at its own width and over its place, a widening and a lowering of a size before let go)
  for (const el of all) {
    el.style.width = '';
    el.classList.remove('below');
  }
  const names: LaidName[] = all.map((el) => {
    const name = {
      el, beside: el.classList.contains('beside'), below: false,
      placeX: (parseFloat(el.style.left) / 100) * across, placeY: (parseFloat(el.style.top) / 100) * down,
      x: 0, y: 0, wide: 0, tall: el.offsetHeight, aside: 0,
    };
    standName(name);
    return name;
  });
  pushApart(names, across);
  for (let lowered = 0; lowered < names.length && lowerOne(names, across, down); lowered++);
  for (const { el, wide, aside, below } of names) {
    const reach = wide / 2 - TAIL_IN;
    el.classList.toggle('below', below);
    if (wide > el.offsetWidth) el.style.width = `${wide.toFixed(1)}px`;
    el.style.setProperty('--aside', `${aside.toFixed(1)}px`);
    el.style.setProperty('--tail', `${Math.min(reach, Math.max(-reach, -aside)).toFixed(1)}px`);
  }
}

/** The sheet drawn at its size on the screen, and cut into its panels (once a size, and again once the village's
 *  trees stand: its rehearsal under the loading screen may come before they're placed). */
function drawSheet(): void {
  const ratio = devicePixelRatio || 1;
  const w = Math.round(sheet.clientWidth * ratio), h = Math.round(sheet.clientHeight * ratio);
  const key = `${w}x${h}|${villageTrees.length}`;
  if (!w || !h || drawnAt === key) return;
  drawnAt = key;
  const whole = canvasOf(w, h);
  drawMap(ctx2d(whole), w, h);
  const pw = Math.ceil(w / FOLDS.across), ph = Math.ceil(h / FOLDS.down);
  for (const [i, { canvas }] of panels.entries()) {
    const column = i % FOLDS.across, row = Math.floor(i / FOLDS.across);
    canvas.width = pw;
    canvas.height = ph;
    ctx2d(canvas).drawImage(whole, column * pw, row * ph, pw, ph, 0, 0, pw, ph);
  }
}
