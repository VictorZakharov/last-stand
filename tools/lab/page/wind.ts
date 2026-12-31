// The loading screen's exit as it hands over to the lobby's logo (tools/lab `wind`). The loading screen is put back
// over the lobby and its exit (`src/ui/logoWind.ts`) run on the lab's clock, the window put on other screens as the
// particles fly if asked (`--resize`: full screen and back), and the particles' picture as they rest in the logo's
// place is set against the logo they hand over to. Each column of their picture is read back from the exit's canvas
// at the last frame its points all rest there (`restOf`), and laid over the lobby as it shows behind them; the logo is
// pictured once the exit is done, both at the screen's own pixels: the pixels apart, and how far and which way the
// logo stands from where they rested (a jump the player sees as it takes over). The owner, the window resized before
// the exit's end: "when it settles it doesn't directly hit the final location, so this layout shift is visible (from
// particle logo to regular)".
import { takenOver } from './crestDrawn';
import type { Lab, Pictured, Report, Screen } from './lab';
import { realWait } from './lab';
import { servedLoading } from './loadingServed';
import { laidInOwnPixels } from './ownPixels';
import { standQuiet } from './quietStand';
import { windowStands } from './windowStands';
import * as logoWind from '../../../src/ui/logoWind';
import { updateCrestBlow } from '../../../src/ui/crestBlow';
import { fieldReader, sameArea, type Area, type FieldReader } from './windField';
import { APART, apartOf, differenceOf, laidOver, moveOf, patchOf, pngOf, whereRested } from './windCompare';
import type { Apart, Move, Patch } from './windCompare';

/** Settings for following the loading screen into the lobby logo. */
export interface WindOptions {
  /** the screens the window is put on as the particles fly, one after another, the last where they land */
  resize: Screen[];
  /** the lobby logo pictured a pixel lower than it is: the jump the measure is for, which it must find */
  canary: boolean;
}

/** how far round the lobby logo's letters the patch reaches (shares of their box): past their rim and drop shadow */
const PAD = { x: 0.15, y: 0.3 };
/** the frames the exit may take, at most (it takes 3.3 s, 200 frames) */
const MOST_FRAMES = 600;
/** how long the lobby logo's snapshot is waited for once the window has changed it, at most (ms, the browser's) */
const SNAPSHOT_WAIT_MS = 3000;
/** and how long none more may come for it to be the last: the window's own change asks for one, the UI's scale, told
 *  the page once the size has stood, for another */
const SNAPSHOT_QUIET_MS = 250;
/** how long the logo's animations (its uncovering, its glow) are waited for once the exit is done, at most (ms) */
const SETTLE_WAIT_MS = 3000;
/** the share of the logo's pixels that may be apart past APART: none but a stray few */
const MOST_APART = 0.001;
/** s into the exit of the window's first change, and how long before the first points rest the last comes */
const RESIZE_FROM = 0.4, RESIZE_BEFORE = 0.4;
/** how near the canary's pixel the jump found must be (px) */
const CANARY_NEAR = 0.25;

/** When the points of column `x` (0..1 across the lobby logo's letters) rest there, s into the exit. */
type Rest = (x: number) => { from: number; to: number };
/** An exit from before it said when its columns rest (main's, before `restOf`), which rested them as it first did */
const restBefore: Rest = (x) => {
  return { from: 2.5 + 0.65 * Math.min(Math.max(x, 0), 1), to: 2.5 + 0.65 * Math.max(x, 0) + 0.04 };
};
const restOf: Rest = (logoWind as { restOf?: Rest }).restOf ?? restBefore;

/** `lab wind`: the exit run into the lobby logo, its particles at rest against the logo after (the file's header). */
export async function windHandoff(lab: Lab, options: WindOptions): Promise<Report> {
  const first = screenNow();
  // (the page told the UI's scale for this window: at 1536x864@1.25 the logo stayed 1.25 times its size through the
  // exit, the size before's, and was laid out again under the pictures taken after)
  await windowStands(lab);
  await standQuiet(lab);
  const ownPixels = laidInOwnPixels();
  crestHeldUp();
  const loading = await loadingBack();
  const target = document.querySelector<HTMLElement>('#menu .logo-art');
  if (!target || (lettersOf(target)?.width ?? 0) < 10) throw new Error('lab: wind: the lobby logo isn\'t laid out');
  const blow = await logoWind.prepareBlow(loading.querySelector<HTMLElement>('.ld-logo')!, target);
  if (!blow) throw new Error('lab: wind: the exit wasn\'t made (prepareBlow made none)');
  const field = fieldReader(() => areaOf(target));
  const rested = new Rested();
  const due = resizesOf(options.resize);
  let over = false;
  const start = performance.now();
  blow.start(() => loading.classList.add('done'), () => { over = true; });
  let frames = 0, taken = 0, waited = 0;
  while (!over) {
    if (frames++ >= MOST_FRAMES) throw new Error(`lab: wind: the exit wasn't over after ${MOST_FRAMES} frames`);
    crestHeldUp();
    await lab.step(1);
    const t = (performance.now() - start) / 1000;
    if (!over) rested.read(field, target, t);
    if (due.length === 0 || t < due[0].at) continue;
    const before = { logo: lettersOf(target)?.width, ratio: devicePixelRatio, uploads: field.uploads() };
    await lab.showOn(due.shift()!.screen);
    // (the UI's scale too, as before the exit: the logo rested at the size before's and moved as the exit ended)
    await windowStands(lab);
    // (the next frame finds the logo changed and asks for its snapshot again, which comes on the browser's clock)
    await lab.step(1);
    frames++;
    if (lettersOf(target)?.width === before.logo && devicePixelRatio === before.ratio) continue;
    waited++;
    if (await snapshotTaken(field, before.uploads)) taken++;
  }
  field.stop();
  loading.remove();
  await settled(target);
  const pictures = await pictured(target, options.canary);
  // (the page's logo till here: the engine takes it over in the frames after, as it was)
  const engines = { ...await takenOver(lab), logo: await patchAt(pictures.area) };
  const changed = await afterChange(lab, target);
  return reportOf({ lab, options, first, ownPixels, frames, taken, waited, rested, pictures, engines, changed });
}

/** The village's crest put back up, its stay counted from now: a player's is counted from the loading screen's exit's
 *  end. Counted from the exit's start, its 2 s ran out under it: its own sand was read as the exit's particles, and the
 *  logo pictured after was the empty village. */
function crestHeldUp(): void {
  updateCrestBlow(0, false);
}

/** The screen the page is on now. */
function screenNow(): Screen {
  return { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
}

/** Whether `screen` is whole pixels each way: 1536x730@1.25 is 912.5 tall, so the engine's canvas is stretched by half
 *  a pixel to it, and all it draws is a little soft (the logo: 6% of its pixels apart). */
const wholePixels = (screen: Screen): boolean =>
  Number.isInteger(screen.width * screen.ratio) && Number.isInteger(screen.height * screen.ratio);

/** `screen` as `--screen` writes it. */
function screenName(screen: Screen): string {
  return `${screen.width}x${screen.height}@${screen.ratio}`;
}

/** The loading screen put back over the lobby as the page first shows it (its styles still the page's), laid out with
 *  its font in. (Read from `/`, which became the home page, none was found and the command stopped there.) */
async function loadingBack(): Promise<HTMLElement> {
  const loading = await servedLoading();
  if (!loading) throw new Error('lab: wind: the page has no loading screen');
  document.body.append(loading);
  await document.fonts.ready;
  await smokeDrawn(loading);
  await window.__labClock.realFrame();
  return loading;
}

/** the most real frames the loading screen's smoke is waited for: it's drawn once its picture has decoded */
const SMOKE_FRAMES = 60;

/** The loading screen's smoke drawn into its canvases, as index.html's own script draws it at the page's start (a
 *  script inserted with its markup never runs): waited for till each canvas is shown. */
async function smokeDrawn(loading: HTMLElement): Promise<void> {
  const draw = (window as Window & { ldSmoke?: (root: HTMLElement) => void | Promise<void> }).ldSmoke;
  if (!draw) return;
  await draw(loading);
  const smokes = [...loading.querySelectorAll('.ld-smoke')];
  for (let frame = 0; frame < SMOKE_FRAMES; frame++) {
    if (smokes.every((smoke) => smoke.classList.contains('on'))) return;
    await window.__labClock.realFrame();
  }
}

/** The lobby logo's letters' box (css px). */
function lettersOf(target: HTMLElement): DOMRect | undefined {
  return target.querySelector('svg:not(.logo-glow)')?.getBoundingClientRect();
}

/** When each of `screens` comes (s into the exit): the first early in the gust, the last a moment before the first
 *  points rest, the rest between them. */
function resizesOf(screens: Screen[]): { at: number; screen: Screen }[] {
  const last = restOf(0).from - RESIZE_BEFORE;
  const gaps = Math.max(1, screens.length - 1);
  return screens.map((screen, i) => ({ at: RESIZE_FROM + (last - RESIZE_FROM) * i / gaps, screen }));
}

/** Whether `done` came true within `ms` (the browser's clock), asked every 20 ms. */
async function waitFor(done: () => boolean, ms: number): Promise<boolean> {
  const until = window.__labClock.realNow() + ms;
  while (!done()) {
    if (window.__labClock.realNow() > until) return false;
    await realWait(20);
  }
  return true;
}

/** Whether the logo's snapshot was taken again past `before` of them, the last of them waited for. */
async function snapshotTaken(field: FieldReader, before: number): Promise<boolean> {
  if (!await waitFor(() => field.uploads() > before, SNAPSHOT_WAIT_MS)) return false;
  for (let seen = before; seen !== field.uploads();) {
    seen = field.uploads();
    await realWait(SNAPSHOT_QUIET_MS);
  }
  return true;
}

/** The lobby logo's own animations (its uncovering, its glow's) over, on the browser's clock, and a frame drawn. */
async function settled(target: HTMLElement): Promise<void> {
  const running = target.getAnimations({ subtree: true }).map((animation) => animation.finished);
  await Promise.race([Promise.all(running), realWait(SETTLE_WAIT_MS)]);
  await window.__labClock.realFrame();
}

/** the most CSS px a step of the patch may be (a phone's 2.8125 has a whole one at 16) */
const STEP_MOST = 16;

/** The fewest device px that are a whole number of CSS px at `ratio` (5 at 1.25: 4 CSS px), or 1 where none are. */
function wholeStep(ratio: number): number {
  for (let css = 1; css <= STEP_MOST; css++) if (Number.isInteger(ratio * css)) return ratio * css;
  return 1;
}

/** The patch round the lobby logo's letters where they are now, within the screen (device px). */
function areaOf(target: HTMLElement): Area {
  const box = lettersOf(target)!;
  const ratio = devicePixelRatio;
  // (whole CSS px that are whole pixels too: the screenshot's clip is in CSS px, and Chrome rounds a fraction of one,
  // at 3x the patch came back 858x204 for 860x206, at 1.25x 500x131 for 500x132)
  const step = wholeStep(ratio);
  const down = (value: number): number => Math.floor(value / step) * step;
  const up = (value: number): number => Math.ceil(value / step) * step;
  const x = Math.max(0, down((box.left - box.width * PAD.x) * ratio));
  const y = Math.max(0, down((box.top - box.height * PAD.y) * ratio));
  const right = Math.min(down(innerWidth * ratio), up((box.right + box.width * PAD.x) * ratio));
  const bottom = Math.min(down(innerHeight * ratio), up((box.bottom + box.height * PAD.y) * ratio));
  return { x, y, width: right - x, height: bottom - y };
}

/**
 * The particles' picture as they rest in the lobby logo's place, a column at a time: each the exit's canvas as it was
 * at the last frame the column's points all rested there (premultiplied, as the canvas holds it). Read where the
 * logo is as the first column rests: the logo moved after it is `moved`.
 */
class Rested {
  patch: Patch | null = null;
  area: Area | null = null;
  /** the frames each column was read at rest */
  reads: number[] = [];
  moved = false;

  /** The columns resting at `t`, read from the exit's canvas as it was just drawn. */
  read(field: FieldReader, target: HTMLElement, t: number): void {
    const box = lettersOf(target)!;
    const area = areaOf(target);
    const ratio = devicePixelRatio;
    const resting: number[] = [];
    for (let column = 0; column < area.width; column++) {
      const x = ((area.x + column + 0.5) / ratio - box.left) / box.width;
      const { from, to } = restOf(x);
      if (t >= from - 1e-6 && t <= to + 1e-6) resting.push(column);
    }
    if (resting.length === 0) return;
    if (!this.area) this.start(area);
    if (!sameArea(this.area!, area)) {
      this.moved = true;
      return;
    }
    const pixels = field.pixels(area);
    if (!pixels) return;
    const patch = this.patch!;
    for (const column of resting) {
      for (let row = 0; row < area.height; row++) {
        const at = (row * area.width + column) * 4;
        patch.data.set(pixels.subarray(at, at + 4), at);
      }
      this.reads[column]++;
    }
  }

  /** The columns never read at rest. */
  unread(): number {
    return this.reads.filter((reads) => reads === 0).length;
  }

  private start(area: Area): void {
    this.area = area;
    this.patch = { width: area.width, height: area.height, data: new Uint8ClampedArray(area.width * area.height * 4) };
    this.reads = new Array<number>(area.width).fill(0);
  }
}

/** How the lobby logo shows once the window has changed again after the exit (a tenth smaller each way, which
 *  sizes the UI again): as itself, any picture of it the exit left gone. */
interface Changed {
  screen: Screen;
  /** whether the logo showed as a picture before the change (a canvas in its place) */
  wasPicture: boolean;
  /** whether it shows as itself after it: its letters seen, no picture */
  itself: boolean;
}

async function afterChange(lab: Lab, target: HTMLElement): Promise<Changed> {
  const picture = (): boolean => target.querySelector('canvas') !== null;
  const wasPicture = picture();
  const smaller = (size: number): number => Math.round(size * 0.9);
  const screen = { width: smaller(innerWidth), height: smaller(innerHeight), ratio: devicePixelRatio };
  await lab.showOn(screen);
  await lab.step(1);
  await window.__labClock.realFrame();
  const letters = target.querySelector<SVGSVGElement>('svg:not(.logo-glow)');
  const itself = !picture() && letters !== null && getComputedStyle(letters).visibility === 'visible';
  return { screen, wasPicture, itself };
}

/** The pictures of the patch once the exit is done: the lobby as it shows (twice, which must agree), with its logo's
 *  letters hidden (what lies behind them), and with the logo a pixel lower (the canary's). The logo's glow is hidden
 *  in each: the particles' picture is read without it. */
interface Pictures {
  area: Area;
  logo: Patch;
  again: Patch;
  behind: Patch;
  lower: Patch | null;
}

async function pictured(target: HTMLElement, canary: boolean): Promise<Pictures> {
  const area = areaOf(target);
  const glows = [...target.querySelectorAll<SVGElement>('.logo-glow')];
  const letters = [...target.children].filter((child) => !child.classList.contains('logo-glow')) as HTMLElement[];
  const hidden = (elements: (HTMLElement | SVGElement)[], hide: boolean): void => {
    for (const element of elements) element.style.visibility = hide ? 'hidden' : '';
  };
  hidden(glows, true);
  const logo = await patchAt(area);
  const again = await patchAt(area);
  hidden(letters, true);
  const behind = await patchAt(area);
  hidden(letters, false);
  let lower: Patch | null = null;
  if (canary) {
    // (a pixel of the screen, in the art's own px: it's zoomed with the UI's scale)
    const zoom = target.getBoundingClientRect().width / target.offsetWidth;
    target.style.translate = `0 ${1 / devicePixelRatio / zoom}px`;
    lower = await patchAt(area);
    target.style.translate = '';
  }
  hidden(glows, false);
  return { area, logo, again, behind, lower };
}

/** The screen's pixels in `area` as the browser shows them, once it has drawn a frame. */
async function patchAt(area: Area): Promise<Patch> {
  if (!window.__labScreenshot) throw new Error('lab: wind: this page has no screenshots (opened by an older lab)');
  await window.__labClock.realFrame();
  const ratio = devicePixelRatio;
  const clip = { x: area.x / ratio, y: area.y / ratio, width: area.width / ratio, height: area.height / ratio };
  const patch = await patchOf(await window.__labScreenshot(clip));
  if (patch.width !== area.width || patch.height !== area.height) {
    const asked = `${area.width}x${area.height}`;
    throw new Error(`lab: wind: the screen pictured ${patch.width}x${patch.height}, not the ${asked} asked`);
  }
  return patch;
}

/** What `windHandoff` found, for its report. */
interface Found {
  lab: Lab;
  options: WindOptions;
  first: Screen;
  /** whether the page is laid out in the screen's own pixels there, as a player's is */
  ownPixels: boolean;
  frames: number;
  taken: number;
  waited: number;
  rested: Rested;
  pictures: Pictures;
  /** the logo once the engine has taken it over from the page: the frames that took, and what the page paints still */
  engines: { frames: number; painted: string[]; logo: Patch };
  changed: Changed;
}

/** An area's place and size, as a problem says them (device px). */
const placeOf = (area: Area): string => `${area.width}x${area.height} at ${area.x},${area.y}`;

function reportOf(found: Found): Report {
  const { options, first, ownPixels, frames, taken, waited, rested, pictures, engines, changed } = found;
  const lines: string[] = [];
  const problems: string[] = [];
  const resized = options.resize.map(screenName).join(' then ');
  lines.push(`wind: the loading screen's exit into the lobby logo on ${screenName(first)}`
    + (resized ? `, the window put on ${resized} as the particles flew` : ''));
  if (!ownPixels) {
    const where = 'its pictures land where no player\'s do';
    problems.push(`the page is laid out in CSS px, not the screen's own pixels: ${where}`);
  }
  const snapshots = waited ? `, the logo's snapshot taken again ${taken} of the ${waited} times it changed` : '';
  lines.push(`  the exit: ${frames} frames${snapshots}`);
  if (taken < waited) {
    problems.push(`the lobby logo's snapshot wasn't taken again after ${waited - taken} of its changes`);
  }
  if (!rested.patch || !rested.area) throw new Error('lab: wind: no column of the lobby logo was read at rest');
  if (rested.moved) problems.push('the lobby logo moved after its first column of particles rested');
  if (!sameArea(rested.area, pictures.area)) {
    const moved = `${placeOf(rested.area)} to ${placeOf(pictures.area)}`;
    problems.push(`the lobby logo moved after its particles rested: ${moved}`);
  }
  const unread = rested.unread();
  lines.push(`  the particles at rest: ${rested.area.width - unread} of the ${rested.area.width} columns round the logo`
    + ` read as they rested (${rested.area.width}x${rested.area.height} px at ${devicePixelRatio}x)`);
  if (unread) problems.push(`${unread} columns round the lobby logo were never read as their particles rested`);
  const twice = apartOf(pictures.logo, pictures.again, pictures.behind);
  lines.push(`  the lobby pictured twice: ${twice.apart} pixels apart`);
  if (twice.apart) {
    problems.push(`the lobby pictured twice was ${twice.apart} pixels apart: its pictures can't be held to anything`);
  }
  const particles = laidOver(rested.patch, pictures.behind);
  const jump = jumpOf(particles, pictures.logo, pictures.behind);
  lines.push(`  the particles at rest against the lobby logo: ${jump.line}`);
  if (jump.jumps) problems.push(`the lobby logo jumps as the particles hand over to it: ${jump.line}`);
  const byEngine = jumpOf(particles, whereRested(engines.logo, rested.patch, pictures.behind), pictures.behind);
  const judged = wholePixels(first);
  const tall = first.height * first.ratio;
  const why = judged ? '' : ` (not judged: the window is ${tall} px tall, the frame stretched to it)`;
  lines.push(`  the logo ${engines.frames} frames on, the engine's: ${byEngine.line}${why}`);
  if (engines.painted.length) problems.push(`the page paints the lobby logo still (${engines.painted.join(', ')})`);
  if (judged && byEngine.jumps) problems.push(`the lobby logo jumps as the engine takes it over: ${byEngine.line}`);
  if (pictures.lower) {
    const lower = jumpOf(particles, pictures.lower, pictures.behind);
    const found = lower.move.dy - jump.move.dy;
    const across = Math.abs(lower.move.dx - jump.move.dx);
    const caught = lower.jumps && Math.abs(found - 1) <= CANARY_NEAR && across <= CANARY_NEAR;
    const how = `found ${found.toFixed(2)} px lower`;
    lines.push(`  canary: the logo a pixel lower ${caught ? 'caught' : 'went unseen'}, ${how}`);
    if (!caught) problems.push(`the canary's logo a pixel lower went unseen: ${lower.line}`);
  }
  const was = changed.wasPicture ? 'shown as their picture' : 'shown as itself';
  const after = changed.itself ? 'as itself again' : 'NOT as itself';
  lines.push(`  the lobby logo after the exit: ${was}; the window put on ${screenName(changed.screen)}, ${after}`);
  if (!changed.itself) problems.push(`the lobby logo didn't show as itself once the window had changed after the exit`);
  const moments: Pictured[] = [{
    label: 'the particles at rest, the lobby logo, where they are apart (x4)',
    tiles: [
      tileOf('rest', particles),
      tileOf('logo', pictures.logo),
      tileOf('apart', differenceOf(particles, pictures.logo)),
      tileOf('engine', engines.logo),
      tileOf('apart, the engine\'s', differenceOf(particles, engines.logo)),
      ...pictures.lower ? [tileOf('a pixel lower', pictures.lower)] : [],
    ],
    notes: [jump.line],
  }];
  return { text: lines.join('\n'), problems, moments };
}

/** How far the logo stands from the particles at rest: its pixels apart, and the move that fits one to the other. */
function jumpOf(particles: Patch, logo: Patch, behind: Patch): { line: string; jumps: boolean; move: Move } {
  const apart: Apart = apartOf(particles, logo, behind);
  const move = moveOf(particles, logo, behind);
  const jumps = apart.apart > apart.logo * MOST_APART;
  const share = apart.logo ? (apart.apart / apart.logo * 100).toFixed(2) : '0';
  const line = `${apart.apart} of the logo's ${apart.logo} pixels apart past ${APART} (${share}%; the most `
    + `${apart.most}, the mean ${apart.mean.toFixed(2)}), the logo ${moveName(move)}`;
  return { line, jumps, move };
}

/** Where the logo stands from the particles, as words: how far right or left of them, and down or up. */
function moveName(move: Move): string {
  const across = move.dx === 0 ? '' : `${Math.abs(move.dx).toFixed(2)} px ${move.dx > 0 ? 'right' : 'left'}`;
  const down = move.dy === 0 ? '' : `${Math.abs(move.dy).toFixed(2)} px ${move.dy > 0 ? 'down' : 'up'}`;
  return across || down ? `${[across, down].filter(Boolean).join(' and ')} of them` : 'where they rested';
}

function tileOf(view: string, patch: Patch): Pictured['tiles'][number] {
  return { view, png: pngOf(patch), width: patch.width, height: patch.height };
}
