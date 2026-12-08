// tools/lab ui `minimapZoom`, `minimapZoomTouch` and `minimapZoomRun`: the minimap's zoom (src/ui/minimapZoom.ts;
// from the owner: "it will keep its zoom level between locations, and persist in user settings... max zoom out
// should be map size, max zoom in should be some reasonable setting"), played as a player plays it. Its + and -
// buttons pressed where the engine draws them (a click, or a finger's tap on touch) and the wheel over the round;
// each step 1.25 times closer or further, from the whole place to `CLOSEST` metres across, each button held off at
// its end; the wheel over the round never reaching the camera, and elsewhere still reaching it; zoomed in, the
// round's middle on the hero (kept from showing past the place's edge), and a walk painting the map again only as
// it slides past its margin; the choice in its cookie, and at the whole place none. In a run the zoom the village
// left is shown at once.
// The map stays inside its round however close: it's painted larger than the round and slid inside it, and the
// engine clipped a panel's children to its box alone, so its corners showed past the round. A corner of the map's
// box beyond the bezel is read at the whole place and at the closest: past the round it's the world, alike at both.
// A step's glide is read with motion let run (`minimapZoomGlide.ts`).
// Canaries (each planted for its own part of the round): a step doing nothing (`MINIMAP_ZOOM.dead`), the middle
// kept at the place's (`unfollowed`), the map clipped square (`square`), the kept zoom ignored (`forgets`, the
// run's).
import { readCookie } from '../../../src/core/cookies';
import { input } from '../../../src/core/input';
import { changedPixels } from './changedPixels';
import { glideRead } from './minimapZoomGlide';
import { boxOf, type Clip, type Lab, type Pictured } from './lab';
import { readOpaque, type Area } from './pixels';
import { Vec3 } from './sceneApi.ts';
import { groundHeight } from '../../../src/world/ground';
import type { Found } from './uiKit';

/** The game's zoom, where the commit has it (an A/B's other side has no such module). */
interface Zoom {
  CLOSEST: number;
  MINIMAP_ZOOM: { dead: boolean; unfollowed: boolean; forgets: boolean; square?: boolean; still?: boolean };
  MINIMAP_VIEW: { s: number; x: number; z: number; zoom: number; whole: number; paints: number };
  setMinimapAcross(metres: number): void;
}
const ZOOM = Object.values(import.meta.glob<Zoom>('../../../src/ui/minimapZoom.ts', { eager: true }))[0];

/** the canaries: a problem's words must hold its name */
export const ZOOM_DEAD_CANARY = { name: 'zoom stood still', what: 'a step of the zoom doing nothing' };
export const ZOOM_UNFOLLOWED_CANARY = { name: 'not on the hero', what: 'the zoomed map kept at the place\'s middle' };
export const ZOOM_FORGETS_CANARY = { name: 'forgot the kept zoom', what: 'the kept zoom ignored' };
export const ZOOM_SQUARE_CANARY = { name: 'past its round', what: 'the map clipped square' };

/** how much a step zooms, as the game has it */
const STEP = 1.25;
/** how near a zoom must be to what's wanted (a share of it), and the middle to where it's wanted (m) */
const ZOOM_NEAR = 0.01;
const MIDDLE_NEAR = 0.05;
/** frames for a step to reach the minimap and its buttons, and for the hero placed to show on it */
const SETTLE = 4;
/** the most steps from one end of the zoom to the other (a fight's 64 m to 16 is 7) */
const MOST_STEPS = 16;
/** frames of the walk zoomed in, and the most of them that may paint the map again */
const WALK_FRAMES = 90;
const WALK_PAINTS_MOST = 8;
/** the cookie the zoom is kept in */
const COOKIE = 'last-stand-minimap-zoom';
/** the corner's other controls, which the buttons must lie clear of where they show */
const OTHERS = ['#training', '#quest', '#touch-village', '#touch-skills', '#bottombar', '#btn-full', '#btn-pause'];
/** the corner of the map's box read past the bezel: how far in from the minimap's drawn box it starts and how
 *  wide it is, as shares of the box (the map's own box starts some 6% in, the bezel's round leaves 15% clear) */
const CORNER = { from: 0.06, across: 0.06 };
/** the most of the corner the closest may change past what the world changes there by itself: the map clipped
 *  square at the closest alone changes 23 to 29% in the grown village, whose meadow reads near the grass behind it
 *  (58% before), and 8% in the crypt, its flagstones near its floor. The world's own change is read beside it, the
 *  corner read at the whole place again after the closest: read once, a step or two in against the closest after
 *  the buttons' some 70 frames, the grass swaying behind it read 4 to 14% changed on the lent 4080 laptop and failed
 *  the state run after run with the map inside its round */
const CORNER_CHANGED_MOST = 0.05;
/** room round the minimap and its buttons in a picture (css px) */
const PICTURE_PAD = 12;

/** A finding's sayings: a line of where it stands, and a problem with the state's name before it. */
interface Say {
  line(text: string): void;
  problem(text: string): void;
}

/** What says a found thing into `found`, each problem led by `tag`. */
function sayInto(found: Found, tag: string): Say {
  return {
    line: (text) => found.lines.push(`  ${text}`),
    problem: (text) => found.problems.push(`${tag}: ${text}`),
  };
}

/** Whether the commit has the minimap's zoom. */
export const zoomHere = (): boolean => !!ZOOM;

/** The kept zoom set (`metres` across, Infinity for the whole place) and the frames for the minimap to show it. */
export async function keepAcross(lab: Lab, metres: number): Promise<void> {
  ZOOM?.setMinimapAcross(metres);
  await lab.step(SETTLE);
}

/** How many metres across the minimap shows now. */
const acrossNow = (): number => ZOOM.MINIMAP_VIEW.whole / ZOOM.MINIMAP_VIEW.zoom;

/** The page's button for a step in (`dir` 1) or out (-1). */
function buttonOf(dir: 1 | -1): HTMLButtonElement {
  const button = document.getElementById(dir > 0 ? 'mm-zoom-in' : 'mm-zoom-out');
  if (!(button instanceof HTMLButtonElement)) throw new Error('lab: minimapZoom: no zoom button on the page');
  return button;
}

/** Where the engine draws the button for `dir` (css px), if it draws it. */
function drawnBox(dir: 1 | -1): DOMRect | null {
  const box = boxOf(buttonOf(dir));
  return box.width >= 1 && box.height >= 1 ? box : null;
}

/** `selector`'s drawn box, if it shows. */
function shownBox(selector: string): DOMRect | null {
  const element = document.querySelector(selector);
  if (!element || !element.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return null;
  const box = boxOf(element);
  return box.width >= 1 && box.height >= 1 ? box : null;
}

/** Whether two boxes lie over each other by more than a px. */
function overlap(a: DOMRect, b: DOMRect): boolean {
  const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return across > 1 && down > 1;
}

/** The button for `dir` pressed where it's drawn, by a finger on touch, else the mouse, and the frames after. */
async function press(lab: Lab, dir: 1 | -1, touch: boolean): Promise<void> {
  const box = drawnBox(dir);
  if (!box) throw new Error(`lab: minimapZoom: the ${dir > 0 ? '+' : '-'} button isn't drawn`);
  const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  if (touch) {
    await lab.tap(at);
  } else {
    await lab.click(at);
  }
  await lab.step(SETTLE);
}

/** Whether `value` is within `ZOOM_NEAR` of `wanted`. */
const near = (value: number, wanted: number): boolean => Math.abs(value / wanted - 1) <= ZOOM_NEAR;

/** The buttons at the whole place: both drawn, inside the window and clear of the corner's other controls, - held
 *  off and + not. */
function buttonsRead(say: Say): void {
  for (const dir of [1, -1] as const) {
    const name = dir > 0 ? '+' : '-';
    const box = drawnBox(dir);
    if (!box) {
      say.problem(`the ${name} button isn't drawn`);
      continue;
    }
    say.line(`${name}: ${Math.round(box.width)} px at ${Math.round(box.left)}, ${Math.round(box.top)}`);
    if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
      say.problem(`the ${name} button reaches past the window`);
    }
    for (const selector of OTHERS) {
      const other = shownBox(selector);
      if (other && overlap(box, other)) say.problem(`the ${name} button lies over ${selector}`);
    }
  }
  if (!buttonOf(-1).disabled) say.problem('- isn\'t held off at the whole place');
  if (buttonOf(1).disabled) say.problem('+ is held off at the whole place');
}

/** A press of + read: the minimap 1.25 times closer, a step doing nothing with the canary planted. */
async function pressRead(lab: Lab, say: Say, canary: boolean, touch: boolean): Promise<void> {
  const before = ZOOM.MINIMAP_VIEW.zoom;
  ZOOM.MINIMAP_ZOOM.dead = canary;
  await press(lab, 1, touch);
  ZOOM.MINIMAP_ZOOM.dead = false;
  const after = ZOOM.MINIMAP_VIEW.zoom;
  say.line(`+ pressed: ${before.toFixed(3)} to ${after.toFixed(3)} times closer`);
  if (!near(after, before * STEP)) say.problem(`+ pressed, ${ZOOM_DEAD_CANARY.name} (${after.toFixed(3)})`);
}

/** The wheel read: over the round it zooms the minimap and the camera never hears it; elsewhere the camera does. */
async function wheelRead(lab: Lab, say: Say): Promise<void> {
  const map = shownBox('#minimap');
  if (!map) {
    say.problem('no minimap drawn for the wheel');
    return;
  }
  const before = ZOOM.MINIMAP_VIEW.zoom;
  await lab.wheel({ x: map.left + map.width / 2, y: map.top + map.height / 2 }, -100);
  const heard = input.wheel;
  await lab.step(SETTLE);
  const after = ZOOM.MINIMAP_VIEW.zoom;
  say.line(`the wheel over the minimap: ${before.toFixed(3)} to ${after.toFixed(3)} times closer, camera's ${heard}`);
  if (!near(after, before * STEP)) say.problem(`the wheel over the minimap, ${ZOOM_DEAD_CANARY.name}`);
  if (heard !== 0) say.problem('the wheel over the minimap reached the camera');
  // (away from it, the camera's: turned there and back, so the view is as it was)
  const away = { x: innerWidth * 0.4, y: innerHeight * 0.45 };
  await lab.wheel(away, -100);
  const elsewhere = input.wheel;
  await lab.wheel(away, 100);
  // (the camera eases to its zoom: let it come back, or the world behind the map's corner differs)
  await lab.step(SETTLE);
  if (elsewhere === 0) say.problem('the wheel away from the minimap never reached the camera');
  // (Ctrl held, the wheel there is the minimap's: a step in and back out)
  const held = ZOOM.MINIMAP_VIEW.zoom;
  await lab.keyDown('ControlLeft');
  await lab.wheel(away, -100);
  const camera = input.wheel;
  await lab.step(SETTLE);
  const closer = ZOOM.MINIMAP_VIEW.zoom;
  await lab.wheel(away, 100);
  await lab.keyUp('ControlLeft');
  await lab.step(SETTLE);
  say.line(`Ctrl and the wheel away from the minimap: ${held.toFixed(3)} to ${closer.toFixed(3)}, camera's ${camera}`);
  if (!near(closer, held * STEP)) say.problem(`Ctrl and the wheel, ${ZOOM_DEAD_CANARY.name}`);
  if (camera !== 0) say.problem('Ctrl and the wheel reached the camera');
}

/** The corner of the map's box past the bezel, at the top left, if the minimap is drawn. */
function cornerArea(): Area | null {
  const map = shownBox('#minimap');
  if (!map) return null;
  const from = map.width * CORNER.from;
  const across = Math.max(2, Math.round(map.width * CORNER.across));
  return { left: map.left + from, top: map.top + from, width: across, height: across };
}

/** The corner's pixels now, the map clipped square with the canary planted. */
async function cornerNow(lab: Lab, canary: boolean, area: Area): Promise<ImageData> {
  ZOOM.MINIMAP_ZOOM.square = canary;
  await lab.step(SETTLE);
  const pixels = readOpaque(area);
  ZOOM.MINIMAP_ZOOM.square = false;
  return pixels;
}

/** The corner's pixels with the zoom `metres` across, jumped to with no glide (`still`), the map clipped square with
 *  the canary planted. */
async function cornerAt(lab: Lab, canary: boolean, area: Area, metres: number): Promise<ImageData> {
  ZOOM.MINIMAP_ZOOM.still = true;
  try {
    await keepAcross(lab, metres);
    return await cornerNow(lab, canary, area);
  } finally {
    ZOOM.MINIMAP_ZOOM.still = false;
  }
}

/** The corner read at the whole place, at the closest and at the whole place again, a few frames apart: alike, as past
 *  the round it's the world, but for what the world changes there by itself (the two reads at the whole place). Left
 *  at the closest. */
async function cornerRead(lab: Lab, say: Say, canary: boolean): Promise<void> {
  const area = cornerArea();
  if (!area) {
    say.problem('no minimap drawn for its corner');
    return;
  }
  const whole = await cornerAt(lab, false, area, Infinity);
  const closest = await cornerAt(lab, canary, area, ZOOM.CLOSEST);
  const wholeAgain = await cornerAt(lab, false, area, Infinity);
  await keepAcross(lab, ZOOM.CLOSEST);
  // (of the pixels read: the drawing buffer's, at the screen's ratio)
  const pixels = whole.data.length / 4;
  const byMap = changedPixels(whole, closest) / pixels;
  const byWorld = changedPixels(whole, wholeAgain) / pixels;
  const percent = (share: number): string => `${(share * 100).toFixed(0)}%`;
  const changes = `${percent(byMap)} changed at the closest, ${percent(byWorld)} by the world`;
  say.line(`the map's corner past the bezel: ${changes}`);
  if (byMap - byWorld > CORNER_CHANGED_MOST) say.problem(`the map shows ${ZOOM_SQUARE_CANARY.name}`);
}

/** Steps of `dir` until its button is held off; the metres across then. */
async function toEnd(lab: Lab, dir: 1 | -1, touch: boolean): Promise<number> {
  for (let step = 0; step < MOST_STEPS && !buttonOf(dir).disabled; step++) await press(lab, dir, touch);
  return acrossNow();
}

/** Where the round's middle should be with the hero at `hero`: on him, kept from showing past the place's edge
 *  (whose middle is `place`). */
function wantedMiddle(hero: { x: number; z: number }, place: { x: number; z: number }): { x: number; z: number } {
  const { whole, zoom } = ZOOM.MINIMAP_VIEW;
  const reach = (whole / 2) * (1 - 1 / zoom);
  const far = Math.hypot(hero.x - place.x, hero.z - place.z);
  const keep = far > reach ? reach / far : 1;
  return { x: place.x + (hero.x - place.x) * keep, z: place.z + (hero.z - place.z) * keep };
}

/** The round's middle read against the hero's place (`what` says when). */
function middleRead(lab: Lab, say: Say, place: { x: number; z: number }, what: string): void {
  const hero = { x: lab.player.pos.x, z: lab.player.pos.z };
  const wanted = wantedMiddle(hero, place);
  const { x, z } = ZOOM.MINIMAP_VIEW;
  const off = Math.hypot(x - wanted.x, z - wanted.z);
  say.line(`${what}: the middle at ${x.toFixed(1)}, ${z.toFixed(1)}, ${off.toFixed(2)} m off where it should be`);
  if (off > MIDDLE_NEAR) say.problem(`${what}, the middle ${off.toFixed(1)} m off: ${ZOOM_UNFOLLOWED_CANARY.name}`);
}

/** The hero placed at `x`, `z` and the frames for the minimap to follow. */
async function placeHero(lab: Lab, x: number, z: number): Promise<void> {
  lab.player.walkTo = null;
  lab.player.place(new Vec3(x, groundHeight(x, z), z), 0);
  await lab.step(SETTLE);
}

/** The middle read with the hero `aside` m from the place's middle, the canary keeping it at the place's. */
async function followRead(lab: Lab, say: Say, canary: boolean, place: { x: number; z: number }, aside: number) {
  ZOOM.MINIMAP_ZOOM.unfollowed = canary;
  await placeHero(lab, place.x + aside, place.z + aside / 2);
  middleRead(lab, say, place, 'the hero placed');
  ZOOM.MINIMAP_ZOOM.unfollowed = false;
}

/** A walk zoomed in: the map painted again only as it slides past its margin, and the middle still on him. */
async function walkRead(lab: Lab, say: Say, place: { x: number; z: number }): Promise<void> {
  const from = { x: lab.player.pos.x, z: lab.player.pos.z };
  const paints = ZOOM.MINIMAP_VIEW.paints;
  await lab.step(WALK_FRAMES, () => ({ keys: ['w'] }));
  const painted = ZOOM.MINIMAP_VIEW.paints - paints;
  const walked = Math.hypot(lab.player.pos.x - from.x, lab.player.pos.z - from.z);
  say.line(`a walk of ${walked.toFixed(1)} m zoomed in: the map painted ${painted} times in ${WALK_FRAMES} frames`);
  if (walked < 1) say.problem('the hero never walked');
  if (painted > WALK_PAINTS_MOST) say.problem(`a walk painted the map ${painted} times in ${WALK_FRAMES} frames`);
  middleRead(lab, say, place, 'after the walk');
}

/** what the cookie holds for the whole place (`minimapZoom.ts`'s `WHOLE`): kept so, as the default is a close view */
const WHOLE_KEPT = 'whole';

/** The cookie read: `wanted` metres across, or the whole place (null: kept as such, or none). */
function cookieRead(say: Say, wanted: number | null): void {
  const kept = readCookie(COOKIE);
  const metres = kept && kept !== WHOLE_KEPT ? Number(kept) : null;
  say.line(`kept: ${kept || 'none'}`);
  if (wanted === null && metres !== null) say.problem(`the whole place kept as ${kept}`);
  if (wanted !== null && (metres === null || !near(metres, wanted))) {
    say.problem(`the zoom kept as ${kept || 'none'}, not ${wanted}`);
  }
}

/** The zoom played through where the hero is (`tag` the state's name): the buttons at the whole place, a press, the
 *  wheel (not on touch), the closest end, the middle following him and a walk, then back to the whole place. The
 *  hero is placed `aside` m from the place's middle to read the following. */
export async function zoomRound(lab: Lab, canary: boolean, touch: boolean, tag: string, aside: number) {
  const found: Found = { lines: [], problems: [] };
  const say = sayInto(found, tag);
  if (!ZOOM) {
    say.line('no zoom on this commit');
    return found;
  }
  await keepAcross(lab, Infinity);
  const { whole, zoom } = ZOOM.MINIMAP_VIEW;
  say.line(`the whole place: ${whole.toFixed(1)} m across, ${zoom.toFixed(3)} times closer`);
  if (whole <= 0) say.problem('the minimap says it can\'t zoom here');
  if (!near(zoom, 1)) say.problem(`the whole place shown ${zoom.toFixed(3)} times closer`);
  const place = { x: ZOOM.MINIMAP_VIEW.x, z: ZOOM.MINIMAP_VIEW.z };
  buttonsRead(say);
  await pressRead(lab, say, canary, touch);
  const plus = drawnBox(1);
  if (plus) await glideRead(lab, say, canary, { x: plus.left + plus.width / 2, y: plus.top + plus.height / 2 }, touch);
  if (!touch) await wheelRead(lab, say);
  const closest = await toEnd(lab, 1, touch);
  say.line(`the closest: ${closest.toFixed(1)} m across`);
  if (!near(closest, ZOOM.CLOSEST)) say.problem(`the closest end ${closest.toFixed(1)} m across`);
  cookieRead(say, ZOOM.CLOSEST);
  // (read after the wheel, which turns the world's camera there and back, so only the map can change the corner; the
  // square planted at the closest alone: planted at both, two pictures of the map were told apart by how alike the
  // meadow read, 27 to 34%)
  await cornerRead(lab, say, canary);
  await followRead(lab, say, canary, place, aside);
  await walkRead(lab, say, place);
  const widest = await toEnd(lab, -1, touch);
  if (!near(widest, whole)) say.problem(`zoomed out to ${widest.toFixed(1)} m across, not the whole place`);
  if (!buttonOf(-1).disabled) say.problem('- isn\'t held off back at the whole place');
  cookieRead(say, null);
  return found;
}

/** The zoom the village left shown in a run at once, ignored with the canary planted (`forgets`). */
export async function keptRead(lab: Lab, canary: boolean, tag: string, metres: number): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  const say = sayInto(found, tag);
  if (!ZOOM) return found;
  ZOOM.MINIMAP_ZOOM.forgets = canary;
  await keepAcross(lab, metres);
  const shown = acrossNow();
  ZOOM.MINIMAP_ZOOM.forgets = false;
  say.line(`kept ${metres} m across: the run shows ${shown.toFixed(1)} m`);
  if (!near(shown, metres)) say.problem(`the run shows ${shown.toFixed(1)} m across: ${ZOOM_FORGETS_CANARY.name}`);
  return found;
}

/** The minimap and its buttons, with room round them, as a picture's clip. */
export function minimapClip(): Clip | undefined {
  const boxes = ['#minimap'].map(shownBox).concat([drawnBox(1), drawnBox(-1)]).filter((box) => !!box);
  if (!boxes.length) return undefined;
  const left = Math.max(0, Math.min(...boxes.map((box) => box.left)) - PICTURE_PAD);
  const top = Math.max(0, Math.min(...boxes.map((box) => box.top)) - PICTURE_PAD);
  const right = Math.min(innerWidth, Math.max(...boxes.map((box) => box.right)) + PICTURE_PAD);
  const bottom = Math.min(innerHeight, Math.max(...boxes.map((box) => box.bottom)) + PICTURE_PAD);
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** how far across the minimap's middle picture shows (m) */
const MIDDLE_ACROSS = 32;

/** The minimap pictured at the whole place, at `MIDDLE_ACROSS` and at the closest, the hero `aside` m from the place's
 *  middle. */
export async function zoomPictures(lab: Lab, tag: string, aside: number): Promise<Pictured[]> {
  if (!ZOOM) return [];
  await keepAcross(lab, Infinity);
  const place = { x: ZOOM.MINIMAP_VIEW.x, z: ZOOM.MINIMAP_VIEW.z };
  await placeHero(lab, place.x + aside, place.z + aside / 2);
  const whole = await lab.screen(`${tag} whole`, ['the whole place'], minimapClip());
  // (between: where the village's houses, trees and paving are seen close up together)
  await keepAcross(lab, MIDDLE_ACROSS);
  const middle = await lab.screen(`${tag} middle`, [`${MIDDLE_ACROSS} m across`], minimapClip());
  await keepAcross(lab, ZOOM.CLOSEST);
  const closest = await lab.screen(`${tag} closest`, [`${ZOOM.CLOSEST} m across`], minimapClip());
  await keepAcross(lab, Infinity);
  return [whole, middle, closest];
}
