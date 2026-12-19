// The room the bottom bar's bars have (`bottomBar.ts`): the room the bag's panel leaves the bar with the bag open
// (known with it shut too, so the bars that stand beside it are made ahead), and a bar's width in the window, beside
// the bag and on touch.
import { holdLayout } from '../engine/ui';
import { bagRoom } from './bagBook';
import { uiScales } from './scale';
import { slotsWide, USUAL_SLOTS } from './barPieces.ts';
import { pageHotbarWidth } from './hotbarPanel';
import { kitFrame } from './kit/kitCounts';
import { KEYS_OVER, NARROW, ORB_ROOM, TOGGLE, TOUCH } from './barMeter';
import { BAR_ORNAMENTS } from './barPlants';
import { cachedId } from './domCache';

/** Whether the bottom bar is the bag's key bar now (`#hud.bag`: the bag open on a desktop). */
export const inBag = (): boolean => !!cachedId('hud')?.classList.contains('bag');

/** what a harness holds (`lab ui --states gearBetween --canary`): `asideOff` leaves the bar in the window's
 *  middle with the bag open between waves, as it stood under the bag's panel; `orbsOff` leaves its orbs out;
 *  `fitOff` draws it at the HUD's scale in a row too narrow for it, as it was, its orbs left out there;
 *  `rowHeld` has a run's bar fitted to a row that many css px across (0: the window's, or the bag's room) */
export const BAR_ASIDE = { asideOff: false, orbsOff: false, fitOff: false, rowHeld: 0 };

/** the bar drawn smaller than the HUD where its row is too narrow: the fit's steps (a set of the bar's pieces is
 *  made a scale, `barPieceStore.ts`: a step a css px of a window's dragged edge would make hundreds), and the
 *  least it's drawn at, under which its orbs go instead and the keys keep the HUD's size */
const FIT = { step: 0.05, least: 0.5 };

/** Whether the bottom bar stands in the room the bag's panel leaves it: the bag's key bar (`inBag`), or a run's
 *  own bar with the inventory open between waves (`#hud.bag-beside`, game/gearBetweenWaves.ts), which keeps its
 *  keys as they are: no chevron, no book. */
export function besideBag(): boolean {
  const hud = cachedId('hud');
  if (!hud) return false;
  return hud.classList.contains('bag') || (hud.classList.contains('bag-beside') && !BAR_ASIDE.asideOff);
}

/** Fit the whole strip, including both sprays and the bag's chevron. Below the
 *  smallest readable scale the keys alone keep the HUD scale. */
export function barFit(bag: boolean, room: number): number {
  const page = cachedId('hotbar');
  const keys = (page ? pageHotbarWidth(page) : slotsWide(USUAL_SLOTS)) - KEYS_OVER * 2;
  const wide = BAR_ASIDE.rowHeld || (bag ? room : innerWidth);
  const required = keys + ORB_ROOM * 2 + (bag && inBag() ? TOGGLE.width : 0);
  const share = (wide - 2 * NARROW.edge) / ((uiScales.hud || 1) * required);
  if (BAR_ASIDE.fitOff || share >= 1) return 1;
  if (share < FIT.least) return 0; // keys only
  return Math.round(Math.floor(share / FIT.step) * FIT.step * 100) / 100;
}

/** The touch bars' width (px: `--touch-bar`). */
export function touchBarWidth(): number {
  const width = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--touch-bar')) || TOUCH.w;
  // The touch row shares this edge with the meters. At tablet scale the
  // village's Bag and Map can reach the numbers in a narrow window.
  if (document.body.classList.contains('village-row') && innerWidth < 900) {
    const row = document.getElementById('touch-village');
    if (row && !row.classList.contains('between-waves')) {
      const room = (row.getBoundingClientRect().left - 18) / (uiScales.touch || 1) - 54;
      return Math.min(width, Math.max(110, Math.floor(room)));
    }
  }
  return width;
}

/** the window the bag's room was last read for (its size and the lobby's scale; none with the bag shut), and how
 *  many frames more its panel's box is the window before's */
let roomFor = '';
let roomStaleFor = 0;
/** the bag's panel as last read with its layout settled: its width (css px) and the lobby's scale then */
const panelRead = { width: 0, ui: 0 };
/** the frames after a change of the window or the bag in which the panel's box is still as laid out before it */
const ROOM_SETTLES = 3;

/** the room as last worked out with the bag shut, whether the bag was open as it was last asked, and how often the
 *  panel's box is read again while it's shut (frames) */
let roomShut = 0;
let roomOpen = false;
const SHUT_EVERY = 30;

/** The room the bag's panel leaves the bar (css px), the bag `open` or shut: the panel's box as last laid out (the
 *  next note). In the frames after the window's size, the lobby's scale or the bag changes, that box is the window
 *  before's, so the room is the panel's last settled width at the scale it has now (its width is so many px of the
 *  lobby's layout): made for the old box's room, the bar was drawn a frame 15 px narrower and made again, 44% of
 *  its pixels elsewhere, on every change to full screen and back with the bag open and where a visit's first key
 *  was I (`lab barshow`; its canary reads the stale box, `BAR_ORNAMENTS.roomStale`). Shut, the panel is laid out
 *  all the same in the village (stowed beside the window), so its room is known ahead of the bag's opening, and the
 *  bars that stand in it are made and painted before they show (`follow`); where it isn't laid out (a fight), the
 *  room is its last width's, 0 while none was ever read. */
export function roomNow(open: boolean): number {
  // (asked by the bar and by the choice after a wave in one frame: read once, its settling counted a frame)
  const frame = kitFrame();
  if (asked.frame !== frame || asked.open !== open) asked = { frame, open, room: roomRead(open) };
  return asked.room;
}

/** the room as last read, the frame it was read in and for the bag open or shut */
let asked = { frame: -1, open: false, room: 0 };

/** The room read off the panel's box (`roomNow`'s note). */
function roomRead(open: boolean): number {
  const ui = uiScales.ui || 1;
  const now = `${innerWidth}x${innerHeight}@${ui}`;
  const changed = now !== roomFor || open !== roomOpen;
  if (changed) roomStaleFor = ROOM_SETTLES;
  roomFor = now;
  roomOpen = open;
  // (shut and settled, its box is read only now and then: a read a frame for a bar that may never show)
  if (!open && roomStaleFor === 0 && kitFrame() % SHUT_EVERY !== 0) return roomShut;
  const read = holdLayout(bagRoom);
  const foreseen = panelRead.width > 0 ? innerWidth - panelRead.width * ui / panelRead.ui : 0;
  let room = read;
  if (roomStaleFor > 0) {
    roomStaleFor--;
    const known = panelRead.width > 0 && !BAR_ORNAMENTS.roomStale;
    if (known) room = foreseen;
  } else if (read < innerWidth) {
    panelRead.width = innerWidth - read;
    panelRead.ui = ui;
  }
  if (!open && !(room < innerWidth)) room = foreseen;
  roomShut = room;
  return room;
}
