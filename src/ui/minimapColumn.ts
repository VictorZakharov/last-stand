// The minimap's column drawn by the engine (ui/kit; #973): in the top right corner, the place's name over the
// minimap, a run's objectives and its unbanked spoils under it, and the training's tracker under them
// (`trainingPanel.ts`). It was `#minimap-wrap`, styled by `_hud.scss` and `_responsive.scss` in px of the HUD's
// reference layout. The page's elements stay, out of sight (`.kit-mirror`): `hud.ts` writes them as before (the name,
// the objective, the spoils' counts) and draws the minimap into its canvas, and the panels here follow them each
// frame, shown as the page's own rules show them (the lobby's, a duel's, the watching bar's). On a short screen (a
// phone held sideways) the minimap is smaller at the corner, a thin line round it, with no name or objectives; on a
// shorter one the column is 0.85 of its size.
import { Panel, onFrame } from './kit/panel';
import { standIn } from './kit/press';
import { input } from '../core/input';
import { measure, type TextStyle } from './overlay/paint';
import { MinimapGpu } from './minimapGpu';
import { lobbyMirrorShown as shows } from './kit/shownOnPage';
import { childrenKept, hasKept, readKept, wordsKept } from './domCache';
import { holdLayout } from '../engine/ui';
import { uiScales } from './scale';
import { G } from '../state';
import { tunable } from '../core/tuning';
import { BEZEL_BAND, BEZEL_BOX, BEZEL_DISK, BEZEL_OVER, bezelAt } from './minimapBezel';
import { followZoomButtons, listenZoomWheel, makeZoomButtons, type ZoomButtons } from './minimapZoomButtons';
import { barInBag } from './menus';
import { minimapAside, roomBesideBag } from './minimapAside';

const INK = '#e6dcc8';
const INK_DIM = '#9a8f7c';
const HIGHLIGHT = '#f0c860';
const FRAME = '#a07c46';
/** the minimap's bezel under its sculpted one (`minimapBezel.ts`: the bottom bar's gold and iron, shown once its
 *  worker has made it), its dark ring and its drop (`box-shadow: 0 0 0 2px #000, ..., 0 6px 14px rgba(0,0,0,.8)`),
 *  its well (`background`) and the shade inside its rim (`inset 0 0 20px #000`) */
const BEZEL = '#2a2420';
const WELL = 'rgba(10,10,12,.55)';
const RIM_SHADE = 20;
/** the picture painted at the canvas's own pixels (`own` 1) or the disk's (0, to compare) */
const MINIMAP_ART = tunable('minimapArt', { own: 1 });
/** the screens' heights (css px) the page's rules change it at: a short one's, and a shorter one's */
const SHORT_PX = 520;
const SHORTER_PX = 340;

const TITLE: TextStyle = { face: 'display', size: 16, color: '#f0e2c0', shadows: [{ x: 0, y: 2, blur: 4, color: '#000' }] };
const OBJ_TITLE: TextStyle = { face: 'display', size: 16, color: '#8fa8ff', shadows: [{ x: 0, y: 1, blur: 3, color: '#000' }] };
const OBJ_TEXT: TextStyle = { face: 'body', size: 14, color: INK, shadows: [{ x: 0, y: 1, blur: 2, color: '#000' }] };
const SP_TITLE: TextStyle = { face: 'body', size: 13, color: INK_DIM, upper: true, spacing: 1 };
const SP_COUNT: TextStyle = { ...SP_TITLE, size: 15, weight: 700, color: HIGHLIGHT };
/** a rarity's count in the spoils' list (its colour the rarity's) */
const SP_CHIP: TextStyle = { face: 'body', size: 13, weight: 500, color: INK, shadows: [{ x: 0, y: 1, blur: 2, color: '#000' }] };

/** The column as a size of screen has it: its zoom, width, the minimap's size and edge, and what shows. */
interface Fit {
  zoom: number;
  room: number;
  disk: number;
  bezel: number;
  bezelColour: string;
  ring: boolean;
  /** the bar's sculpted bezel laid over it (a short screen keeps its thin line, for the map's room) */
  sculpted: boolean;
  drop: { blur: number; y: number; color: string };
  /** the name and the objectives shown */
  told: boolean;
  /** the column's items at its right edge, not its middle */
  atEdge: boolean;
}

const DESKTOP: Fit = {
  zoom: 1, room: 212, disk: BEZEL_DISK, bezel: BEZEL_BAND, bezelColour: BEZEL, ring: true, sculpted: true,
  drop: { blur: 14, y: 6, color: 'rgba(0,0,0,.8)' }, told: true, atEdge: false,
};
const SHORT: Fit = {
  zoom: 1, room: 180, disk: 144, bezel: 1, bezelColour: 'rgba(160,124,70,.85)', ring: false, sculpted: false,
  drop: { blur: 8, y: 2, color: 'rgba(0,0,0,.6)' }, told: false, atEdge: true,
};

/** how far the column stands in from the window's top and right edges (px of the HUD's layout, at its zoom) */
const EDGE = { top: 8, right: 12 };

/** The fit for the screen as it is now. */
function fitNow(): Fit {
  if (innerHeight <= SHORTER_PX) return { ...SHORT, zoom: 0.85, room: 153 };
  return innerHeight <= SHORT_PX ? SHORT : DESKTOP;
}

/** The column drawn: its panels, the page's elements they follow, the fit it was built for. */
interface Column {
  fit: Fit;
  root: Panel;
  title: Panel;
  ring: Panel;
  disk: Panel;
  map: Panel;
  /** the sculpted bezel over the disk */
  cover: Panel;
  /** the zoom's + and - in the corners at the round's foot */
  zoom: ZoomButtons;
  gpu: MinimapGpu;
  objectives: Panel;
  objText: Panel;
  objBox: Panel;
  spoils: Panel;
  spCount: Counter;
  spList: Panel;
  chips: Counter[];
  /** the panel the training's tracker stands in, under the spoils */
  below: Panel;
  /** how far in from the window's right edge it stands now (px of the HUD), beside the bag's panel or not */
  right: number;
}

let column: Column | null = null;
/** the page's elements followed */
let page: {
  wrap: HTMLElement; title: HTMLElement; canvas: HTMLCanvasElement; objectives: HTMLElement; objLine: HTMLElement;
  objTextEl: HTMLElement | null; spoils: HTMLElement; spCount: HTMLElement; spList: HTMLElement;
} | null = null;

/** The column's panels the training's tracker stands in: its root, and the room under the spoils (none before the
 *  column is drawn); its title's too, for the lab. */
export const minimapColumnPanels = (): { root: Panel; below: Panel; title: Panel } | null =>
  column ? { root: column.root, below: column.below, title: column.title } : null;

/** The column built for `fit`. */
function build(fit: Fit): Column {
  const z = fit.zoom;
  const root = new Panel(null, {
    position: 'absolute', inset: [EDGE.top * z, EDGE.right * z, 'auto', 'auto'], width: fit.room * z,
    direction: 'column',
    alignItems: fit.atEdge ? 'end' : 'center',
  }, {}, 'hud');
  // (hidden while the bag is open and shown as it shuts, a dozen times a visit: its minimap and the tracker's lines
  // keep their places in the atlas meanwhile, or the frame the bag shuts in painted and sent them all again, ten
  // pictures and 2 to 3 ms of it, `lab bagopen`)
  root.paintedUnshown(true);
  const title = new Panel(root, { margin: [0, 0, 2 * z, 0] });
  // (its dark ring round the bezel laid out as if it weren't there, as CSS's box-shadow was)
  const ringWidth = fit.ring ? 2 * z : 0;
  const ring = new Panel(root, { border: ringWidth, margin: ringWidth ? -ringWidth : 0 }, {
    border: '#000', radius: fit.disk * z / 2 + ringWidth, shadow: fit.drop,
  });
  const disk = new Panel(ring, { width: fit.disk * z, height: fit.disk * z, border: fit.bezel * z }, {
    fill: WELL, border: fit.bezelColour, radius: fit.disk * z / 2,
  });
  const inner = (fit.disk - 2 * fit.bezel) * z;
  const map = new Panel(disk, { width: inner, height: inner, overflow: 'hidden' }, { radius: inner / 2 });
  const gpu = new MinimapGpu(map);
  // (over the disk and a little past it, the jewel and the leaves at its foot standing over its edge)
  const cover = new Panel(ring, {
    position: 'absolute', inset: [-BEZEL_OVER * z, 'auto', 'auto', -BEZEL_OVER * z], width: BEZEL_BOX * z,
    height: BEZEL_BOX * z,
  });
  const zoom = makeZoomButtons(ring);
  const objectives = new Panel(root, {
    alignSelf: 'stretch', margin: [12 * z, 0, 0, 0], padding: [0, 0, 0, 8 * z], direction: 'column',
  });
  // (a text's words are drawn across its box: stretched across the column they stretched with it)
  new Panel(objectives, { alignSelf: 'start' }).say('Objectives', zoomed(OBJ_TITLE, z));
  const objLine = new Panel(objectives, { direction: 'row', alignItems: 'center', gap: 6 * z });
  const objBox = new Panel(objLine, { width: 10 * z, height: 10 * z, border: 1 * z, shrink: 0 }, { border: INK_DIM });
  const objText = new Panel(objLine);
  const spoils = new Panel(root, {
    alignSelf: 'stretch', margin: [10 * z, 0, 0, 0], padding: [6 * z, 8 * z], border: [0, 0, 0, 2 * z],
    direction: 'column',
  }, { fill: 'rgba(0,0,0,.45)', border: FRAME });
  const spTitle = new Panel(spoils, { direction: 'row', alignItems: 'baseline' });
  new Panel(spTitle).say('Unbanked spoils ', zoomed(SP_TITLE, z));
  const spCount = new Counter(spTitle);
  const spList = new Panel(spoils, {
    direction: 'row', wrap: true, gap: [10 * z, 2 * z], maxHeight: 170 * z, overflow: 'hidden',
  });
  const below = new Panel(root, { alignSelf: 'stretch', direction: 'column', alignItems: 'end' });
  return {
    fit, root, title, ring, disk, map, cover, zoom, gpu, objectives, objText, objBox, spoils, spCount, spList, chips: [], below,
    right: EDGE.right * z,
  };
}

/** The column's width with its margin from the window's edge, as the screen fits it now (css px). */
function widthNow(): number {
  const fit = fitNow();
  return (fit.room + EDGE.right) * fit.zoom * (uiScales.hud || 1);
}

/** Whether the column stands beside the bag's open panel (minimapAside.ts): the bag open on a desktop and room
 *  for it there. */
// Village visibility is decided before syncPractice writes #hud.bag. Read the open
// panel itself here, or both map and checklist vanish on the first frame of I.
export const minimapBesideBag = (): boolean => roomBesideBag(widthNow(), barInBag());

/** The column placed across the window: at its corner, beside the bag's open panel or gliding between. */
function placeAcross(c: Column, shown: boolean): void {
  const z = c.fit.zoom;
  const right = EDGE.right * z + minimapAside(widthNow(), shown);
  if (Math.abs(right - c.right) < 0.25) return;
  c.right = right;
  c.root.style({ inset: [EDGE.top * z, right, 'auto', 'auto'] });
}

/** The column's share of its size now (0.85 on the shortest screens, as CSS's `zoom` had it). */
export const minimapZoom = (): number => fitNow().zoom;

/** Side of the map's picture in HUD units. Its native canvas caps the pixels drawn even
 *  when the ring grows on a larger display. The loading screen needs the same scale. */
export function minimapSide(canvas: HTMLCanvasElement, fit = fitNow()): number {
  const inner = (fit.disk - 2 * fit.bezel) * fit.zoom;
  const own = canvas.width / (G.renderer.getPixelRatio() * uiScales.hud);
  return MINIMAP_ART.own > 0 ? Math.min(inner, own) : inner;
}

/** `style` at `zoom` of its size (the shorter screen's column, and the training's tracker in it). */
export function zoomed(style: TextStyle, zoom: number): TextStyle {
  if (zoom === 1) return style;
  const shadows = style.shadows?.map((s) => ({ ...s, x: s.x * zoom, y: s.y * zoom, blur: s.blur * zoom }));
  return { ...style, size: style.size * zoom, spacing: (style.spacing ?? 0) * zoom, shadows };
}

/** Reuse each digit's pooled atlas slot. A rarity name stays painted when its count changes. */
class Counter {
  readonly root: Panel;
  private readonly parts: Panel[] = [];
  private text = '';
  private color = '';

  constructor(parent: Panel) {
    this.root = new Panel(parent, { direction: 'row', alignItems: 'baseline', shrink: 0 });
  }

  say(text: string, style: TextStyle): void {
    if (text === this.text && this.color === style.color) return;
    this.text = text;
    this.color = style.color;
    const space = text.indexOf(' ');
    const count = space < 0 ? text.length : space + 1;
    while (this.parts.length > count) this.parts.pop()!.remove();
    while (this.parts.length < count) this.parts.push(new Panel(this.root, { shrink: 0 }));
    for (let i = 0; i < count; i++) this.parts[i].say(i === space ? text.slice(i) : text[i], style);
  }
}

/** The spoils' list as the page has it: each rarity's count and colour. */
function chipsOf(list: HTMLElement): { text: string; color: string }[] {
  // (read again only after a write in the list, #1568)
  return readKept(list, 'chips', () => [...list.children].map((chip) => ({
    text: chip.textContent ?? '', color: (chip as HTMLElement).style.color || INK,
  })));
}

/** The spoils' chips brought up to the page's. */
function followChips(c: Column): void {
  const list = page!.spList;
  if (childrenKept(list).length === 0 && c.chips.length === 0) return;
  const chips = chipsOf(list);
  const z = c.fit.zoom;
  while (c.chips.length > chips.length) c.chips.pop()!.root.remove();
  while (c.chips.length < chips.length) c.chips.push(new Counter(c.spList));
  chips.forEach((chip, at) => c.chips[at].say(chip.text, zoomed({ ...SP_CHIP, color: chip.color }, z)));
}

/** The sculpted bezel laid over the disk once its worker has made it at the screen's pixels: whether it lies there. */
function followBezel(c: Column): boolean {
  const z = c.fit.zoom;
  const ratio = G.renderer.getPixelRatio() * uiScales.hud * z;
  const made = c.fit.sculpted ? bezelAt(ratio) : null;
  c.cover.show(made !== null && shows(page!.canvas));
  if (!made) return false;
  const side = BEZEL_BOX * z;
  c.cover.picture(`mm-bezel|${made.width}`, side, side, (g) => g.drawImage(made, 0, 0, side, side));
  return true;
}

/** The column brought up to the page's elements: shown as they show, saying what they say. */
function follow(): void {
  if (!page) return;
  const fit = fitNow();
  if (column && (column.fit.zoom !== fit.zoom || column.fit.disk !== fit.disk)) {
    column.gpu.dispose();
    column.root.remove();
    column = null;
  }
  if (!column) {
    column = build(fit);
    standIn(page.canvas, column.disk);
    standIn(page.wrap, column.root);
    standIn(page.spoils, column.spoils);
  }
  const c = column;
  const z = fit.zoom;
  const shown = shows(page.wrap);
  c.root.show(shown);
  placeAcross(c, shown);
  if (!shown) {
    c.gpu.hide();
    return;
  }
  c.title.show(fit.told && shows(page.title));
  const title = wordsKept(page.title);
  // A visiting player's map names the owner, whose tag can be sixteen wide letters.
  const width = measure(title, TITLE).w;
  c.title.say(title, zoomed(TITLE, width > fit.room ? z * fit.room / width : z));
  // (its box as last laid out: asked as the frame's panels follow their elements, every one after it was laid out
  // again first, the whole tree, once more a frame)
  const inner = holdLayout(() => c.map.rect());
  if (inner && shows(page.canvas)) {
    const w = fit.disk - 2 * fit.bezel;
    const side = minimapSide(page.canvas, fit);
    const rim = RIM_SHADE * side / (w * z);
    c.gpu.update(c.map, w * z, side, rim);
  } else {
    c.gpu.hide();
  }
  c.ring.show(shows(page.canvas));
  const sculpted = followBezel(c);
  followZoomButtons(c.zoom, { shown: shows(page.canvas), disk: fit.disk * z, sculpted, z, touch: input.touchMode });
  // (on touch a finger held on it pings there, ui/ping.ts: it takes the pointer then, never the world's)
  c.disk.look({ hits: input.touchMode });
  c.objectives.show(fit.told && shows(page.objectives));
  c.objText.say(page.objTextEl ? wordsKept(page.objTextEl) : '', zoomed(OBJ_TEXT, z));
  c.objBox.look({ fill: hasKept(page.objLine, 'done') ? HIGHLIGHT : 'transparent' });
  c.spoils.show(shows(page.spoils));
  c.spCount.say(wordsKept(page.spCount) || '0', zoomed(SP_COUNT, z));
  followChips(c);
}

/** The column drawn by the engine from now on, the page's own out of sight. */
export function initMinimapColumn(): void {
  const wrap = document.querySelector<HTMLElement>('#minimap-wrap')!;
  const q = <T extends Element = HTMLElement>(selector: string) => wrap.querySelector<T>(selector)!;
  const objLine = q('.obj-line');
  page = {
    wrap, title: q('.mm-title'), canvas: q<HTMLCanvasElement>('#minimap'), objectives: q('.objectives'),
    objLine, objTextEl: objLine.querySelector<HTMLElement>('.obj-text'),
    spoils: q('#spoils'), spCount: q('.sp-count'), spList: q('.sp-list'),
  };
  // (the column whole, as the lab reads it and the pause button stands beside it; the tracker is out of sight on its
  // own, as it leaves the column with the bag open)
  for (const el of [wrap, page.title, page.canvas, page.objectives, page.spoils]) el.classList.toggle('kit-mirror', true);
  onFrame(follow);
  follow();
  listenZoomWheel(overRound);
}

/** Whether (x, y) of the page (css px) lies on the minimap's round as the engine draws it. */
function overRound(x: number, y: number): boolean {
  const box = minimapDrawn()?.box;
  if (!box || box.w < 1) return false;
  return Math.hypot(x - box.x - box.w / 2, y - box.y - box.h / 2) <= box.w / 2;
}

/** The minimap's box as drawn (css px), its bezel inside it, if it's shown (the pings place a finger's spot on it),
 *  and how far down the objectives and spoils under it reach (what's held at the screen's edge keeps clear of them). */
export function minimapDrawn(): { box: { x: number; y: number; w: number; h: number }; bezel: number; foot: number } | null {
  const c = column;
  const box = c?.disk.rect();
  if (!c || !box || !c.root.seen) return null;
  let foot = box.y + box.h;
  for (const under of [c.objectives, c.spoils]) {
    const told = under.seen ? under.rect() : null;
    if (told && told.h > 1) foot = Math.max(foot, told.y + told.h);
  }
  return { box, bezel: box.w * c.fit.bezel / c.fit.disk, foot };
}
