// tools/lab ui `villageMapViews`: the village's map opened and put away again and again in every view, as a player
// pressing M does. From a player's report (2026-12-10), then the owner's: "need to be pressing M lots in top down
// mode... eventually it will draw a map underneath a map", "it will show a map above until the map below it folds,
// then it hides the map above in an instant". Out of his hands the map is two things: the real sheet before the
// camera, which unfolds and folds away (src/ui/villageMapLeaves.ts), and the flat one the kit draws in its place
// once it has settled (src/ui/villageMapSheet.ts), shown by the share the game writes each frame (`--vm-flat`). The
// kit followed that share only as a class of the map's changed, so folded away the flat sheet stayed drawn whole
// over the real one folding under it. Read every frame of 120 presses of M at seeded gaps, V pressed among them:
// the flat sheet's opacity as the kit draws it against the share asked, and Close's against how far it's open.
// And over the shoulder the frame along the real sheet's rim, in the clear margin round its paper, is drawn the same
// with its panels as without them (`uiVillageMapRims.ts`): the margin wrote its depth, and the far wood seen through
// it stood sharp and dark round the paper, a frame of it, where the rest was blurred and veiled by the air (4 to
// 11% of the rim's points; now 0.1% at most). Pictured: put away from
// above at three moments, and unfolding over the shoulder with its rim close up. And V pressed while it's open leaves
// the view as it is (from play: "view toggle should be disabled when map is open"), and changes it once it's put away.
// Its canaries: the flat sheet followed as it was, the paper's margin left uncut, and V pressed as it's put away.
import { viewMode } from '../../../src/core/renderer';
import { holdHour } from '../../../src/game/clock';
import { drawnOpacity } from '../../../src/ui/kit/press';
import { setVillageMap } from '../../../src/ui/villageMap';
import { PAPER_CUT, paperCutAt } from '../../../src/ui/villageMapLeaves';
import { MAP_FOLLOWED } from '../../../src/ui/villageMapSheet';
import { mulberry } from '../../../src/util';
import { rimPairs, villageMapRims } from './uiVillageMapRims';
import { standAt } from './decorStand';
import type { Found } from './uiKit';
import type { Clip, Lab, Pictured } from './lab';

/** a canary's problem, and what it plants: the flat sheet by a class */
export const MAP_UNDER_CANARY = { name: 'drawn off its share', what: 'the flat sheet followed by a class alone' };
/** another's: the paper's margin */
export const MAP_MARGIN_CANARY = { name: 'a line along the rim', what: 'the paper\'s clear margin left uncut' };
/** and the last's: V, once it no longer lies open */
export const MAP_VIEW_CANARY = { name: 'V changed the view under it', what: 'V pressed as the map is put away' };

type View = ReturnType<typeof viewMode>;

/** the state's name, in its problems */
const STATE = 'villageMapViews';
/** V's presses to come round to any view, the frames a view's glide takes, and the map's to unfold or fold */
const VIEW_PRESSES = 3;
const GLIDE = 90;
const FOLD_FRAMES = 100;
/** M's presses, the seed of the gaps between them, and how often V is pressed among them (one press in) */
const PRESSES = 120;
const SEED = 20261210;
const VIEW_EVERY = 24;
/** a gap between two presses (frames): half of them short, a press again mid-fold, half about an unfolding long,
 *  so the map is met lying flat, settling and folding */
const SHORT_GAP = { least: 1, span: 14 };
const LONG_GAP = { least: 45, span: 30 };
/** how far the flat sheet's or Close's opacity as drawn may be off what the game asked (the fault: 0.98 against 0) */
const OFF_MOST = 0.1;
/** the frames each picture is taken at: into putting it away from above, and into unfolding over the shoulder */
const AWAY_AT = [10, 30, 50];
const UNFOLD_AT = [24, 50];
/** the hour it's pictured at: noon, the sun high and the far wood lit */
const HOUR = 12;
/** where he stands for the rim (x, z, facing), the far wood beyond the sheet: at the campfire, one of the places a
 *  game opens at, a signpost stood before the camera and the rim read its boards (the canary 5 to 12%, plain 7%) */
const RIM_STAND = [-0.6, 7.2, 0] as const;
/** a close-up's size (css px) and how many times its pixels it's pictured */
const CLOSE = { width: 360, height: 130, magnify: 3 };

/** A frame of the presses: how far open and flat the game asked, the flat sheet's and Close's opacity as drawn, and
 *  the presses that led to it. */
interface PressedFrame {
  frame: number;
  view: View;
  open: number;
  flat: number;
  drawn: number;
  close: number;
  led: string;
}

/** The view taken as the player takes it (V), glided into: whether it was reached. */
async function viewTaken(lab: Lab, view: View): Promise<boolean> {
  for (let press = 0; press < VIEW_PRESSES && viewMode() !== view; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(2);
  }
  await lab.step(GLIDE);
  return viewMode() === view;
}

/** The map's root on the page. */
const mapRoot = (): HTMLElement => document.querySelector<HTMLElement>('#vmap')!;

/** A number of the map's root's inline style (`--vm-open`, `--vm-flat`), 0 where it has none. */
function rootNumber(name: string): number {
  const value = parseFloat(mapRoot().style.getPropertyValue(name));
  return Number.isFinite(value) ? value : 0;
}

/** The frame as it stands: what the game asked of the map and what the kit draws. */
function frameNow(frame: number, led: string): PressedFrame {
  const root = mapRoot();
  // (put away, the game writes its shares no more and nothing of the map is drawn: asked 0)
  const shown = !root.classList.contains('hidden');
  const inHands = root.classList.contains('in-hands');
  return {
    frame, led, view: viewMode(),
    open: shown ? rootNumber('--vm-open') : 0,
    flat: shown && !inHands ? rootNumber('--vm-flat') : 0,
    drawn: drawnOpacity(root.querySelector('.vm-paper')!),
    close: drawnOpacity(root.querySelector('.vm-close')!),
  };
}

/** M pressed `PRESSES` times at seeded gaps, V among them, every frame read. */
async function pressedOften(lab: Lab): Promise<PressedFrame[]> {
  await viewTaken(lab, 'top');
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  const random = mulberry(SEED);
  const frames: PressedFrame[] = [];
  const gaps: number[] = [];
  for (let press = 0; press < PRESSES; press++) {
    const within = random() < 0.5 ? SHORT_GAP : LONG_GAP;
    const gap = within.least + Math.floor(random() * within.span);
    gaps.push(gap);
    const keys = press % VIEW_EVERY === VIEW_EVERY - 1 ? ['m', 'v'] : ['m'];
    await lab.step(1, () => ({ keys }));
    for (let waited = 0; waited < gap; waited++) {
      await lab.step(1);
      frames.push(frameNow(frames.length, `gaps ${gaps.slice(-4).join(', ')}, ${waited + 1} frames on`));
    }
  }
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  return frames;
}

/** A frame said in a line. */
function frameLine(each: PressedFrame): string {
  const asked = `open ${each.open.toFixed(2)}, flat ${each.flat.toFixed(2)}`;
  const drawn = `the flat sheet drawn ${each.drawn.toFixed(2)}, Close ${each.close.toFixed(2)}`;
  return `frame ${each.frame} (${each.view}; ${each.led}): asked ${asked}; ${drawn}`;
}

/** What the presses' frames say, and what of them is wrong. */
function pressedFound(frames: PressedFrame[]): Found {
  const views = [...new Set(frames.map((each) => each.view))];
  const flat = frames.filter((each) => each.flat >= 1).length;
  const folding = frames.filter((each) => each.open > 0 && each.open < 1).length;
  const sheetOff = frames.filter((each) => Math.abs(each.drawn - each.flat) > OFF_MOST);
  // (in his hands Close stands over a sheet that comes up after his arms have gone down: read out of them)
  const closeOff = frames.filter((each) => each.view !== 'first' && Math.abs(each.close - each.open) > OFF_MOST);
  const lines = [
    `  M pressed ${PRESSES} times (${views.join(', ')}): ${frames.length} frames, ${flat} lying flat, ${folding} `
      + `on its way; the flat sheet drawn off the share asked in ${sheetOff.length}, Close off its opening in `
      + `${closeOff.length}`,
  ];
  const problems: string[] = [];
  if (!flat || !folding) problems.push(`${STATE}: the map never lay flat or never folded: nothing read`);
  for (const [off, what] of [[sheetOff, 'the flat sheet'], [closeOff, 'Close']] as const) {
    if (!off.length) continue;
    problems.push(`${STATE}: ${what} ${MAP_UNDER_CANARY.name} in ${off.length} of ${frames.length} frames, the `
      + `first ${frameLine(off[0])}`);
  }
  return { lines, problems };
}

/** The real sheet's rim read over the shoulder as it unfolds, its problems this state's. */
async function rimFound(lab: Lab): Promise<Found> {
  if (!await viewTaken(lab, 'third')) throw new Error(`lab: ${STATE}: the view over the shoulder wasn't reached`);
  await standAt(lab, ...RIM_STAND);
  await lab.step(GLIDE);
  const rims = await villageMapRims(false, lab, STATE);
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  return { lines: rims.lines.map((line) => `  over the shoulder:${line}`), problems: rims.problems };
}

/** V pressed with the map open, on its way and lying flat, and once it's put away. `plant`, the canary's: pressed as
 *  it's put away in place of while it's open. */
async function viewKept(lab: Lab, plant: boolean): Promise<Found> {
  await viewTaken(lab, 'top');
  const lines: string[] = [];
  const problems: string[] = [];
  setVillageMap(true);
  for (const [frames, when] of [[AWAY_AT[0], 'unfolding'], [FOLD_FRAMES, 'lying flat']] as const) {
    await lab.step(frames);
    if (plant) setVillageMap(false);
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(GLIDE);
    lines.push(`  V pressed with the map ${when}: the view ${viewMode()}`);
    if (viewMode() !== 'top') problems.push(`${STATE}: ${MAP_VIEW_CANARY.name}, ${when} (${viewMode()})`);
  }
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  await lab.step(1, () => ({ keys: ['v'] }));
  await lab.step(GLIDE);
  lines.push(`  V pressed once it's put away: the view ${viewMode()}`);
  if (!plant && viewMode() === 'top') problems.push(`${STATE}: V does nothing once the map is put away`);
  return { lines, problems };
}

/** The presses read and the rim; with the canary, each again with its fault planted, which must be found. */
export async function villageMapViewsCheck(canary: boolean, lab: Lab): Promise<Found> {
  const found = [await viewKept(lab, false), pressedFound(await pressedOften(lab)), await rimFound(lab)];
  if (canary) {
    found.push(await viewKept(lab, true));
    MAP_FOLLOWED.onItsWay = false;
    found.push(pressedFound(await pressedOften(lab)));
    MAP_FOLLOWED.onItsWay = true;
    const cut = PAPER_CUT.alpha;
    paperCutAt(0);
    found.push(await rimFound(lab));
    paperCutAt(cut);
  }
  return { lines: found.flatMap((each) => each.lines), problems: found.flatMap((each) => each.problems) };
}

/** The map put away from above, pictured at its moments. */
async function awayPictured(lab: Lab): Promise<Pictured[]> {
  await viewTaken(lab, 'top');
  setVillageMap(true);
  await lab.step(FOLD_FRAMES);
  setVillageMap(false);
  const pictured: Pictured[] = [];
  let frame = 0;
  for (const at of AWAY_AT) {
    await lab.step(at - frame);
    frame = at;
    pictured.push(await lab.screen(`put away from above, frame ${at}`));
  }
  await lab.step(FOLD_FRAMES);
  return pictured;
}

/** A close-up over the real sheet's top edge, in the screen's middle, where the packet unfolds from. */
function rimClip(): Clip {
  const sheet = document.querySelector('#vmap .vm-sheet')!.getBoundingClientRect();
  const x = Math.max(0, innerWidth / 2 - CLOSE.width / 2);
  return { x, y: Math.max(0, sheet.top - CLOSE.height / 3), ...CLOSE };
}

/** The map unfolding over the shoulder, pictured at its moments, whole and its rim close up. */
async function unfoldPictured(lab: Lab): Promise<Pictured[]> {
  await viewTaken(lab, 'third');
  setVillageMap(true);
  const pictured: Pictured[] = [];
  let frame = 0;
  for (const at of UNFOLD_AT) {
    await lab.step(at - frame);
    frame = at;
    pictured.push(await lab.screen(`unfolding over the shoulder, frame ${at}`));
    pictured.push(await lab.screen(`unfolding over the shoulder, frame ${at}, its rim`, [], rimClip()));
  }
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  return pictured;
}

/** The state opened: motion let run (the lab's pages ask for reduced motion, under which nothing folds), the hour
 *  held, the view from above. */
export async function openVillageMapViews(lab: Lab): Promise<void> {
  await lab.reduceMotion(false);
  holdHour(HOUR);
  await viewTaken(lab, 'top');
}

/** Put away from above and unfolding over the shoulder, pictured, and the rim close up where it was over its limit. */
export async function villageMapViewsPictures(lab: Lab): Promise<Pictured[]> {
  return [...rimPairs(), ...await awayPictured(lab), ...await unfoldPictured(lab)];
}

/** The map put away, the view from above again, and motion reduced again. */
export async function closeVillageMapViews(lab: Lab): Promise<void> {
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  await viewTaken(lab, 'top');
  await lab.reduceMotion(true);
  holdHour(null);
}
