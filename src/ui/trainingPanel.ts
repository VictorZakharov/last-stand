// The training's tracker drawn by the engine (ui/kit; #973): the first visit's steps or a tutorial's station, each
// with its box ticked once it's done, the step to take now in full (what, how, why), and Skip or Leave. It stands in
// the minimap's column under the spoils (`minimapColumn.ts`), beside the minimap on a short screen, and out of its
// column with the bag open (`afloat`: on the right at the top beside the panels, or a line along their foot on a
// short screen). It was `#training`, styled by `_training.scss` and `_responsive.scss`. The page's `#training` stays,
// out of sight (`.kit-mirror`): `training.ts` writes it as before (its classes, its steps, where it floats), and the
// panels here follow it each frame.
import { engraving } from './gearTrim';
import { fern, metal } from './bookArt';
import { Panel, onFrame, type Scaled } from './kit/panel';
import { pressable, standIn } from './kit/press';
import { input } from '../core/input';
import { minimapColumnPanels, minimapZoom, zoomed } from './minimapColumn';
import { uiScales } from './scale';
import type { Shadow, TextStyle } from './overlay/paint';
import { shownOnPage } from './kit/shownOnPage';
import { hasKept } from './domCache';

const HIGHLIGHT = '#f0c860';
/** its words' shadow, read over the world with no panel behind them (`#training`'s text-shadow) */
const SHADE: Shadow[] = [
  { x: 0, y: 1, blur: 1, color: '#000' }, { x: 0, y: 0, blur: 2, color: '#000' }, { x: 0, y: 0, blur: 3, color: '#000' },
  { x: 0, y: 0, blur: 6, color: '#000' }, { x: 0, y: 0, blur: 10, color: 'rgba(0,0,0,.8)' },
];
const TITLE: TextStyle = { face: 'display', size: 15, weight: 700, spacing: 1.2, upper: true, color: '#ffe7b0', shadows: SHADE };
const STEP: TextStyle = { face: 'body', size: 14, line: 1.3, color: '#fbf3e0', shadows: SHADE };
const DONE: TextStyle = { ...STEP, color: '#d9cfb8' };
const LATER: TextStyle = { ...STEP, size: 13, color: '#cfc5ad' };
const DO: TextStyle = { ...STEP, weight: 700, color: '#ffe7b0' };
const WHY: TextStyle = { ...STEP, size: 13, italic: true, color: '#e2d6ba' };
const FINISHED: TextStyle = { face: 'body', size: 14, italic: true, color: '#ffe7b0', shadows: SHADE };
const SKIP: TextStyle = { face: 'body', size: 13, italic: true, underline: true, color: '#ffe7b0', shadows: SHADE };
/** the screens' heights (css px) the page's rules change it at */
const SHORT_PX = 520;
const SHORTER_PX = 340;
// A short landscape window can still have the full-size map. Keep the
// remaining steps below it clear of the top of the touch skill arc.
const compactColumn = () => input.touchMode && innerHeight <= 600;

/** A step as the page has it: its words (a line each), whether it's done or the one to take now. */
interface Step { lines: { cls: string; text: string }[]; done: boolean; now: boolean }

/** How it's laid out now: in its column, beside the minimap, afloat beside the panels, or along their foot. */
type Place = 'column' | 'beside' | 'afloat' | 'foot';

/** The tracker drawn for a place. */
interface Drawn {
  place: Place;
  tour: boolean;
  /** its share of its size: the minimap's column's on the shortest screens, where it stands in it */
  zoom: number;
  compact: boolean;
  root: Panel;
  title: Panel;
  count: Panel;
  steps: Panel;
  stepsKey: string;
  finished: Panel;
  skip: Panel;
}

let drawn: Drawn | null = null;
let page: { root: HTMLElement; title: HTMLElement; steps: HTMLElement; finished: HTMLElement;
  skip: HTMLButtonElement } | null = null;

/** Where the tracker stands now, by the page's classes and the screen's height. */
function placeNow(root: HTMLElement): Place {
  const short = innerHeight <= SHORT_PX;
  if (hasKept(root, 'afloat')) return short && hasKept(root, 'over-bag') ? 'foot' : 'afloat';
  return short ? 'beside' : 'column';
}

/** The steps as the page has them. */
function stepsOf(list: HTMLElement): Step[] {
  return [...list.children].map((li) => {
    const spans = [...li.children] as HTMLElement[];
    const lines = spans.length
      ? spans.map((span) => ({ cls: span.className, text: span.textContent ?? '' }))
      : [{ cls: '', text: li.textContent ?? '' }];
    return { lines, done: li.classList.contains('done'), now: li.classList.contains('now') };
  });
}

function diamond(c: CanvasRenderingContext2D, step: Step) {
  const path = new Path2D('M10 2L18 10L10 18L2 10Z');
  c.fillStyle = step.done ? '#542700' : '#100d0c';
  c.fill(path);
  c.lineWidth = 1.25;
  c.strokeStyle = step.done || step.now ? HIGHLIGHT : metal(c, 20, 20);
  if (step.done || step.now) {
    c.shadowBlur = 5;
    c.shadowColor = '#ff8c14';
  }
  c.stroke(path);
  if (step.done) {
    c.strokeStyle = '#fff7c8';
    c.lineWidth = 1.8;
    c.stroke(new Path2D('M6 9L10 13L19 4'));
  }
}

function shade(c: CanvasRenderingContext2D) {
  const bg = c.createLinearGradient(0, 0, 0, 120);
  for (const [at, opacity] of [[0, 0], [0.1, 0.76], [0.65, 0.58], [0.92, 0.62], [1, 0]]) {
    bg.addColorStop(at, 'rgba(8,6,4,' + opacity + ')');
  }
  c.fillStyle = bg;
  c.fillRect(0, 0, 120, 120);
  c.globalCompositeOperation = 'destination-in';
  const edge = c.createLinearGradient(0, 0, 120, 0);
  for (const t of [0, 0.15, 0.85, 1]) edge.addColorStop(t, t === 0 || t === 1 ? 'transparent' : 'black');
  c.fillStyle = edge;
  c.fillRect(0, 0, 120, 120);
}

function titleRule(c: CanvasRenderingContext2D) {
  engraving(c, 222, 20, false);
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side < 0 ? 19 : 203, 20);
    c.scale(side * 0.65, 0.65);
    c.rotate(-0.52);
    fern(c, 32);
    c.restore();
  }
}

/** Where the tracker stands beside the minimap, under the village's touch buttons: from the column's right edge, by
 *  the page's rule, further on the shortest screen while the skill buttons show (their arc reaches up to it). */
function besideAt(z: number): [number, number, 'auto', 'auto'] {
  const armed = input.touchMode && innerHeight <= SHORTER_PX && !hasKept(document.body, 'unarmed');
  // (`top: calc(42px / var(--hud))` in the column the HUD's scale scales and its zoom: 42 css px down, times it)
  return [42 / uiScales.hud * z, (armed ? 240 : 184) * z, 'auto', 'auto'];
}

/** The root's panel for `place` (in the column's room, or on the screen at the lobby's scale). */
function rootFor(place: Place, tour: boolean, z: number): Panel {
  const scaled: Scaled = place === 'afloat' || place === 'foot' ? 'ui' : 'hud';
  if (place === 'column' || place === 'beside') {
    const column = minimapColumnPanels();
    const width = (tour ? (place === 'beside' ? 250 : 300) : 250) * z;
    const pad = place === 'column' && compactColumn() ? [0, 10, 0, 10]
      : tour && place === 'beside' ? [4, 8, 4, 8] : [10, 14, 8, 14];
    const padding = pad.map(n => n * z) as [number, number, number, number];
    if (place === 'column' || !column) {
      const margin = [10 * z, 6 * z, 0, 0] as [number, number, number, number];
      return new Panel(column?.below ?? null, { width, padding, margin, direction: 'column' }, {}, scaled);
    }
    // (its margin in the column kept, as `_training.scss`'s rule came after the short screen's and won)
    return new Panel(column.root, {
      position: 'absolute', inset: besideAt(z), width, padding, margin: [10 * z, 6 * z, 0, 0], direction: 'column',
    }, {}, scaled);
  }
  if (place === 'foot') {
    return new Panel(null, {
      position: 'absolute', inset: ['auto', 8, 1, 'auto'], padding: [2, 12], border: 1, direction: 'row',
      alignItems: 'baseline',
    }, { fill: 'rgba(12,10,8,.94)', border: 'rgba(232,217,180,.35)', radius: 5 }, scaled);
  }
  return new Panel(null, { position: 'absolute', inset: [12, 12, 'auto', 'auto'], width: tour ? 300 : 250,
    padding: [10, 14, 8, 14], direction: 'column' }, {}, scaled);
}

/** The tracker built for `place`. */
function build(place: Place, tour: boolean, z: number): Drawn {
  const root = rootFor(place, tour, z);
  // (out of the column too, its lines stay painted while the bag hides it: `minimapColumn.ts`)
  root.paintedUnshown(true);
  // (a text's words are drawn across its box: stretched across the column they stretched with it)
  const compact = place === 'column' && compactColumn();
  const ornate = !tour && place === 'column';
  if (place !== 'foot') {
    new Panel(root, { position: 'absolute', inset: [-10 * z, -10 * z, -10 * z, -10 * z] })
      .picture('training-shade', 120, 120, shade, true);
  }
  const head = new Panel(root, { direction: 'row', alignItems: 'center', justify: 'between',
    padding: ornate ? [0, 21 * z] : 0 });
  if (ornate) {
    new Panel(head, { position: 'absolute', inset: [0, 0, 'auto', 0], height: 24 * z })
      .picture('training-rule', 222, 24, titleRule, true);
  }
  const title = new Panel(head, { shrink: 1 });
  const count = new Panel(head);
  const steps = new Panel(root, {
    direction: 'column', gap: compact ? 0 : 5 * z, margin: place === 'foot' || compact ? 0 : [8 * z, 0, 6 * z, 0],
  });
  const finished = new Panel(root, { margin: [6 * z, 0, 0, 0] });
  if (ornate && !compact) {
    new Panel(root, { height: 6 * z, margin: [-3 * z, 0, 0, 0] })
      .picture('training-end', 222, 10, c => engraving(c, 222, 5), true);
  }
  const skip = new Panel(root, { alignSelf: ornate ? 'center' : 'start', padding: 4 * z });
  pressable({ panel: skip, mirror: page!.skip });
  standIn(page!.root, root);
  return { place, tour, compact, zoom: z, root, title, count, steps, stepsKey: '', finished, skip };
}

/** A step's line panels in `li` (a wrapped text each), its style as the page's class gives it. */
function sayLines(li: Panel, step: Step, d: Drawn, foot: boolean): void {
  const tour = d.tour;
  const text = new Panel(li, { direction: foot ? 'row' : 'column', grow: 1, gap: (foot ? 6 : 3) * d.zoom });
  for (const line of step.lines) {
    if (foot && line.cls === 'tr-why') continue;
    const style = line.cls === 'tr-do' ? DO : line.cls === 'tr-why' ? WHY
      : step.done ? DONE : tour && !step.now ? LATER : STEP;
    new Panel(text, foot ? { shrink: 0 } : { alignSelf: 'stretch' })
      .say(line.text, foot ? { ...style, size: 13, shadows: [] } : zoomed(style, d.zoom), foot ? null : 'left');
  }
}

/** The steps' panels made again as the page's changed. */
function followSteps(d: Drawn, steps: Step[], short: boolean): void {
  const key = JSON.stringify(steps) + d.place;
  if (key === d.stepsKey) return;
  d.stepsKey = key;
  for (const child of d.steps.inside) child.remove();
  const foot = d.place === 'foot';
  if (!d.tour) {
    d.count.say(steps.filter(s => s.done).length + '/' + steps.length, zoomed({ ...TITLE, spacing: 0, size: 14 }, d.zoom));
  }
  for (const step of steps) {
    // (on a short screen what's done goes, and a station shows the step to take now alone)
    if ((d.compact || (short && d.place !== 'column')) && (step.done || (d.tour && !step.now))) continue;
    const z = d.zoom;
    const li = new Panel(d.steps, { direction: 'row', padding: [0, 0, 0, foot ? 0 : 22 * z], alignSelf: 'stretch' });
    if (!foot) {
      new Panel(li, { position: 'absolute', inset: [-z, 'auto', 'auto', -3 * z], width: 20 * z, height: 20 * z })
        .picture('training-mark-' + step.done + step.now, 20, 20, c => diamond(c, step), true);
    }
    sayLines(li, step, d, foot);
  }
}

/** The tracker brought up to the page's `#training`. */
function follow(): void {
  if (!page) return;
  const root = page.root;
  const shown = shownOnPage(root);
  const place = placeNow(root);
  const tour = hasKept(root, 'tour');
  // (in the minimap's column, its zoom: the shortest screen's)
  const zoom = place === 'column' || place === 'beside' ? minimapZoom() : 1;
  if (drawn && (drawn.place !== place || drawn.compact !== (place === 'column' && compactColumn())
    || drawn.tour !== tour || drawn.zoom !== zoom || drawn.root.gone)) {
    drawn.root.remove();
    drawn = null;
  }
  if (!shown) {
    drawn?.root.show(false);
    return;
  }
  drawn ??= build(place, tour, zoom);
  const d = drawn;
  d.root.show(true);
  const pending = hasKept(root, 'pending');
  const foot = place === 'foot';
  d.title.show(!foot);
  d.title.say(page.title.textContent ?? '', zoomed(TITLE, zoom));
  d.count.show(pending && !tour && !foot);
  d.steps.show(pending);
  followSteps(d, stepsOf(page.steps), innerHeight <= SHORT_PX);
  d.finished.show(!pending);
  d.finished.say(page.finished.textContent ?? '', zoomed(FINISHED, zoom));
  d.skip.show(pending && !foot);
  d.skip.say(page.skip.textContent ?? '', zoomed(SKIP, zoom));
  d.skip.style({ padding: input.touchMode ? [10 * zoom, 14 * zoom, 10 * zoom, 0] : 4 * zoom });
  // (a height the page's tracker is given, the lab's canary's, is the drawn one's too)
  const height = parseFloat(root.style.height);
  d.root.style({ height: height ? height / uiScales[d.root.scaled] : 'auto' });
  if (place === 'beside') d.root.style({ inset: besideAt(zoom) });
  // (afloat beside the panels: as far from the right as the page placed it)
  if (place === 'afloat') d.root.style({ inset: [12, parseFloat(root.style.right) || 12, 'auto', 'auto'] });
}

/** The tracker drawn by the engine from now on, the page's own out of sight. */
export function initTrainingPanel(): void {
  const root = document.querySelector<HTMLElement>('#training')!;
  page = {
    root, title: root.querySelector<HTMLElement>('.tr-title')!, steps: root.querySelector<HTMLElement>('.tr-steps')!,
    finished: root.querySelector<HTMLElement>('.tr-finished')!, skip: root.querySelector<HTMLButtonElement>('.tr-skip')!,
  };
  root.classList.toggle('kit-mirror', true);
  onFrame(follow);
}
