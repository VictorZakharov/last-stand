// The village's map (M, or the touch Map button, in the lobby): a sheet of parchment painted with the village as the
// minimap draws it close up (villageMapArt.ts), creased where it's folded (villageMapPaper.ts); each object's name on
// it a button that walks the hero there and uses it, and a mark where he stands. It unfolds as a real sheet of paper
// (villageMapFold.ts, villageMapLeaves.ts): before the eyes the folded packet comes up, the half folded up behind it
// drops open and its leaves are drawn out one after another; through his eyes he opens it in his own hands
// (entities/heldMap.ts), a concertina drawn apart by its sides, nothing of it moving that a hand doesn't move. Each
// leaf is shaded by how far it's turned from the light, and it folds back the same way as it's put away. The fold is
// stepped by the game's frames (`updateVillageMap`), from the press itself: the sheet is drawn ahead by placeSheets.ts, as
// shapes the GPU draws at any size, and one not drawn yet is unfolded as the best there is. In a place with a large map of its own (`PlaceMap.sheet`,
// world/placeMap.ts: Highwarden) that one is unfolded in its stead. The whole of it: docs/agents/village-map.md.
import { houseInVillage, HOUSES, HOUSE_OBJECTS, type RoomId } from '../data/houses';
import { G } from '../state';
import { COTTAGES, VILLAGE_OBJECTS, YARD, yardToWorld, type VillageObject } from '../data/village';
import { sfx } from '../core/audio';
import { completeStep } from '../game/training';
import { input, isDown } from '../core/input';
import { viewMode, viewSettled } from '../core/renderer';
import { toSheet, VILLAGE_SHEET } from './villageMapArt';
import { drawVillageAhead, floorHere, placeSheetHere, sheetFor, sheetHere, stepPlaceSheet, type SheetPicture } from './placeSheets';
import { dropShapes, putShapes, SHAPES, shapesReady, slowShapes } from '../engine/shapePictures';
import { onSheet } from './mapSheetArt';
import { placeMapHere, placeTitle } from './placeMinimap';
import { leavesAt } from './villageMapFold';
import { mapMoving, mapView, stepMapZoom } from './villageMapGestures';
import { MapPace } from './villageMapPace';
import { isZoomed, type OnBox } from './villageMapZoom';
import { layRoomKey, lightHisRoom } from './roomKey';
import { clearOfHim, layNames as layNamesOn } from './villageMapNames';
import { leavesBeforeCamera, putLeavesAway, type MapLeaves } from './villageMapLeaves';
import { BEHIND, PAPER } from './villageMapPaper';
import { holdMap, mapHoldable } from '../entities/heldMap';
import type { PlaceSheet, SheetName } from '../world/placeMap';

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

export interface VillageMapHooks {
  /** an object picked on the map: the hero walks there and uses it */
  go(o: VillageObject): void;
  /** a place picked on the map that has nothing to use (the training yard): the hero walks there, on a floor `floor` m high */
  walk(x: number, z: number, floor?: number): void;
}

let hooks: VillageMapHooks;
let root: HTMLElement, frame: HTMLElement, sheet: HTMLElement, paper: HTMLElement, you: HTMLElement, namesOn: HTMLElement,
  hint: HTMLElement, key: HTMLElement, tools: HTMLElement;
/** a name gone into: its line naming the partners inside, and what that last said (ui/houseMarks.ts) */
interface HouseName { rooms: readonly RoomId[]; button: HTMLElement; inside: HTMLElement; says: string }
/** each house's of the village, and those of the place whose own map is shown */
const houseNames: HouseName[] = [];
let placeHouses: HouseName[] = [];
/** the village's names, put back as its map is next unfolded */
let villageNames: Element[] = [];
/** What's on the sheet: the place it's of and which of its floors, for its names and his mark, and its picture. */
interface Shown { place: PlaceSheet; floor: number; picture: SheetPicture }
let shown: Shown | null = null;
/** the names on it, as a place's own map gave them (none: the village's) */
let shownNames: readonly SheetName[] | null = null;
/** the real sheet to stand before the camera this frame, once the camera is placed (none in his hands or flat) */
let beforeCamera: MapLeaves | null = null;
/** whether it's wanted open, how far it's open (0 folded away, 1 flat) */
let wanted = false, open = 0;
/** how much of its names and his mark shows: they fade in once it lies flat, in so long (s), and go at once as it folds */
let namesIn = 0;
const NAMES_TIME = 0.25;
/** how far the flat sheet is up to its own light from the real one's it took the place of, and the world behind it down to its
 *  backdrop's; how long that takes (s), and back as it folds */
let lit = 0;
const LIT_TIME = 0.7, UNLIT_TIME = 0.1;
/** how far the flat sheet has come over the real one, which lies under it till it's lit; how long that takes (s). They aren't as
 *  light as each other, by more the darker the place he stands in: come over as the real one settles, in four frames, that was
 *  a step of 8% in one at midnight */
let over = 0;
const OVER_TIME = 0.25;
/** and once he brings it closer: the real one's picture isn't as sharp stretched */
const OVER_CLOSER = 0.04;
/** how far it's seen through as he walks (0 not at all, 1 as far as `SEE_THROUGH`) */
let seenThrough = 0;
/** the frames till its names are written and laid out: not in the press's own, which takes the sheet out (they show once it lies
 *  flat, and with the castle's 23 that frame was some 10 ms longer) */
let namesToLay = 0;
const NAMES_AFTER = 2;
/** how many times its whole size the sheet was last laid at, and its width and height as laid (css px): asked of the page every
 *  frame for his mark, they had it lay itself out once more in each, 1.4 ms */
let laidZoom = 1;
let laidSheet = { w: 0, h: 0 };
/** whether this device keeps up with it drawn whole as it's brought closer */
const pace = new MapPace();
/** how much closer than his hands hold it the flat sheet has wholly come over theirs (a share of its size) */
const PAST_HANDS = 0.12;
/** a harness's: false, the sheet he holds is seen alone however close it's brought, the flat one never over it */
export const FLAT_ONE = { overHands: true };
/** how much of the flat sheet the last frame showed */
let flatBefore = 0;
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

/** The map's markup filled in: its names, its mark. */
export function initVillageMap(h: VillageMapHooks): void {
  hooks = h;
  root = document.querySelector<HTMLElement>('#vmap')!;
  frame = root.querySelector<HTMLElement>('.vm-frame')!;
  sheet = root.querySelector<HTMLElement>('.vm-sheet')!;
  tools = root.querySelector<HTMLElement>('.vm-tools')!;
  hint = root.querySelector<HTMLElement>('.vm-hint')!;
  key = root.querySelector<HTMLElement>('.vm-key')!;
  paper = sheet.querySelector<HTMLElement>('.vm-paper')!;
  const names = namesOn = sheet.querySelector<HTMLElement>('.vm-names')!;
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
    houseNames.push(asHouse(b, o.name, [o.into]));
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
  villageNames = [...names.children];
  you = sheet.querySelector<HTMLElement>('.vm-you')!;
  root.querySelector<HTMLElement>('.vm-close')!.addEventListener('click', () => setVillageMap(false));
  // (a click on the parchment's margin, off the sheet, folds it away)
  root.addEventListener('click', (e) => { if (e.target === root) setVillageMap(false); });
  addEventListener('resize', () => {
    if (!wanted) return;
    if (!namesToLay) layNames();
    layTools();
  });
}

/** `button` made a house's, a house drawn before its name `text`, for the partners inside `rooms` to be named under it. */
function asHouse(button: HTMLElement, text: string, rooms: readonly RoomId[]): HouseName {
  button.innerHTML = `${HOUSE_ICON}<span></span><small class="vm-inside" hidden></small>`;
  button.querySelector('span')!.textContent = text;
  return { rooms, button, inside: button.querySelector<HTMLElement>('.vm-inside')!, says: '' };
}

/** `text`'s words as the one line or the two they're lettered in (`layNames`), parted nearest its middle. */
function wordsOf(text: string): HTMLElement[] {
  const spaces = [...text].flatMap((letter, nth) => (letter === ' ' ? [nth] : []));
  const off = (nth: number): number => Math.abs(nth - text.length / 2);
  const parted = spaces.sort((one, other) => off(one) - off(other))[0] ?? text.length;
  return [text.slice(0, parted), text.slice(parted + 1)].filter(Boolean).map((words) => {
    const line = document.createElement('span');
    line.textContent = words;
    return line;
  });
}

/** A name of the place's own map, a button that takes him there; or what says which of its floors is shown. */
function placeName({ text, at: [x, z], goes, room, into }: SheetName): HTMLElement {
  const button = document.createElement(goes ? 'button' : 'div');
  button.className = `vm-name${room ? ' room' : ''}${goes ? '' : ' floor'}`;
  const { view } = shown!.place;
  if (into) {
    button.dataset.use = 'enter';
    placeHouses.push(asHouse(button, text, into));
  } else if (room) {
    const across = view.x1 - view.x0;
    button.dataset.wide = String(room.wide / across);
    button.dataset.deep = String(room.deep / across);
    button.dataset.rim = String((room.rim ?? 0) / across);
    button.setAttribute('aria-label', text);
    const number = document.createElement('span');
    number.className = 'vm-number';
    number.hidden = true;
    button.replaceChildren(...wordsOf(text), number);
  } else button.textContent = text;
  const [u, v] = onSheet(view, x, z);
  button.style.left = `${u * 100}%`;
  button.style.top = `${v * 100}%`;
  if (!goes) return button;
  button.addEventListener('click', () => {
    sfx.click();
    setVillageMap(false);
    if ('walk' in goes) hooks.walk(...goes.walk, goes.up);
    else {
      const used = HOUSE_OBJECTS.find(({ id }) => id === goes.use);
      if (used) hooks.go(used);
    }
  });
  return button;
}

/** The map of where he is put on the sheet as it's drawn now, or the best there is till it's drawn. Whether it's of another place
 *  or floor. */
function putHereOn(): boolean {
  const place = sheetHere(), floor = floorHere(), picture = sheetFor(place, floor), before = shown;
  if (picture.shapes) putShapes(SHAPES.map, picture.shapes);
  paper.dataset.sheet = picture.shapes ? picture.key : '';
  if (before?.place === place && before.floor === floor && before.picture === picture) return false;
  shown = { place, floor, picture };
  if (before?.place === place && before.floor === floor) return false;
  root.setAttribute('aria-label', place === VILLAGE_SHEET ? 'Map of the village' : `Map of ${place.title}`);
  return true;
}

/** The names of where he is: of a place's own map, which floor it is first, then the room he stands in and the rest of
 *  its rooms by how far they are, as on a small screen the last find no room. */
function putNamesOn(): void {
  const { place, floor } = shown!;
  if (place === VILLAGE_SHEET) {
    if (!shownNames) return;
    shownNames = null;
    placeHouses = [];
    namesOn.replaceChildren(...villageNames);
    return;
  }
  shownNames = place.names(floor);
  const map = placeMapHere(), title = map && placeTitle(map);
  const here = place.at(G.player.pos.x, G.player.pos.z);
  const far = ({ text, room, goes, at: [x, z] }: SheetName): number =>
    (!goes ? -2 : !room ? Infinity : title?.endsWith(text) ? -1 : Math.hypot(x - here[0], z - here[1]));
  const nearest = [...shownNames].sort((one, other) => (far(one) === far(other) ? 0 : far(one) - far(other)));
  placeHouses = [];
  namesOn.replaceChildren(...nearest.map(placeName));
}

/** With the map open: laid again as he comes to another floor, and its own drawing put on it as that's done. */
function followPlace(): void {
  if (putHereOn()) nameHere();
}

/** The names of where he is put on, and laid out. */
function nameHere(): void {
  namesToLay = 0;
  putNamesOn();
  namesOn.hidden = false;
  layNames();
}

/** The village's house he's in, where it stands in the village. */
const hisHouse = (): ReturnType<typeof houseInVillage> => (G.arena.room ? houseInVillage(G.arena.room) : null);

/** Whether there's a map to unfold where he is: the village's out of doors and in its houses, or a place's own. */
export const mapHere = (): boolean => !G.arena.room || !!placeSheetHere() || !!hisHouse();

/** The names laid clear of each other for the size they're shown at. */
function layNames(): void {
  laidAtScale = styledScale();
  laidSheet = { w: sheet.clientWidth, h: sheet.clientHeight };
  const place = shown?.place;
  const building = place?.building?.map((part) => part.map(([x, z]) => onSheet(place.view, x, z)));
  layRoomKey(key, layNamesOn(sheet, !!place && place !== VILLAGE_SHEET, building, isZoomed(mapView())), frame);
}

/** Whether the map is open (or opening). */
export const villageMapOpen = (): boolean => wanted;

/** The map opened, or folded away. */
export function setVillageMap(on: boolean): void {
  if (on === wanted) return;
  wanted = on;
  if (on) {
    completeStep('map');
    sfx.click();
    putHereOn();
    standOut();
  }
  root.classList.toggle('open', on);
}

/** The map shown, folded up, at the window's size. */
function standOut(): void {
  // (the room he's in comes first among the names, and he has walked on since it was last open)
  namesOn.hidden = true;
  namesToLay = NAMES_AFTER;
  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');
}

/** a stage of the map's rehearsal under the loading screen (`layOutMapAhead`) */
export type MapAhead = 'folding' | 'flat' | 'done';

/**
 * The map laid out over the loading screen unseen (`.ahead`: nothing of it drawn, nothing taking a click), half folded and
 * then flat with its names, so its first opening lays out nothing the page hasn't before; `done` puts it away. What draws it is
 * made first, and flat, the village stands, and its drawing is begun by its worker.
 */
export function layOutMapAhead(stage: MapAhead): void {
  root.classList.toggle('ahead', stage !== 'done');
  if (stage === 'done') {
    if (wanted) return;
    root.classList.add('hidden');
    root.classList.remove('open', 'flat');
    root.style.removeProperty('--vm-open');
    return;
  }
  const flat = stage === 'flat';
  if (flat) drawVillageAhead();
  else shapesReady();
  root.classList.remove('hidden');
  root.classList.add('open');
  layNames();
  root.style.setProperty('--vm-open', flat ? '1' : '0.5');
  root.classList.toggle('flat', flat);
}

/** Whether he holds the map in his own hands: seen through his eyes, the sheet is a real one in his view
 *  (entities/heldMap.ts), and only its names, his mark and Close are drawn over the screen. */
const inHands = (): boolean => viewMode() === 'first' && viewSettled() && !!G.player.model.hands && mapFitsHands();

/** Whether the sheet is wide enough on this screen for two hands to hold it by its ends (a phone held upright: no,
 *  and there it opens before his eyes in every view). */
export const mapFitsHands = (): boolean => mapHoldable(frame.clientWidth / innerWidth);

/** The map as a real sheet of paper this frame (ui/villageMapLeaves.ts), `seen` opaque: in his hands, or before the
 *  camera until it lies under the flat one and the world `behind` is as dark as that has it (the real one out of sight
 *  then, its pictures let go of till it's folded away); none where motion is reduced out of his hands, a fade of the flat sheet alone. */
function showAsPaper(handsOn: boolean, reduced: boolean, seen: number, behind: number): void {
  const real = handsOn || (!reduced && behind < 1);
  const { sheet: unfolded, lowered, emptied } = handsShares(handsOn, reduced);
  const state: MapLeaves | null = !real ? null : {
    open: unfolded, fade: reduced ? open : null, lowered, emptied, drawn: shown!.picture.key, paper: PAPER,
    // (the world behind as dark as the flat sheet's backdrop will have it, less what that has laid on already)
    dim: handsOn ? 0 : 1 - (1 - BEHIND * open) / (1 - BEHIND * behind),
    // (faded out under the flat sheet, which covers it: the grade eases the world round so large a pale thing, and gone at
    // once it left the world round the map lighter in a frame)
    seen: handsOn || !wanted ? seen : seen * (1 - behind),
    wide: frame.clientWidth / innerWidth, tall: frame.clientHeight / innerHeight, view: mapView(),
  };
  holdMap(handsOn ? state : null);
  beforeCamera = handsOn ? null : state;
  if (!real) putLeavesAway();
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
  stepPlaceSheet(dt, wanted);
  if (!wanted && open === 0) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const handsOn = inHands();
  const time = reduced ? 0.25 : handsOn ? HELD_TIME + LOWER_TIME : FOLD_TIME;
  const sizeBefore = laidZoom;
  if (stepMapZoom(dt, { still: reduced, him: whereHeIs() })) layCloser();
  if (pace.step(dt, laidZoom !== sizeBefore)) slowShapes(true);
  // (folded from where it lies whole: brought closer, it's drawn back first)
  if (wanted || !isZoomed(mapView())) open = Math.min(1, Math.max(0, open + (wanted ? 1 : -1) * dt / time));
  root.classList.toggle('in-hands', handsOn && open > 0);
  if (!wanted && open === 0) {
    holdMap(null);
    beforeCamera = null;
    putLeavesAway();
    dropShapes(SHAPES.map);
    root.classList.add('hidden');
    root.setAttribute('aria-hidden', 'true');
    seenThrough = 0;
    root.style.removeProperty('opacity');
    return;
  }
  if (namesToLay && !--namesToLay) nameHere();
  if (wanted && !namesToLay && styledScale() !== laidAtScale) layNames();
  if (wanted) followPlace();
  seenThrough += ((wanted && walking() ? 1 : 0) - seenThrough) * (1 - Math.exp(-SEE_RATE * dt));
  if (seenThrough < 0.001) root.style.removeProperty('opacity');
  else root.style.opacity = (1 - (1 - SEE_THROUGH) * seenThrough).toFixed(3);
  // (how much of the flat sheet shows: in his hands as it's brought closer than they hold it, a fade where motion is
  // reduced, else as the real one settles)
  const { settled } = leavesAt(open, false);
  over = settled > 0 ? Math.min(1, over + dt / (isZoomed(mapView()) ? OVER_CLOSER : OVER_TIME)) : 0;
  const flat = handsOn ? (FLAT_ONE.overHands ? Math.min(1, (mapView().zoom - 1) / PAST_HANDS) : 0)
    : reduced ? open : Math.min(settled, over * over * (3 - 2 * over));
  lit = reduced ? 1 : open === 1 ? Math.min(1, lit + dt / LIT_TIME) : Math.max(0, lit - dt / UNLIT_TIME);
  const share = lit * lit * (3 - 2 * lit);
  showAsPaper(handsOn, reduced, 1 - (1 - SEE_THROUGH) * seenThrough, share);
  root.style.setProperty('--vm-open', handsShares(handsOn, reduced).sheet.toFixed(3));
  root.style.setProperty('--vm-flat', flat.toFixed(3));
  root.classList.toggle('flat', open === 1);
  namesIn = open < 1 ? 0 : reduced ? 1 : Math.min(1, namesIn + dt / NAMES_TIME);
  root.style.setProperty('--vm-names', namesIn.toFixed(3));
  root.style.setProperty('--vm-lit', share.toFixed(3));
  root.classList.toggle('still', namesIn === 1 && lit === 1 && !mapMoving()
    && flat === flatBefore);
  flatBefore = flat;
  sayHow();
  markHim();
}

/** Another part of the sheet before him, or more of it (villageMapZoom.ts): the sheet stood so over its frame, and what's on it
 *  laid for its size. */
function layCloser(): void {
  const { zoom, x, y } = mapView();
  sheet.style.left = `${(x * 100).toFixed(3)}%`;
  sheet.style.top = `${(y * 100).toFixed(3)}%`;
  layTools();
  if (zoom === laidZoom) return;
  sheet.style.width = sheet.style.height = `${(zoom * 100).toFixed(3)}%`;
  laidZoom = zoom;
  if (!namesToLay) layNames();
}

/** Its tools where its top right corner shows: the sheet's own, or the window's once that's off it. */
function layTools(): void {
  const { zoom, x, y } = mapView(), [wide, tall] = [frame.clientWidth, frame.clientHeight];
  const past = Math.min((x + zoom - 1) * wide, (innerWidth - wide) / 2);
  tools.style.setProperty('--right', `${-Math.round(past)}px`);
  tools.style.setProperty('--up', `${-Math.round(Math.min(-y * tall, (innerHeight - tall) / 2))}px`);
}

/** What's said beside Close: how it's brought closer, and once it is, how it's moved along. */
function sayHow(): void {
  const says = isZoomed(mapView()) ? 'Drag to move' : input.touchMode ? 'Pinch to zoom' : 'Scroll to zoom';
  if (hint.textContent !== says) hint.textContent = says;
}

/** Where he is on the map of where he stands, shares of its sheet: on the house he's in, in the village. */
function whereHeIs(): OnBox {
  const { pos } = G.player, house = hisHouse(), place = sheetHere();
  const [x, y] = onSheet(place.view, ...(house ? [house.x, house.z] as const : place.at(pos.x, pos.z)));
  return { x, y };
}

/** The hero's mark where he stands on the map that's shown. */
function markHim(): void {
  // (gone through a door as it folds away: he stands in another place's metres, and his mark stays where he left)
  if (!shown || namesToLay || sheetHere() !== shown.place) return;
  const him = whereHeIs(), house = hisHouse();
  const [x, y] = [him.x * laidSheet.w, him.y * laidSheet.h];
  you.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` +
    ` rotate(${(180 - (G.player.facing + (house?.facing ?? 0)) * 180 / Math.PI).toFixed(1)}deg)`;
  if (shown.place === VILLAGE_SHEET) return;
  clearOfHim(x, y);
  const map = placeMapHere();
  lightHisRoom(key, map && placeTitle(map));
}

/** Each house's name says who of the party is inside (ui/houseMarks.ts, every frame), the page touched only as it
 *  changes, and the names laid clear of each other again as one grows. */
export function showWhoIsInside(inside: ReadonlyMap<RoomId, readonly string[]>): void {
  let changed = false;
  for (const name of shownNames ? placeHouses : houseNames) {
    const names = name.rooms.flatMap((id) => inside.get(id) ?? []);
    const says = names.length ? `${names.join(', ')} inside` : '';
    if (says === name.says) continue;
    name.says = says;
    name.inside.textContent = says;
    name.inside.hidden = !says;
    name.button.classList.toggle('occupied', !!says);
    changed = true;
  }
  if (changed && wanted && !namesToLay) layNames();
}
