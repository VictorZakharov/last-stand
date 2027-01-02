// The quest panel drawn by the engine (ui/kit; #973, #929): Hollis's hunt's card in the minimap's column, under the
// minimap and under whatever else stands there (the training's tracker), at every size of screen. Its header is the
// quest's title, wrapped inside the card, and an arrow that folds the card to that header alone and opens it again
// (`questTracker.ts` keeps the choice); the body is the count, the hint and the next step. It was only `#quest`,
// styled by `_quest.scss`: inside `#minimap-wrap`, which the kit keeps out of sight (`.kit-mirror`), so no player
// ever saw it while `lab quest` read its words off the page and passed; then drawn beside the minimap on a phone, its
// title ran past the card's edge (from play). The page's `#quest` stays, out of sight: `questTracker.ts` writes it
// as before (shown or hidden, its words, `found`, `folded`), and the panels here follow it each frame.
import { Panel, onFrame } from './kit/panel';
import { pressable, standIn } from './kit/press';
import { input } from '../core/input';
import { minimapColumnPanels, minimapZoom, zoomed } from './minimapColumn';
import type { Shadow, TextStyle } from './overlay/paint';
import { shownOnPage } from './kit/shownOnPage';
import { hasKept } from './domCache';
import { HUD_INSET } from './hudLook';
import { ACCENT, FRAME, HIGHLIGHT, INK } from './kit/theme';
import { G } from '../state';

const GOLD = '#ffc85a';
const SHADE: Shadow[] = [{ x: 0, y: 1, blur: 2, color: '#000' }];
const TITLE: TextStyle = { face: 'display', size: 13, weight: 700, line: 1.25, spacing: 0.26, color: GOLD, shadows: SHADE };
const COUNT: TextStyle = { face: 'body', size: 12, weight: 700, line: 1.4, color: '#e6dcc8', shadows: SHADE };
const HINT: TextStyle = { face: 'body', size: 12, italic: true, line: 1.35, color: '#b3a890', shadows: SHADE };
const NEXT: TextStyle = { face: 'body', size: 12, weight: 700, line: 1.35, color: GOLD, shadows: SHADE };
const ESCORT: TextStyle = { ...COUNT, size: 14, weight: 600, line: 1.22, color: INK };
const REWARD: TextStyle = { ...NEXT, size: 13, color: HIGHLIGHT };
const CONDITION: { color: string; fill: [string, string] }[] = [
  { color: '#ff9684', fill: ['#fc785d', '#a82c22'] },
  { color: '#ffd281', fill: ['#ffd071', '#b07221'] },
  { color: '#c1e7ad', fill: ['#a8df8a', '#478249'] },
];
const EDGE_FOUND = 'rgba(255,200,90,.9)';
/** the card's width (px of the HUD's layout): as the training's tracker beside it, and on a short screen the column's */
const WIDE = 250;
const WIDE_SHORT = 180;
/** the screen's height (css px) under which the column is a short screen's */
const SHORT_PX = 520;
/** the arrow's box (px of the HUD's layout): a finger's on touch */
const ARROW = 18;
const ARROW_TOUCH = 30;

/** A harness's holds (`lab quest --canary`): the drawn card hidden whatever the page says, and its title said on one
 *  line as before (a title running past the card's edge must fail it). */
export const QUEST_CARD = { hidden: false, titleOneLine: false };

/** The card drawn: its panels, and what it was built for. */
interface Drawn {
  short: boolean;
  zoom: number;
  touch: boolean;
  root: Panel;
  title: Panel;
  arrow: Panel;
  meter: Panel;
  health: Panel;
  hp: Panel;
  shownHealth: number;
  healthAt: number;
  body: Panel;
  count: Panel;
  hint: Panel;
  next: Panel;
  arrowKey: string;
}

let drawn: Drawn | null = null;
/** the arrow as the pointer has it: lit under the mouse or a finger */
let arrowLit = false;
let page: {
  root: HTMLElement; title: HTMLElement; count: HTMLElement; hint: HTMLElement; next: HTMLElement;
  fold: HTMLButtonElement;
} | null = null;

/** The arrow's chevron in a `side` px box: pointing up to fold the card, down to open it. */
function paintArrow(side: number, folded: boolean, lit: boolean) {
  return (c: CanvasRenderingContext2D): void => {
    const mid = side / 2;
    const reach = side * 0.22;
    const lift = folded ? -reach / 2 : reach / 2;
    c.strokeStyle = lit ? '#fff1c4' : GOLD;
    c.lineWidth = Math.max(1.5, side * 0.11);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(mid - reach, mid + lift);
    c.lineTo(mid, mid - lift);
    c.lineTo(mid + reach, mid + lift);
    c.stroke();
  };
}

/** The card built in the minimap's column, last in it (none before the column is drawn). */
function build(short: boolean, zoom: number, touch: boolean): Drawn | null {
  const column = minimapColumnPanels();
  if (!column || !page) return null;
  const z = zoom;
  const root = new Panel(column.below, {
    width: (short ? WIDE_SHORT : WIDE) * z, margin: [8 * z, short ? 0 : 6 * z, 0, 0], padding: [6 * z, 6 * z, 6 * z, 10 * z],
    border: z, direction: 'column',
  }, { ...HUD_INSET, radius: 6 * z }, 'hud');
  // (the title's own column grows into what the arrow leaves, and its words wrap inside it: a text's words are drawn
  // across its box, so on one line a long title ran past the card's edge)
  const header = new Panel(root, { direction: 'row', alignSelf: 'stretch', alignItems: 'start', gap: 4 * z });
  const titleColumn = new Panel(header, { direction: 'column', grow: 1, shrink: 1, padding: [2 * z, 0, 0, 0] });
  const title = new Panel(titleColumn, { alignSelf: 'stretch' });
  const side = (touch ? ARROW_TOUCH : ARROW) * z;
  const arrow = new Panel(header, { width: side, height: side, shrink: 0, margin: touch ? [-4 * z, -2 * z, 0, 0] : 0 });
  pressable({ panel: arrow, mirror: page.fold, shows: (state) => { arrowLit = state !== 'none'; } });
  // Keep the readout beside the bar. Folded, the number moves to the title
  // and the bar takes the whole width so damage stays visible either way.
  const meter = new Panel(root, {
    direction: 'row', alignItems: 'center', alignSelf: 'stretch', gap: 7 * z, margin: [3 * z, 4 * z, 2 * z, 0],
  });
  const track = new Panel(meter, {
    height: 10 * z, grow: 1, basis: 0, minWidth: 0, border: z, overflow: 'hidden', direction: 'row',
  }, { fill: '#251311', radius: 3 * z, border: FRAME });
  const health = new Panel(track, { alignSelf: 'stretch' }, { radius: 2 * z });
  // Losing a digit must not lengthen the track in the middle of a hit.
  const hp = new Panel(meter, { width: 71 * z, shrink: 0 });
  const body = new Panel(root, { direction: 'column', alignSelf: 'stretch', padding: [0, 4 * z, 0, 0] });
  // (its words wrapped inside the card as the hint's: said on one line, the Trials' step ran past its edge, cut)
  const count = new Panel(body, { alignSelf: 'stretch', margin: [2 * z, 0, 0, 0] });
  const hint = new Panel(body, { alignSelf: 'stretch', margin: [2 * z, 0, 0, 0] });
  const next = new Panel(body, { alignSelf: 'stretch', margin: [4 * z, 0, 0, 0] });
  standIn(page.root, root);
  return { short, zoom, touch, root, title, arrow, meter, health, hp, shownHealth: 1, healthAt: 0,
    body, count, hint, next, arrowKey: '' };
}

/** The card brought up to the page's `#quest`. */
function follow(): void {
  if (!page) return;
  const shown = !QUEST_CARD.hidden && !hasKept(page.root, 'hidden') && shownOnPage(page.root);
  const short = innerHeight <= SHORT_PX;
  const zoom = minimapZoom();
  const touch = input.touchMode;
  if (drawn && (drawn.short !== short || drawn.zoom !== zoom || drawn.touch !== touch || drawn.root.gone)) {
    drawn.root.remove();
    drawn = null;
  }
  if (!shown) {
    drawn?.root.show(false);
    return;
  }
  drawn ??= build(short, zoom, touch);
  const d = drawn;
  if (!d) return;
  // (last in the column: under the training's tracker, which is built as it's first shown)
  d.root.moveBefore(null);
  d.root.show(true);
  const folded = hasKept(page.root, 'folded');
  const title = folded ? page.root.dataset.short ?? 'Quest' : page.title.textContent ?? '';
  d.title.say(title, zoomed(TITLE, zoom), QUEST_CARD.titleOneLine ? null : 'left');
  const side = (touch ? ARROW_TOUCH : ARROW) * zoom;
  const lit = arrowLit;
  const arrowKey = `${side} ${folded} ${lit}`;
  if (arrowKey !== d.arrowKey) {
    d.arrowKey = arrowKey;
    d.arrow.picture(`quest-arrow ${arrowKey}`, side, side, paintArrow(side, folded, lit));
  }
  d.body.show(!folded);
  const hp = page.root.dataset.wagonHealth;
  d.meter.show(hp !== undefined);
  d.count.show(hp === undefined);
  if (hp !== undefined) {
    const target = Number(hp);
    const dt = Math.max(0, G.time - d.healthAt);
    d.shownHealth = Math.max(target, d.shownHealth - dt * 0.62);
    d.healthAt = G.time;
    const { color, fill } = CONDITION[target <= 0.25 ? 0 : target <= 0.5 ? 1 : 2];
    d.health.style({ width: `${d.shownHealth * 100}%` }).look({ fill });
    d.hp.show(!folded).say(page.count.textContent ?? '', zoomed({ ...COUNT, size: 13, color }, zoom), 'right');
  } else {
    d.shownHealth = 1;
    d.count.say(page.count.textContent ?? '', zoomed(COUNT, zoom), 'left');
  }
  d.hint.say(page.hint.textContent ?? '', zoomed(hp === undefined ? HINT : ESCORT, zoom), 'left');
  const next = page.next.textContent ?? '';
  d.next.show(next !== '');
  if (next) {
    if (hp !== undefined) d.next.say(next, zoomed(REWARD, zoom), 'left');
    else d.next.say(`▸ ${next}`, zoomed(NEXT, zoom), 'left');
  }
  d.root.look({ border: hp !== undefined ? ACCENT : hasKept(page.root, 'found') ? EDGE_FOUND : HUD_INSET.border });
}

/** The card drawn by the engine from now on, the page's own out of sight. */
export function initQuestPanel(): void {
  const root = document.querySelector<HTMLElement>('#quest')!;
  const part = <T extends HTMLElement = HTMLElement>(selector: string): T => root.querySelector<T>(selector)!;
  page = {
    root, title: part('.q-title'), count: part('.q-count'), hint: part('.q-hint'), next: part('.q-next'),
    fold: part<HTMLButtonElement>('.q-fold'),
  };
  root.classList.toggle('kit-mirror', true);
  onFrame(follow);
}

/** A part of the card as drawn: its box (css px), and its words' own width where it says one line (css px). */
export interface CardPart { name: string; box: { x: number; y: number; w: number; h: number } | null; words: number | null }

/** The card's box as drawn (css px), if it's shown: what a harness reads the screen in. */
export function questCardDrawn(): { x: number; y: number; w: number; h: number } | null {
  const d = drawn;
  if (!d || !d.root.seen) return null;
  return d.root.rect();
}

/** The card's parts as drawn, shown ones alone (a harness's: each must lie inside the card, its words inside it). */
export function questCardParts(scale: number): CardPart[] {
  const d = drawn;
  if (!d || !d.root.seen) return [];
  const parts: [string, Panel][] = [['title', d.title], ['arrow', d.arrow], ['meter', d.meter],
    ['count', d.hp.seen ? d.hp : d.count], ['hint', d.hint],
    ['next', d.next]];
  return parts.filter(([, panel]) => panel.seen).map(([name, panel]) => {
    const words = panel.wordsWide;
    return { name, box: panel.rect(), words: words === null ? null : words * scale };
  });
}
