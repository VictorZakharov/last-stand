// The game's UI as the player sees it on this screen (tools/lab `ui`), a state at a time: the lobby, an item's tooltip,
// the stash's items lit for a hovered item's slot, the hero selection screen, the run's HUD with the world's labels
// over it, the pause menu's tabs, the run's summary, the touch HUD... Each state is a module of `uiStates/` (its
// name the state's, its default export how it's opened, checked and closed: `uiKit.ts` `Steps`), loaded as it runs.
// Here is what every state gets: pictured whole, with the boxes of the page's named elements and of the labels as
// shares of the window, the cursor over every element the mouse can be over the game's own, never the system's, and
// every digit shown on its line (`digits.ts`). On two screens (`--screens`), a UI laid out as a share of the screen
// shows the same lines and the same pictures on both, whatever the screens' pixel ratios: a 4K screen at 300% as at
// 100%.
import { Vec3 } from './sceneApi.ts';
import { boxOf, kitDrawsItself, seenOf } from './lab';
import type { Frame, Lab, Pictured, Report } from './lab';
import { NUMBER_COLORS } from '../../../src/data/balance';
import { closeDialogs, dialogOpen } from '../../../src/ui/dialogs';
import { floatText } from '../../../src/ui/floaters';
import * as overlay from '../../../src/ui/overlay/layer';
import { hdrOutput } from './hdrOutput';
import { digitsShown } from './digits';
import { pagePaintCaught, pagePaints } from './pagePaints';
import { textsWhole } from './textsWhole';
import { STILL_KIT_CANARY, standsStill } from './uiStill';
import { kitCost, wholeFrames } from './uiKitCost';
import { asked, boxText, describe, runSetUp, settleAnimations } from './uiKit';
import { dialogLeftUp } from './dialogLeftUp';
import { leavingNothingOn } from './leavingNothingOn';
import { mouseBack } from './uiTouch';
import { windowStands } from './windowStands';
import { workerIfAsked } from './workerAsked';
import type { Found, Steps } from './uiKit';

/** A state pictured: the name of its module in `uiStates/` (node/commands/ui.mjs lists them in their `order`). */
export type UiState = string;

/** Screens, input modes and interface states to exercise. */
export interface UiOptions {
  state: UiState;
  /** HDR forced on first, as on a display in HDR mode (the pause menu then shows its levels) */
  hdr?: boolean;
  /** what the UI kit's screens cost the main thread each frame said (`uiKitCost.ts`) */
  cost?: boolean;
  redraw?: 'sample' | 'canary';
  /** the system's cursor planted on the page's body: the cursors' check must find it */
  canary?: boolean;
  /** the bug report states' reports service, the lab's own (node/tracesService.mjs): Send sends there alone */
  reports?: string;
  /** the houses `roomsHeld` walks into (`--houses`), every one where none is named */
  houses?: string[];
}

/** Every state's module, loaded as it runs: one importing game code an A/B's older commit hasn't got stops no other. */
const STATES = import.meta.glob<{ default: Steps }>('./uiStates/*.ts');

/** The steps of `state`, from its module in `uiStates/`. */
async function stepsOf(state: UiState): Promise<Steps> {
  const load = STATES[`./uiStates/${state}.ts`];
  if (!load) throw new Error(`lab: ui: no state ${state} (tools/lab/page/uiStates/${state}.ts)`);
  return (await load()).default;
}

/** the foe spawned for the run's labels, how far ahead of the hero (m), and the share of its life it has left */
const FOE_AHEAD = 6;
const FOE_LIFE = 0.6;
/** the damage numbers shown over it: their text, kind, height over the floor (m) and, for a hit's, its damage's type
 *  (coloured as the game colours it: the warrior's and the ranger's physical, the mage's arcane, a crit by its type) */
const NUMBERS = [
  { text: 128, kind: 'dmg', rise: 1.6, type: 'physical' },
  { text: 96, kind: 'dmg', rise: 2.4, type: 'arcane' },
  { text: 412, kind: 'crit', rise: 2.0, type: 'cold' },
  { text: 37, kind: 'heal', rise: 1.2 },
] as const;
/** frames run after the numbers are shown, so each has risen a little and none is in its first pop */
const NUMBER_FRAMES = 12;
/** the system's cursors listed of a state at most */
const CURSORS_LISTED = 5;

/** Each named element shown (an id, a box with an area, visible), its box as shares of the window: one the engine's
 *  UI kit draws in its place (`.kit-mirror`, out of sight) where it's drawn, its parts left to the state's checks. */
function namedBoxes(): string[] {
  const lines: string[] = [];
  for (const element of document.querySelectorAll<HTMLElement>('[id]')) {
    const mirrored = element.closest('.kit-mirror');
    if (mirrored && mirrored !== element && !kitDrawsItself(element)) continue;
    const rect = boxOf(element);
    if (rect.width < 1 || rect.height < 1) continue;
    if (!seenOf(element)) continue;
    lines.push(`#${element.id} ${boxText({ x: rect.left, y: rect.top, w: rect.width, h: rect.height })}`);
  }
  return lines;
}

/**
 * The labels drawn over the world last frame, in the order drawn; none in a tree that doesn't list them (an A/B's
 * older commit), read through the module's namespace, where a name it lacks is only undefined.
 */
function drawnLabels(): readonly overlay.Label[] {
  return overlay.drawnLabels?.() ?? [];
}

/** Each label drawn over the world last frame, its box as shares of the window, in the order drawn. */
function labelBoxes(): string[] {
  return drawnLabels().map((label) => `label ${label.order} ${boxText(label.box)}`);
}

/** The page as it is now, pictured and its boxes listed under `state`, a frame on with `held` held down. */
async function pictureState(lab: Lab, state: UiState, held: Frame): Promise<{ lines: string[]; moment: Pictured }> {
  settleAnimations();
  await lab.step(1, () => held);
  settleAnimations();
  const lines = [state, ...namedBoxes().map((line) => `  ${line}`), ...labelBoxes().map((line) => `  ${line}`)];
  const moment = await lab.screen(state);
  return { lines, moment };
}

/** A hurt foe ahead of the hero, risen and standing, and damage numbers over it, a few frames on. */
async function showLabels(lab: Lab): Promise<void> {
  const hero = lab.player.pos;
  const at = new Vec3(hero.x, 0, hero.z + FOE_AHEAD);
  const foe = lab.spawnFoe('husk', at);
  await lab.until(() => !foe.spawning, 300, 'the foe never rose');
  foe.life = foe.maxLife * FOE_LIFE;
  for (const number of NUMBERS) {
    const color = 'type' in number ? NUMBER_COLORS[number.type] : undefined;
    floatText(at.x, number.rise, at.z, number.text, number.kind, color);
  }
  await lab.step(NUMBER_FRAMES);
  const listed = typeof overlay.drawnLabels === 'function';
  if (listed && drawnLabels().length < NUMBERS.length + 1) {
    throw new Error('lab: ui: the foe\'s bar and numbers weren\'t drawn');
  }
}

/** Whether `element` is a field typed into, where the caret is the cursor. */
function typedInto(element: Element): boolean {
  return element.matches('textarea, input:not([type=checkbox], [type=radio], [type=range])');
}

/**
 * The cursor shown over each element the mouse can be over (shown, with an area, taking the pointer): the game's own
 * (its art, `url(...)`) or a field's caret; the system's (a keyword: `auto`, `pointer`, `default`) is a problem. With
 * the canary, the page's body shows the system's, which must be found.
 */
function cursorsShown(canary: boolean): Found {
  if (canary) document.body.style.cursor = 'auto';
  const system: string[] = [];
  let seen = 0;
  for (const element of document.querySelectorAll('body, body *')) {
    const box = element.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) continue;
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const style = getComputedStyle(element);
    if (style.pointerEvents === 'none') continue;
    seen++;
    const ours = style.cursor.startsWith('url(') || (style.cursor === 'text' && typedInto(element));
    if (!ours) system.push(`${describe(element)} (${style.cursor})`);
  }
  if (canary) document.body.style.cursor = '';
  const lines = [`  cursors: ${seen} elements under the mouse, ${system.length} showing the system's`];
  if (!system.length) return { lines, problems: [] };
  const listed = system.slice(0, CURSORS_LISTED).join(', ');
  const more = system.length > CURSORS_LISTED ? ` and ${system.length - CURSORS_LISTED} more` : '';
  return { lines, problems: [`the system's cursor over ${listed}${more}`] };
}

/**
 * The canaries every state carries looked for: the system's cursor planted on the body (`cursorsShown`), old-style
 * digits in the page's text and the world's labels (`digitsShown`), words painted by the page (`pagePaints`), and
 * a part of the screens written again the same with the kit making it afresh (`standsStill`).
 */
function sharedCanaries(state: UiState, cursors: Found, digits: Found, painted: string[], still: Found): Found {
  const lines: string[] = [];
  const problems: string[] = [];
  const caught = cursors.problems.some((problem) => problem.includes('body'));
  lines.push(`  canary: ${caught ? 'the body\'s system cursor caught' : 'the body\'s system cursor went unseen'}`);
  if (!caught) problems.push(`${state}: the canary's system cursor on the body went unseen`);
  for (const where of ['the page\'s text', 'the world\'s labels']) {
    const jumped = digits.problems.some((problem) => problem.includes(where));
    lines.push(`  canary: old-style digits in ${where} ${jumped ? 'caught' : 'went unseen'}`);
    if (!jumped) problems.push(`${state}: the canary's old-style digits in ${where} went unseen`);
  }
  const pageCaught = pagePaintCaught(painted);
  lines.push(`  canary: words painted by the page ${pageCaught ? 'caught' : 'went unseen'}`);
  if (!pageCaught) problems.push(`${state}: the canary's words painted by the page went unseen`);
  const stillCaught = still.problems.some((problem) => problem.includes(STILL_KIT_CANARY.name));
  lines.push(`  canary: ${STILL_KIT_CANARY.what} ${stillCaught ? 'caught' : 'went unseen'}`);
  if (!stillCaught) problems.push(`${state}: the canary's ${STILL_KIT_CANARY.what} went unseen`);
  return { lines, problems };
}

/**
 * Says the step state `state` starts to the lab's Node side (`__labProgress`), so a state that never returns fails
 * at its limit naming the step it held in (node/commands/ui.mjs, #386: a phone's screen hung somewhere in nine).
 */
function stepSaid(state: UiState, step: string): void {
  void window.__labProgress?.(`${state}: ${step}`);
}

/** `lab ui`'s work on one state (`playState`), a state that throws leaving nothing of its own on. */
export async function ui(lab: Lab, options: UiOptions): Promise<Report> {
  workerIfAsked();
  lab.hearsWorker = true;
  // Some scenarios take a whole film inside open(). Keep their actions and
  // frames, but omit the browser readbacks for an audit of the panel work.
  const capture = lab.captureScreens;
  if (options.redraw) lab.captureScreens = false;
  try {
    return await leavingNothingOn(lab, () => playState(lab, options), () => putStateAway(lab, options.state));
  } finally {
    lab.captureScreens = capture;
  }
}

/**
 * `lab ui`, a state at a time, the lobby's before the run's (the session asks for each: a 4K screen's ten pictures
 * sent back at once were too much for the browser, which closed): `state` opened, pictured whole with its named
 * elements' and labels' boxes as shares of the window, and closed again.
 */
async function playState(lab: Lab, options: UiOptions): Promise<Report> {
  const { state } = options;
  const canary = !!options.canary;
  stepSaid(state, 'loading its steps');
  const steps = await stepsOf(state);
  if (options.hdr) await (await hdrOutput())?.forceHdr(true);
  if (steps.inRun && !runSetUp.ready) {
    stepSaid(state, 'setting the run up');
    await lab.setup({});
    await showLabels(lab);
    runSetUp.ready = true;
  }
  asked.canary = canary;
  asked.cost = options.cost;
  asked.reports = options.reports;
  asked.houses = options.houses;
  // (a state's own screen, or the first one again after the last state's)
  await windowStands(lab);
  stepSaid(state, 'opening');
  await steps.open(lab);
  stepSaid(state, 'making the kit whole');
  // (the kit makes a big screen a few frames' worth at a time: its boxes read once it's whole)
  await lab.madeWhole();
  // (what a state holds stays down through every reading of it, its picture's frames too: held for its boxes' frame
  // alone, the scores shown on Tab were hidden again by the picture and by `page paints`, which read 0 for the one
  // panel the page still painted)
  const heldKeys = steps.held?.keys ?? [];
  for (const key of heldKeys) lab.keysHeld.add(key);
  if (options.redraw) {
    stepSaid(state, 'counting panel work');
    const { redraw } = await import('./uiRedraw');
    const sample = await redraw(lab, state, options.redraw === 'canary');
    for (const key of heldKeys) lab.keysHeld.delete(key);
    await steps.close(lab);
    await mouseBack(lab);
    const left = dialogLeftUp(state, { open: dialogOpen, close: closeDialogs });
    if (left.length) await lab.step(2);
    sample.problems.push(...left);
    return sample;
  }
  stepSaid(state, 'picturing');
  const pictured = await pictureState(lab, state, steps.held ?? {});
  if (options.cost) stepSaid(state, 'timing its cost');
  // (timed as the state stands, before its check moves anything)
  const kit = options.cost ? kitCost(state, canary) : { lines: [], problems: [] };
  const frames = options.cost ? await wholeFrames(lab, state) : { lines: [], problems: [] };
  const cost = { lines: [...kit.lines, ...frames.lines], problems: [...kit.problems, ...frames.problems] };
  stepSaid(state, 'checking');
  const checked = (await steps.check?.(canary, lab)) ?? { lines: [], problems: [] };
  const found = { lines: [...cost.lines, ...checked.lines], problems: [...cost.problems, ...checked.problems] };
  stepSaid(state, 'taking its pictures');
  const extra = (await steps.pictures?.(lab)) ?? [];
  stepSaid(state, 'standing still');
  const still = await standsStill(lab, state, canary);
  stepSaid(state, 'reading its cursors, paints and digits');
  const cursors = cursorsShown(canary);
  const page = pagePaints(state, canary);
  const digits = await digitsShown(lab, canary);
  const whole = await textsWhole(lab, state, canary);
  for (const key of heldKeys) lab.keysHeld.delete(key);
  stepSaid(state, 'closing');
  await steps.close(lab);
  stepSaid(state, 'giving the mouse back');
  // (the next state given the mouse, as a touch state leaves the page in touch mode)
  await mouseBack(lab);
  const after = steps.closed?.() ?? { lines: [], problems: [] };
  const left = dialogLeftUp(state, { open: dialogOpen, close: closeDialogs });
  if (left.length) await lab.step(2);
  const lines = [...pictured.lines, ...found.lines, ...still.lines, ...after.lines, ...cursors.lines, page.line,
    ...digits.lines, ...whole.lines];
  const problems = [...found.problems, ...still.problems, ...after.problems, ...left, ...cursors.problems,
    ...page.problems, ...digits.problems, ...whole.problems];
  const moments = [pictured.moment, ...extra, ...digits.moments];
  if (!canary) return { text: lines.join('\n'), problems, moments };
  const shared = sharedCanaries(state, cursors, digits, page.problems, still);
  if (!whole.problems.some((problem) => problem.includes('too tall'))) {
    shared.problems.push(`${state}: the canary's texts taller than their slots went unseen`);
  }
  const own = steps.canary?.(found, state) ?? { lines: [], problems: [] };
  lines.push(...shared.lines, ...own.lines);
  return { text: lines.join('\n'), problems: [...shared.problems, ...own.problems], moments };
}

/** The state `state` closed after it threw, as it closes itself, and any window still up put away: the store credit's
 *  check left the saves' window over Odo's shop and its account signed in, and ten states after it failed on them. */
async function putStateAway(lab: Lab, state: string): Promise<void> {
  try {
    await (await stepsOf(state)).close(lab);
  } finally {
    closeDialogs();
    await lab.step(2);
    await mouseBack(lab);
  }
}
