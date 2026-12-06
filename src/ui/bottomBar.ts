// The run's bottom bar drawn by the engine (ui/kit; #973): the health and the energy either side of the skill bar
// (`hotbarPanel.ts`), the warrior's Frenzy over it (`frenzyPips.ts`), in one row at the foot of the screen; on touch a
// column of the two bars beside the top left buttons, the Frenzy under them, no skill bar (the touch controls' own
// buttons are its). It was `#bottombar`, styled by `_hud.scss` and `_touch.scss`, in px of the HUD's reference
// layout (the touch controls' scale on touch). The page's `#bottombar` stays, out of sight (`.kit-mirror`): `hud.ts`
// writes it as before, and the panels here follow it each frame (its bars' widths, words and low health, whether it
// shows: the lobby's practice and the watching bar hide it by the page's own rules). A fill's width eases as the
// page's did (`transition`), and low health pulses. With the bag open on a desktop (`#hud.bag`, main's #1041) it's
// the bag's key bar: it stands in the room the bag's panel leaves, its bars narrowed to leave the keys room, a chevron
// beside the keys opens the skill book over them (`bagBook.ts`), and its slots take the clicks and drags the loadout's
// own key bar takes (`loadoutEditor.ts` listens on the page's `#hotbar`; `kit/forward.ts` tells it). Its look, the
// sculpted orbs, rails and slot frames: `docs/agents/ui-bar.md`. Its parts: a bar (`barMeter.ts`), the chevron
// (`barToggle.ts`), the room the bag leaves it and its bars' widths (`barRoom.ts`).
import { Panel, onFrame, type Scaled } from './kit/panel';
import { standIn } from './kit/press';
import { forwards } from './kit/forward';
import { HIGHLIGHT, alpha } from './kit/theme';
import { bagBookHeight, barTopIs, drawBagBook } from './bagBook';
import { input } from '../core/input';
import { uiScales } from './scale';
import { holdLayout } from '../engine/ui';
import {
  HOTBAR_HEIGHT, followHotbar, groundsShown, hotbarWidth, makeHotbar, slotsOnGround, type Hotbar,
} from './hotbarPanel';
import { FRENZY_BLEED, frenzyKey, frenzyOf, frenzySize, paintFrenzy } from './frenzyPips';
import { shownOnPage } from './kit/shownOnPage';
import { cachedId } from './domCache';
import { ORB, ORB_FOOT, ORB_SPHERE } from './barPieces.ts';
import { piecesAhead } from './barPiecesAhead';
import { SculptedPictures } from './barSculptArt';
import { kitFrame, paintWhole } from './kit/kitCounts';
import {
  DESKTOP, KEYS_OVER, NARROW, TOGGLE, TOUCH, followBar, makeBar, orbCentred, sideWide, type BarFit,
  type Centred, type DrawnBar,
} from './barMeter';
import { followToggle, makeToggle, type Toggle } from './barToggle';
import { BAR_ASIDE, barWidth, besideBag, inBag, roomNow, touchBarWidth } from './barRoom';
import { statusRowOver } from './statusRowAt';
import { BAR_ORNAMENTS } from './barPlants';

export { BAR_ORNAMENTS } from './barPlants';
export type { Centred } from './barMeter';

/** the row's foot over the window's (px of the HUD): the orbs' fans reach 14 px below it */
const BAR_FOOT = 15;
/** a slot of the key bar as the book binds it: picked, dragged over, or a drag under way (`#hud.bag #hotbar .slot`) */
const PICKED = { border: HIGHLIGHT, shadow: { blur: 16, color: alpha(HIGHLIGHT, 0.7) } };
const DROPPABLE = { border: alpha(HIGHLIGHT, 0.55), shadow: { blur: 10, color: alpha(HIGHLIGHT, 0.25) } };

/** The health and the energy at one width, and the sculpted pictures in them. */
interface Pair {
  w: number;
  life: DrawnBar;
  energy: DrawnBar;
  pictures: SculptedPictures;
  /** how far off its ring the health's glass is laid (the lab's canary: `BAR_ORNAMENTS`) */
  glassOff: number;
}

/** The bottom bar drawn, for the desktop or for touch. */
interface Drawn {
  touch: boolean;
  root: Panel;
  /** the bars at every width they stand at here, by width: as the window leaves them, and beside the open bag
   *  (`follow`). All are kept made and painted, one shown: opening the bag changes which, and makes nothing. */
  pairs: Map<number, Pair>;
  /** the pair shown, and its bars */
  shown: Pair;
  life: DrawnBar;
  energy: DrawnBar;
  /** the bars' rooms in the row either side of the keys (the row itself on touch) */
  lifeAt: Panel;
  energyAt: Panel;
  hotbar: Hotbar | null;
  spacer: Panel | null;
  /** the chevron beside the keys with the bag open, and its beckoning glow (none on touch) */
  toggle: Toggle | null;
  /** the row of the bars and the keys, and the Frenzy's room over it */
  row: Panel;
  /** the keys' room over the row (none on touch) */
  over: Panel | null;
  frenzyAt: Panel;
  frenzy: Panel;
  /** the pips' picture over their box, reaching past it by their ring and glow */
  frenzyArt: Panel;
}

let drawn: Drawn | null = null;

/** a side's room in the desktop's row: its bars at every width stand in it, one shown */
const SIDE = { position: 'relative', direction: 'row', alignItems: 'center', shrink: 0 } as const;

/** The health and the energy made at `fit`, the health in `lifeAt` and the energy in `energyAt`, `between` run
 *  between the two (touch's makes what stands between them in its one column). `ahead`: made out of sight, its
 *  pictures painted over the frames after. */
function makePair(lifeAt: Panel, energyAt: Panel, fit: BarFit, touch: boolean, ahead: boolean,
  between?: () => void): Pair {
  const pictures = new SculptedPictures();
  pictures.ahead = ahead;
  const life = makeBar(lifeAt, true, fit, touch, pictures);
  between?.();
  const energy = makeBar(energyAt, false, fit, touch, pictures);
  // (the desktop's keep their pictures painted while another width's are shown, or the bar is out of sight)
  if (!touch) for (const bar of [life, energy]) bar.whole.paintedUnshown(true);
  return { w: fit.w, life, energy, pictures, glassOff: 0 };
}

/** A pair of the desktop's put out of the row, or back: out of it its pictures stay painted (`paintedUnshown`),
 *  so shown again it paints nothing. */
function parkPair(pair: Pair, parked: boolean): void {
  pair.life.whole.show(!parked);
  pair.energy.whole.show(!parked);
}

/** A pair's panels taken away. */
function removePair(pair: Pair): void {
  pair.life.whole.remove();
  pair.energy.whole.remove();
  pair.pictures.clear();
}

/** The page's bars stand for `pair`'s from now on. */
function standForBars(pair: Pair): void {
  for (const bar of [pair.life, pair.energy]) {
    const element = document.querySelector(`#bottombar .bar.${bar.life ? 'life' : 'energy'}`);
    if (element) standIn(element, bar.ring);
  }
}

/** `pair` is the one shown from now on, the one shown before parked. */
function showPair(d: Drawn, pair: Pair): void {
  if (d.shown === pair) return;
  if (!d.shown.life.whole.gone) parkPair(d.shown, true);
  parkPair(pair, false);
  d.shown = pair;
  d.life = pair.life;
  d.energy = pair.energy;
  standForBars(pair);
}

/** The desktop's bars kept at each of `widths` and no other: a width new to it made, parked, in the sides' rooms
 *  (its pictures painted over the frames after, out of sight), one no longer stood at taken away. */
function keepPairs(d: Drawn, widths: number[]): void {
  for (const w of widths) {
    if (d.pairs.has(w)) continue;
    const pair = makePair(d.lifeAt, d.energyAt, { ...DESKTOP, w }, false, true);
    parkPair(pair, true);
    d.pairs.set(w, pair);
  }
  for (const [w, pair] of d.pairs) {
    if (widths.includes(w)) continue;
    d.pairs.delete(w);
    removePair(pair);
  }
}

/** The bottom bar made for the desktop or for touch, standing for the page's `#bottombar`; its bars `w` wide (on
 *  the desktop the first of the widths it keeps: `keepPairs`). `ahead`: made out of sight. */
function make(touch: boolean, w: number, ahead: boolean): Drawn {
  const scaled: Scaled = touch ? 'touch' : 'hud';
  const fit = touch ? { ...TOUCH, w } : { ...DESKTOP, w };
  const root = new Panel(null, touch
    ? { position: 'absolute', direction: 'column', alignItems: 'stretch', gap: 4 }
    : { position: 'absolute', inset: ['auto', 0, BAR_FOOT, 0], direction: 'row', justify: 'center' }, {}, scaled);
  const row = touch ? root : new Panel(root, { position: 'relative', direction: 'row', alignItems: 'center' });
  const lifeAt = touch ? row : new Panel(row, SIDE);
  // (the skill bar's room in the row, as tall as it: it's laid over the row, drawn after both bars as the page's
  // z-index drew it over them)
  const spacer = touch ? null : new Panel(row, { height: HOTBAR_HEIGHT });
  // (the chevron's room after the keys; the chevron itself is made over it, after the energy's side)
  const toggleRoom = touch ? null : new Panel(row, { width: TOGGLE.width, height: 1, shrink: 0 });
  const energyAt = touch ? row : new Panel(row, SIDE);
  // (on touch the page's empty skill book's box stands between the bars, `.bb-above { display: contents }`: a second
  // gap of the column's between them, 5 px of the touch HUD where the kit's stood closer)
  const between = touch ? () => new Panel(row, { height: 0 }) : undefined;
  const pair = makePair(lifeAt, energyAt, fit, touch, ahead, between);
  const toggle = toggleRoom ? makeToggle(row, toggleRoom) : null;
  let hotbar: Hotbar | null = null;
  let over: Panel | null = null;
  if (!touch) {
    over = new Panel(row, { position: 'absolute', inset: 0, alignItems: 'center', justify: 'center' });
    hotbar = makeHotbar(over);
  }
  const frenzyAt = touch ? root : new Panel(row, {
    position: 'absolute', inset: ['auto', 0, '100%', 0], margin: [0, 0, 6, 0], justify: 'center',
  });
  const frenzy = new Panel(frenzyAt, touch ? { alignSelf: 'start' } : {});
  const frenzyArt = new Panel(frenzy, { position: 'absolute', inset: -FRENZY_BLEED });
  // (made ahead of its first show, its pictures painted out of sight: `follow`)
  root.paintedUnshown(true);
  const page = document.getElementById('bottombar');
  if (page) standIn(page, row);
  standForBars(pair);
  const pips = document.getElementById('frenzy');
  if (pips) standIn(pips, frenzy);
  const chevron = document.getElementById('bb-toggle');
  if (chevron && toggle) standIn(chevron, toggle.panel);
  return {
    touch, root, pairs: new Map([[w, pair]]), shown: pair, life: pair.life, energy: pair.energy, lifeAt, energyAt,
    hotbar, spacer, toggle, row, frenzyAt, frenzy, frenzyArt, over,
  };
}

const boundSlots = new WeakSet<Panel>();

/** A slot of the key bar shown as the book binds it: picked, dragged over, or ringed while a drag is under way. */
let hasBoundSlots = false;

function followBinding(bar: Hotbar, bag: boolean): void {
  if (!bag && !hasBoundSlots) return;
  const bc = document.body.classList;
  const dragging = bag && (bc.contains('lo-drag-book') || bc.contains('lo-drag-slot'));
  let any = false;
  for (const slot of bar.slots) {
    const looks = slot.page.classList;
    const lit = bag && (looks.contains('picking') || looks.contains('over'));
    const mark = lit ? PICKED : dragging ? DROPPABLE : null;
    if (mark) {
      boundSlots.add(slot.root);
      any = true;
      slot.root.look({ border: mark.border, shadow: mark.shadow });
    } else if (boundSlots.has(slot.root)) {
      boundSlots.delete(slot.root);
      slot.root.look({ border: '#000', shadow: undefined });
    }
  }
  hasBoundSlots = any;
}

/** The key bar's slots and chevron as the pointer finds them with the bag open (`kit/forward.ts`): the page's
 *  element under a point, told the pointer's events as the page's own slots were (none in a run or practice: there a
 *  slot shows its tip alone, its press the world's). */
const BAG_KEYS = {
  elementAt(x: number, y: number): Element | null {
    if (!drawn?.hotbar || drawn.touch || !inBag() || !drawn.root.seen) return null;
    for (const slot of drawn.hotbar.slots) {
      const box = slot.root.rect();
      if (box && x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h) return slot.page;
    }
    return null;
  },
  hovers(): void {
    // (a slot shows no hover of its own: its tip is the mouse's over it)
  },
};

/** The Frenzy brought up to the page's `#frenzy`: painted again as its stacks change. Its box is the pips' own (where
 *  the lab reads it, `#frenzy` drawn here), its picture reaching past it by its ring and glow in a panel over it:
 *  the box with the bleed read 7.7 px into the book over the bar. Its width, 0 while it isn't shown. */
function followFrenzy(panel: Panel, art: Panel, page: HTMLElement | null): number {
  const f = page ? frenzyOf(page) : null;
  panel.show(!!f?.shown);
  if (!f?.shown) return 0;
  const { w, h } = frenzySize(f);
  const bleed = FRENZY_BLEED;
  panel.style({ width: w, height: h });
  art.picture(frenzyKey(f), w + bleed * 2, h + bleed * 2, (c, scale) => paintFrenzy(c, f, scale), true);
  return w;
}

/** Whether the page shows its bottom bar now (the run's, the lobby's practice: not the lobby's, nor watching). */
function pageShows(page: HTMLElement): boolean {
  return shownOnPage(page);
}

/** whether the bar was shown as last followed */
let wasShown = false;

/** how often the bar out of sight is brought up to the page's (frames): what changed meanwhile (a skill bound, a
 *  value) is painted before it shows, a few pictures a frame */
const HIDDEN_EVERY = 20;
/** the other width the desktop's bars stand at (beside the bag while it's shut, the window's own while it's open),
 *  and for how many frames it has been that: its bars are made once it's been steady `AHEAD_AFTER` frames, so a
 *  window dragged to a new size makes the bars shown alone a frame */
const ahead = { w: 0, frames: 0 };
const AHEAD_AFTER = 6;

/** The widths the desktop's bars are kept at: `shown`, and `other` (0: none) once it's made or has been steady. */
function widthsKept(d: Drawn | null, shown: number, other: number): number[] {
  if (other !== ahead.w) {
    ahead.w = other;
    ahead.frames = 0;
  }
  ahead.frames++;
  if (!other || other === shown) return [shown];
  return d?.pairs.has(other) || ahead.frames > AHEAD_AFTER ? [shown, other] : [shown];
}

/** The bottom bar brought up to the page's each frame: made for the desktop or touch ahead of its first show, its
 *  pictures painted out of sight, and shown as the page's is. On the desktop its bars are kept at both widths they
 *  stand at, the window's own and beside the open bag, so neither its showing nor the bag's opening makes or
 *  paints anything: from play, a frame of 132 ms as it first showed, and the owner's aim of no more than 1 ms to
 *  show it (`lab barshow` counts what the bar's tick sends and paints in each such frame). */
function follow(): void {
  const page = cachedId('bottombar');
  if (!page) return;
  const touch = input.touchMode;
  piecesAhead(touch);
  const shows = pageShows(page);
  const bag = !touch && inBag();
  // (beside the bag's panel: as its key bar, or a run's own bar with the inventory open between waves, which lay
  // under the panel, its energy's orb and half its bar hidden)
  const aside = !touch && besideBag();
  // (boxes read as last laid out, like `minimapColumn.ts`: calling `rect()` / `bagRoom()` without `holdLayout` after
  // `Sheet(menu)` mutated panels triggered a full synchronous Rust Taffy layout in the middle of `beginFrame()`)
  const room = touch ? 0 : roomNow(aside);
  const plain = touch ? touchBarWidth() : barWidth(false, 0);
  const beside = !touch && (aside || room > 0) ? barWidth(true, room) : null;
  const wanted = aside && beside !== null ? beside : plain;
  // (a bar too narrow to draw is made at the least and left out of the row: the keys keep the middle)
  const bare = !touch && (wanted < NARROW.bare || BAR_ASIDE.orbsOff);
  const least = (w: number): number => (touch ? w : Math.max(w, NARROW.bare));
  const width = least(wanted);
  const late = BAR_ORNAMENTS.late;
  if (drawn && (drawn.touch !== touch || (touch && drawn.shown.w !== width) || (late && !shows))) {
    drawn.root.remove();
    drawn = null;
  }
  if (late && !shows) return;
  drawn ??= make(touch, width, !shows);
  const d = drawn;
  if (!touch) {
    const other = aside ? least(plain) : beside === null ? 0 : least(beside);
    keepPairs(d, widthsKept(d, width, late ? 0 : other));
    showPair(d, d.pairs.get(width)!);
  }
  for (const pair of d.pairs.values()) {
    pair.pictures.ahead = !shows || pair !== d.shown;
    // (a piece made since is shown in the frame it comes, the bar in sight or not)
    pair.pictures.follow();
  }
  d.root.show(shows && !BAR_ORNAMENTS.hidden);
  // (shown anew with something of it still to paint (a width made this frame, a piece just come): all of it in this
  // frame, or the bar stood in pieces as it came)
  if (shows && !wasShown && d.root.waitsPaint) paintWhole();
  wasShown = shows;
  if (!shows) {
    barTopIs(null);
    if (kitFrame() % HIDDEN_EVERY !== 0) return;
  }
  if (d.touch) {
    // (beside the top left buttons, 10 px in and 54 px a button there, 12 px down: css px, the bar's own scale aside)
    const k = uiScales.touch || 1;
    d.root.style({ inset: [12 / k, 'auto', 'auto', 10 / k + 54] });
  } else {
    // (with the bag open, in the middle of the room its panel leaves at the window's left)
    const right = aside ? (innerWidth - room) / (uiScales.hud || 1) : 0;
    d.root.style({ inset: ['auto', right, BAR_FOOT, 0] });
    d.lifeAt.show(!bare);
    d.energyAt.show(!bare);
  }
  for (const pair of d.pairs.values()) {
    followBar(pair.life);
    followBar(pair.energy);
    plantGlass(pair);
  }
  const bar = cachedId('hotbar');
  if (d.hotbar && d.spacer && bar) {
    followHotbar(d.hotbar, bar);
    groundsShown(d.hotbar, !BAR_ORNAMENTS.slotsBare);
    followBinding(d.hotbar, bag);
    d.spacer.style({ width: hotbarWidth(d.hotbar) - KEYS_OVER * 2 });
  }
  // (with the bars left out of the row the chevron's room is the row's end)
  if (d.toggle) followToggle(d.toggle, bag, bare ? 0 : sideWide(d.energy));
  // (the keys centred over their own room: the chevron after them takes its width less its overlap from the row)
  d.over?.style({ inset: [0, bag ? TOGGLE.width : 0, 0, 0] });
  const rowAt = d.touch || !shows ? null : holdLayout(() => d.row.rect());
  barTopIs(rowAt?.y ?? null);
  // (over the book with it open over the bar: main's `.bb-above` stacks the pips over it)
  const book = bag ? holdLayout(bagBookHeight) : 0;
  if (!d.touch) d.frenzyAt.style({ margin: [0, 0, 6 + (book > 0 ? book + 6 : 0), 0] });
  const pips = followFrenzy(d.frenzy, d.frenzyArt, cachedId('frenzy'));
  if (!rowAt || !d.hotbar) return;
  // (the status row over the health's side as it's drawn now: `statusRowAt.ts`)
  const reach = bare ? 0 : sideWide(d.shown.life) - KEYS_OVER;
  const frenzyAt = pips > 0 ? (hotbarWidth(d.hotbar) - pips) / 2 : Infinity;
  statusRowOver(rowAt.x, uiScales.hud || 1, { reach, frenzyAt });
}

/** How far each bar's fill is drawn now, a share of its well (the lab holds them to the page's), if it's drawn. */
export function drawnShares(): { life: number; energy: number } | null {
  if (!drawn?.root.seen) return null;
  const share = (bar: DrawnBar): number => {
    // (an orb alone: how high its liquid stands in its sphere)
    if (bar.orbsOnly) {
      const level = bar.level?.rect();
      const orb = bar.level?.parent?.rect();
      if (!level || !orb) return 0;
      const scale = orb.w / ORB;
      return level.h / scale / (ORB_SPHERE * 2);
    }
    const fill = bar.fillClip.rect();
    const whole = bar.well.rect();
    if (!fill || !whole) return 0;
    // (of what the orb leaves: `drawnWidth`)
    const tucked = bar.tucked * (whole.w / bar.inner.w);
    return fill.w > 0 ? (fill.w - tucked) / (whole.w - tucked) : 0;
  };
  return { life: share(drawn.life), energy: share(drawn.energy) };
}



/** The skill bar's slots, and how many have no ground under their face (the lab's check; none where there's no
 *  skill bar drawn: touch). */
export function barSlotsOnGround(): { slots: number; bare: number } | null {
  return drawn?.hotbar ? slotsOnGround(drawn.hotbar) : null;
}

/** The health's glass laid where the canary plants it, as the plant changes (a bar made again starts unplanted). */
function plantGlass(pair: Pair): void {
  if (pair.glassOff === BAR_ORNAMENTS.glassOff) return;
  pair.glassOff = BAR_ORNAMENTS.glassOff;
  pair.life.glass?.style({ inset: [ORB_FOOT, 'auto', 'auto', ORB_FOOT + pair.glassOff] });
}


/** Every ornament of the bar that stands on a middle, as laid out now: the orbs' glass in their rings (the lab's
 *  check; their forms' own middles are unit-tested, `tools/lab/test/barOrnaments.test.mjs`). */
export function barOrnaments(): Centred[] {
  if (!drawn) return [];
  return [...orbCentred(drawn.life), ...orbCentred(drawn.energy)];
}

/** The bar's tick and its root panel (none until it's made), for the lab's count of the bar's own work in a frame
 *  (`tools/lab/page/barWork.ts`). */
export { follow as barTick };
export const barRoot = (): Panel | null => drawn?.root ?? null;

/** The bottom bar drawn by the engine from now on, the page's kept out of sight. */
export function drawBottomBar(): void {
  document.getElementById('bottombar')?.classList.toggle('kit-mirror', true);
  onFrame(follow);
  // (a mouse's screen will show the orbs: their pieces made ahead, as the game loads)
  if (matchMedia('(pointer: fine)').matches) piecesAhead(false);
  forwards(BAG_KEYS);
  drawBagBook();
}
