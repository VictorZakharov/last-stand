// The village's map drawn by the engine (ui/kit's sheet; #973), rule for rule from `_villageMap.scss`: the parchment
// over the village, as large as the window leaves room for, drawn by the GPU from the map's shapes (engine/shapePictures.ts:
// sharp at any size, in no memory but the shapes'), the names over it once it lies flat (where the page lays them out,
// `layNames`, each with its pointer to its place), the hero's arrow and Close. The page's map is `villageMap.ts`'s, written and listened to there as before;
// the kit reads where it moves each part. Sizes are px of the lobby's scale. Not drawn: the arrow's glow.
import { CONTROLS, TOUCH } from './controlsSheet';
import type { PanelStyle } from '../engine/ui';
import { overGhosts } from './kit/forward';
import { Panel, layer } from './kit/panel';
import { SheetTree, type Painted, type Sheet } from './kit/sheet';
import { runsOnTheClock } from './kit/sheetDirty';
import { uiScales } from './scale';
import type { Mark } from './kit/sheetRules';
import { G } from '../state';
import { SHAPES } from '../engine/shapePictures';
import { bindMapZoom, mapView } from './villageMapGestures';
import { isBare } from './placeSheets';
import { SHEET_UNITS } from './sheetTold';
import { BEHIND } from './villageMapPaper';
import { handsOnMap } from '../entities/heldThumbs';

/** the map's layer among the page's (`z-index: 32`: over the lobby's panels, under the modals) */
const MAP_LAYER = 32;
const INK = '#3a2a1a';
const PAPER = 'rgba(240,226,196,.9)';
const EDGE = 'rgba(58,42,26,.7)';
/** a room's name lies on its floor: paler, with less of an edge than one that points */
const ROOM_PAPER = 'rgba(240,226,196,.82)';
const ROOM_EDGE = 'rgba(58,42,26,.35)';
/** what says which floor of the building is shown */
const FLOOR_PAPER = 'rgba(74,38,22,.92)';
const FLOOR = { fill: FLOOR_PAPER, border: 'rgba(40,20,10,.9)', radius: 3 };
const FLOOR_INK = '#f6e9cc';
/** how it's brought closer, said beside Close */
const HINT_PAPER = 'rgba(240,226,196,.96)', HINT_INK = '#5a4630';
/** a name's pointer's size (px: `border: ui(4px)`), and how far a name stands off its place (`ui(8px)`) */
const POINTER = 4;
/** the arrow's side (px: `ui(22px)`) */
const ARROW = 22;

/** css px as px of the lobby's scale */
const lobbyPx = (css: number): number => css / uiScales.ui;

/** A number of an element's inline style (`--vm-open`, `opacity`), or `fallback`. */
function styleNumber(element: Element | null, name: string, fallback: number): number {
  const value = parseFloat((element as HTMLElement | null)?.style.getPropertyValue(name) ?? '');
  return Number.isFinite(value) ? value : fallback;
}

/** How open the map is (0 folded, 1 flat): `--vm-open` on its root. */
const openOf = (): number => styleNumber(document.getElementById('vmap'), '--vm-open', 0);

/** How much of the flat sheet shows (0 none, the real one unfolding before the camera or in his hands; 1 all):
 *  `--vm-flat` on its root. */
const flatOf = (): number => styleNumber(document.getElementById('vmap'), '--vm-flat', 1);

/** How much of the names and his mark shows: `--vm-names` on its root, none till it lies flat. */
const namesOf = (): number => styleNumber(document.getElementById('vmap'), '--vm-names', 0);

/** how light the real sheet lies as it comes flat, against the flat one: it's in the world, and the grade eases so large a pale
 *  thing down as the eye does, the bare parchment, paler still, by more (`lab ui --states mapOpening,castleMapOpening`) */
const REAL_LIGHT = 0.95, BARE_LIGHT = 0.92;

/** How far the flat sheet and its backdrop are from the real sheet's light to their own: `--vm-lit` on the map's root. With the
 *  backdrop faded in with the sheet, over the real one still seen through it, map and world went dark for three frames and
 *  the map light again: "when map finishes opening, it flickers once". */
const litOf = (): number => styleNumber(document.getElementById('vmap'), '--vm-lit', 1);

/** The flat sheet's light, as the colour its picture is multiplied by. */
function lightOf(paper: HTMLElement): string {
  const real = isBare(paper.dataset.sheet) ? BARE_LIGHT : REAL_LIGHT;
  const light = Math.round(255 * (real + (1 - real) * litOf()));
  return `rgb(${light},${light},${light})`;
}

/** whether the map's parts are followed each frame it's on its way (`whileOnItsWay`; false is the lab's canary) */
export const MAP_FOLLOWED = { onItsWay: true };

/** Whether the map is on its way, unfolding or folding away: shown and not yet lying still, its names all there
 *  (ui/villageMap.ts sets both classes). */
function onItsWay(): boolean {
  const root = document.getElementById('vmap');
  return !!root && !root.classList.contains('hidden') && !root.classList.contains('still');
}

/** A share the game writes on the map's root each frame (`read`: `openOf`, `flatOf`), for a rule of a part under
 *  the root: followed again each frame while the map is on its way. A write to the root's own style wakes the root
 *  alone (`SheetTree.changed`), so a part reading it was followed only as a class of the root's changed: folded
 *  away, the flat sheet stayed drawn at the 0.98 of the fold's first frame, the real one folding under it, and went
 *  at once as the map was put away (from play: "there is another map that unfolds under it"). */
function whileOnItsWay<T>(read: () => T): T {
  if (MAP_FOLLOWED.onItsWay && onItsWay()) runsOnTheClock();
  return read();
}

/** Whether he holds it in his own hands (ui/villageMap.ts sets the class). */
const inHisHands = (): boolean => !!document.getElementById('vmap')?.classList.contains('in-hands');

/** The size of the sheet lying whole, css px: `min(97vw, 95vh * 78 / 63)` wide, `78 / 63` its shape. */
export function sheetSize(): { w: number; h: number } {
  const w = Math.min(innerWidth * 0.97, (innerHeight * 0.95 * 78) / 63);
  return { w, h: (w * 63) / 78 };
}

/** `css` px on the nearest whole pixel of the screen: dragged so, the sheet is the same pixels further on, and the engine draws
 *  only what comes in at its edge (`shapesKept`). */
function onPixel(css: number): number {
  const ratio = G.renderer.domElement.width / innerWidth;
  return Math.round(css * ratio) / ratio;
}

/** The sheet's box in its frame, px of the lobby's scale: larger than it as it's brought closer. */
function sheetBox(): PanelStyle {
  const { zoom, x, y } = mapView(), { w, h } = sheetSize();
  return { position: 'absolute', inset: [lobbyPx(onPixel(y * h)), 'auto', 'auto', lobbyPx(onPixel(x * w))],
    width: lobbyPx(w * zoom), height: lobbyPx(h * zoom) };
}

/** An element's box where the page lays it out, on what's round it that `round` names (css px). */
function boxWithin(element: Element, round: string): { left: number; top: number; w: number; h: number } {
  const holder = element.closest(round)!.getBoundingClientRect(), box = element.getBoundingClientRect();
  return { left: box.left - holder.left, top: box.top - holder.top, w: box.width, h: box.height };
}

/** A name's box where the page lays it out (its translate, `--aside` and widening `layNames` gave it), on its sheet. */
const nameBox = (element: Element): ReturnType<typeof boxWithin> => boxWithin(element, '.vm-sheet');

/** how much wider than the page has it the rooms' key is in a row (px of the lobby's scale) */
const KEY_SPARE = 4;
/** The rooms' key where the page lays it out, beside the sheet or under it (ui/roomKey.ts). In a row it's a little wider: the kit's
 *  letters are a part of a px wider than the page's, and a row that filled its box dropped its last room out under it. */
function keyBox(element: Element): PanelStyle {
  const { left, top, w, h } = boxWithin(element, '.vm-frame'), under = element.classList.contains('under');
  const spare = under ? KEY_SPARE : 0;
  return { position: 'absolute', inset: [lobbyPx(top), 'auto', 'auto', lobbyPx(left) - spare / 2],
    width: lobbyPx(w) + spare, height: lobbyPx(h),
    direction: under ? 'row' : 'column', wrap: under, justify: under ? 'center' : 'start', gap: [2, 2], padding: 5, border: 1 };
}
/** A touch control's size (`touch(…)`), px of the lobby's scale. */
const fingers = (css: number): number => (css * uiScales.touch) / uiScales.ui;
/** A finger's height for a line of the key. */
const fingerLine = (): number => fingers(32);

/** A name's pointer to its place (`::after`): under it, above it (`.below`) or before it (`.beside`), its tail moved
 *  as the page's `--tail`. */
function pointerOf(element: Element): Mark[] {
  const { w, h } = nameBox(element);
  const tail = styleNumber(element, '--tail', 0);
  const [across, down] = [lobbyPx(w), lobbyPx(h)];
  const text = { size: POINTER * 2.4, line: 1, color: element.classList.contains('floor') ? FLOOR_PAPER : EDGE };
  if (element.classList.contains('room')) return [];
  if (element.classList.contains('beside')) {
    return [{ inset: [down / 2 - POINTER * 1.2, 'auto', 'auto', -POINTER * 2.2], says: '◀', text }];
  }
  const left = across / 2 + lobbyPx(tail) - POINTER * 1.2;
  if (element.classList.contains('below')) return [{ inset: [-POINTER * 2.2, 'auto', 'auto', left], says: '▲', text }];
  return [{ inset: [down, 'auto', 'auto', left], says: '▼', text }];
}

/** The hero's arrow the way he faces (`clip-path: polygon(50% 0, 92% 100%, 50% 74%, 8% 100%)`), turned `turn`°. */
function arrowPicture(turn: number): Painted {
  return {
    key: `vmap you ${turn}`,
    paint: (c) => {
      c.translate(ARROW / 2, ARROW / 2);
      c.rotate((turn * Math.PI) / 180);
      c.translate(-ARROW / 2, -ARROW / 2);
      c.beginPath();
      c.moveTo(ARROW * 0.5, 0);
      c.lineTo(ARROW * 0.92, ARROW);
      c.lineTo(ARROW * 0.5, ARROW * 0.74);
      c.lineTo(ARROW * 0.08, ARROW);
      c.closePath();
      c.lineWidth = 2;
      c.strokeStyle = '#fff';
      c.stroke();
      c.fillStyle = '#b0201a';
      c.fill();
    },
  };
}

/** Where the page's arrow stands and turns (`translate(Xpx, Ypx) rotate(Rdeg)`). */
function youOf(element: Element): { x: number; y: number; turn: number } {
  const transform = (element as HTMLElement).style.transform;
  const at = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(transform);
  const turn = parseFloat(/rotate\(([-\d.]+)deg\)/.exec(transform)?.[1] ?? '0');
  // (turned in steps of 3°: a picture a step, painted again only as he turns past one)
  return { x: parseFloat(at?.[1] ?? '0'), y: parseFloat(at?.[2] ?? '0'), turn: Math.round(turn / 3) * 3 };
}

/** The touch Close's side. */
const closeSide = (): number => fingers(44);

const MAP: Sheet = [
  ...CONTROLS,
  // the backdrop, darkening as it opens, and the sheet in its middle
  { at: '#vmap', flex: true, hits: true, box: { position: 'absolute', inset: 0, alignItems: 'center',
    justify: 'center' },
  // (none of it in his hands: they're lit as the world is, and stay so as he brings it closer)
  look: (element) => ({ fill: `rgba(10,8,6,${(inHisHands() ? 0 : BEHIND * flatOf() * litOf()).toFixed(3)})`,
    opacity: styleNumber(element, 'opacity', 1) }) },
  // (rehearsed over the loading screen for Chrome's programs on the page: nothing of the kit's to rehearse)
  { at: '#vmap.ahead', box: { display: 'none' } },
  { at: '.vm-frame', flex: true, box: () => ({ width: lobbyPx(sheetSize().w), height: lobbyPx(sheetSize().h), shrink: 0 }) },
  { at: '.vm-sheet', flex: true, hits: true, box: sheetBox,
  look: (element) => ({ opacity: styleNumber(element, 'opacity', 1) }) },
  { at: '.vm-paper, .vm-names', flex: true, box: { position: 'absolute', inset: 0 } },
  // (the flat sheet fades in over the real one as that settles flat on the screen)
  { at: '.vm-paper', look: (element) => whileOnItsWay(() => ({ opacity: flatOf(),
    picture: { uv: [0, 0, SHEET_UNITS.w, SHEET_UNITS.h], tint: lightOf(element as HTMLElement), shapes: SHAPES.map,
      // (his thumbs before it, in his hands)
      cut: handsOnMap() } })) },
  // the names, faded in once it lies flat, painted before
  { at: '.vm-names, .vm-you', look: () => ({ opacity: whileOnItsWay(namesOf), keepsTexts: true }) },
  { at: '.vm-zoom', box: { display: 'none' } },
  { at: '.vm-settlement', box: { display: 'none' } },
  { at: '#vmap.flat .vm-settlement:not([hidden])', flex: true, hits: true, box: element => {
    const b = nameBox(element);
    return { display: 'flex', position: 'absolute', inset: [lobbyPx(b.top), 'auto', 'auto', lobbyPx(b.left)],
      width: lobbyPx(b.w), height: lobbyPx(b.h) };
  }, look: { fill: 'transparent', border: 'transparent' }, hover: { look: { fill: 'transparent' } } },
  { at: '#vmap.flat .vm-zoom:not([hidden])', flex: true, hits: true, box: element => {
    const b = nameBox(element);
    return { display: 'flex', position: 'absolute', inset: [lobbyPx(b.top), 'auto', 'auto', lobbyPx(b.left)],
      width: lobbyPx(b.w), height: lobbyPx(b.h), border: 1, alignItems: 'center', justify: 'center' };
  }, look: { fill: '#3d2618', border: '#e6bd78', radius: 4, shadow: { blur: 5, y: 2, color: 'rgba(20,10,4,.65)' } },
  text: { face: 'display', weight: 700, size: 16, color: '#ffe5a6', align: 'center', whole: true },
  hover: { look: { fill: '#633b1d' } } },
  {
    at: '.vm-name',
    flex: true,
    hits: true,
    box: (element) => {
      const box = whileOnItsWay(() => nameBox(element));
      return { position: 'absolute', inset: [lobbyPx(box.top), 'auto', 'auto', lobbyPx(box.left)],
        width: lobbyPx(box.w), height: lobbyPx(box.h), direction: 'row', alignItems: 'center', justify: 'center',
        padding: [2, 6], border: 1 };
    },
    look: { fill: PAPER, border: EDGE, radius: 3, shadow: { blur: 4, y: 1, color: 'rgba(40,24,8,.35)' } },
    text: { face: 'display', weight: 700, size: 10, spacing: 0.4, color: INK, align: 'center', whole: true },
    hover: { look: { fill: '#fff3d6' }, text: { color: '#1a0f04' } },
    marks: pointerOf,
  },
  { at: '.vm-name[data-biome="crypt"]', text: { color: '#5a1f86' } },
  { at: '.vm-name[data-biome="forest"]', text: { color: '#1f6a32' } },
  { at: '.vm-name[data-use="enter"]', box: { gap: 4 }, text: { color: '#7a3412' } },
  { at: '.vm-name.room', flex: true, box: { padding: [1, 3], gap: [2.1, 0] },
    look: { fill: ROOM_PAPER, border: ROOM_EDGE, radius: 3 }, text: { size: 8.5, spacing: 0.255 } },
  // (on two lines, and which floor is shown: no button)
  { at: '.vm-name.tight', box: { padding: [1, 1.5] }, text: { size: 7.8, spacing: 0 } },
  { at: '.vm-name.larger', box: { padding: [1, 2] }, text: { size: 10, spacing: 0 } },
  { at: '.vm-name.two', box: { direction: 'column' }, text: { line: 1.1 } },
  // (its number, where its name found no room)
  { at: '.vm-name.keyed', box: { padding: [1, 3] }, look: { ...FLOOR, radius: 7 }, text: { color: FLOOR_INK },
    hover: { look: { ...FLOOR, radius: 7, fill: '#8a4a2a' }, text: { color: FLOOR_INK } } },
  { at: '.vm-name.room > [hidden]', box: { display: 'none' } },
  { at: '.vm-name.floor', look: FLOOR, text: { color: FLOOR_INK }, hover: { look: FLOOR, text: { color: FLOOR_INK } } },
  // (the level shown between the two buttons that show the ones next to it)
  { at: '.vm-name.levels', box: { gap: 2, padding: 2 } },
  { at: '.vm-level-name', box: { minWidth: 78 } },
  { at: '.vm-level-name.coming', look: { opacity: 0.55 } },
  { at: '.vm-level', flex: true, hits: true, box: { width: 26, height: 20, shrink: 0, alignItems: 'center', justify: 'center' },
    look: { fill: 'rgba(246,233,204,.16)', radius: 2 }, hover: { look: { fill: 'rgba(246,233,204,.34)', radius: 2 } } },
  { at: '.vm-level:disabled', look: { opacity: 0.3 }, hover: { look: { fill: 'rgba(246,233,204,.16)', radius: 2 } } },
  { at: '.vm-level-arrow', box: { width: 10, height: 10, shrink: 0 }, picture: [10, 10] },
  { at: '.vm-level', when: TOUCH, box: () => ({ width: fingers(40), height: fingers(34) }) },
  { at: '.vm-level-arrow', when: TOUCH, box: () => ({ width: fingers(16), height: fingers(16) }), picture: () => [fingers(16), fingers(16)] },
  { at: '.vm-name[hidden]', box: { display: 'none' } },
  { at: '.vm-name.occupied', box: { wrap: true, gap: [4, 2] } },
  { at: '.vm-house', box: { width: 11, height: 11, shrink: 0 }, picture: [11, 11] },
  { at: '.vm-inside', box: { basis: '100%', padding: [1, 5] }, look: { fill: 'rgba(20,42,70,.88)', radius: 2 },
    text: { face: 'display', weight: 700, size: 9, spacing: 0.27, color: '#cfe6ff', align: 'center', whole: true } },
  { at: '.vm-inside[hidden]', box: { display: 'none' } },
  // the hero's arrow, faint over a level he isn't on
  { at: '.vm-you[hidden]', box: { display: 'none' } },
  { at: '.vm-you.elsewhere', look: () => ({ opacity: 0.4 * whileOnItsWay(namesOf), keepsTexts: true }) },
  { at: '.vm-you', box: (element) => {
    const you = youOf(element);
    return { position: 'absolute', inset: [lobbyPx(you.y) - ARROW / 2, 'auto', 'auto', lobbyPx(you.x) - ARROW / 2],
      width: ARROW, height: ARROW };
  }, paint: (element) => arrowPicture(youOf(element).turn) },
  // the key to the rooms told by a number
  { at: '.vm-key', flex: true, box: (element) => whileOnItsWay(() => keyBox(element)),
    look: () => ({ fill: PAPER, border: EDGE, radius: 4, opacity: whileOnItsWay(namesOf), keepsTexts: true }) },
  { at: '.vm-key[hidden]', box: { display: 'none' } },
  { at: '.vm-key-room', flex: true, hits: true, box: { direction: 'row', alignItems: 'center', justify: 'start', gap: [6, 0], padding: [3, 8, 3, 4] },
    look: { radius: 3 }, text: { face: 'display', weight: 700, size: 12, color: INK, whole: true },
    hover: { look: { fill: '#fff3d6' }, text: { color: '#1a0f04' } } },
  { at: '.vm-key-room.here', look: { fill: 'rgba(176,32,26,.2)' } },
  { at: '.vm-key-room', when: TOUCH, box: () => ({ minHeight: fingerLine() }) },
  { at: '.vm-key-number', flex: true, box: { minWidth: 18, padding: [1, 3], alignItems: 'center', justify: 'center' },
    look: { fill: FLOOR_PAPER, radius: 8 }, text: { color: FLOOR_INK } },
  // how it's brought closer, and Close: its words with a mouse, a red square with an X on touch
  { at: '.vm-tools', flex: true, box: (element) => whileOnItsWay(() => {
    const [up, right] = ['--up', '--right'].map((side) => lobbyPx(styleNumber(element, side, 0)));
    return { position: 'absolute', inset: [12 + up, 14 + right, 'auto', 'auto'], direction: 'row', alignItems: 'center', gap: [8, 0] };
  }) },
  { at: '.vm-hint', flex: true, box: { padding: [2, 7] },
    look: () => ({ fill: HINT_PAPER, radius: 3, opacity: whileOnItsWay(openOf) }),
    text: { face: 'display', weight: 700, size: 10, color: HINT_INK, whole: true } },
  { at: '.vm-close', flex: true, hits: true, box: { padding: [4, 10], border: 1 },
  look: () => ({ fill: PAPER, border: EDGE, opacity: whileOnItsWay(openOf) }),
  text: { face: 'display', weight: 700, size: 13, color: INK, whole: true } },
  { at: '.vm-close-x', box: { display: 'none' } },
  { at: '.vm-close', when: TOUCH, box: () => ({ width: closeSide(), height: closeSide(), padding: 0, border: 2,
    alignItems: 'center', justify: 'center' }),
  look: () => ({ fill: '#a3241c', border: '#4a120d', radius: 6, opacity: whileOnItsWay(openOf),
    shadow: { blur: 6, y: 2, color: 'rgba(0,0,0,.45)' } }) },
  { at: '.vm-close-key', when: TOUCH, box: { display: 'none' } },
  { at: '.vm-close-x', when: TOUCH, box: () => ({ display: 'flex', width: closeSide() * 0.56,
    height: closeSide() * 0.56 }), picture: () => [closeSide() * 0.56, closeSide() * 0.56] },
];

let tree: SheetTree | null = null;

/** The village's map drawn by the engine from now on, the page's out of sight. */
export function drawVillageMap(): void {
  const page = document.getElementById('vmap');
  if (!page || tree) return;
  page.classList.toggle('kit-mirror', true);
  const room = new Panel(layer(MAP_LAYER), { position: 'absolute', inset: 0 }, {}, 'ui');
  tree = new SheetTree(page, MAP, 'ui', room);
  bindMapZoom(page);
  overGhosts(page);
}
