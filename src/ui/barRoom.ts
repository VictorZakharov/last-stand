// The room the bottom bar's bars have (`bottomBar.ts`): the room the bag's panel leaves the bar with the bag open
// (known with it shut too, so the bars that stand beside it are made ahead), and a bar's width in the window, beside
// the bag and on touch.
import { holdLayout } from '../engine/ui';
import { bagRoom } from './bagBook';
import { uiScales } from './scale';
import { pageHotbarWidth } from './hotbarPanel';
import { kitFrame } from './kit/kitCounts';
import { DESKTOP, KEYS_OVER, NARROW, ORB_ROOM, TOUCH } from './barMeter';
import { BAR_ORNAMENTS } from './barPlants';

/** a bar's width with the bag open: its room's half less 273 (half the keys and the chevron, the
 *  scroll's reach past its orb: 7 less, the health's scroll ran 5 px off the window's left edge) and its
 *  orb's, at most 300 (`#hud.bag .bar`) */
const BAG_BAR = { most: 300, less: 273 };

/** Whether the bottom bar is the bag's key bar now (`#hud.bag`: the bag open on a desktop). */
export const inBag = (): boolean => !!document.getElementById('hud')?.classList.contains('bag');

/** what a harness holds (`lab ui --states gearBetween --canary`): `asideOff` leaves the bar in the window's
 *  middle with the bag open between waves, as it stood under the bag's panel; `orbsOff` leaves its orbs out, as
 *  a room too narrow for them does */
export const BAR_ASIDE = { asideOff: false, orbsOff: false };

/** Whether the bottom bar stands in the room the bag's panel leaves it: the bag's key bar (`inBag`), or a run's
 *  own bar with the inventory open between waves (`#hud.bag-beside`, game/gearBetweenWaves.ts), which keeps its
 *  keys as they are: no chevron, no book. */
export function besideBag(): boolean {
  const hud = document.getElementById('hud');
  if (!hud) return false;
  return hud.classList.contains('bag') || (hud.classList.contains('bag-beside') && !BAR_ASIDE.asideOff);
}

/** Whether the HUD is the lobby's (`#hud.lobby`): the bar beside the bag is then the bag's key bar, a chevron and
 *  the book's scroll at its keys' end; a run's own keeps its keys as they are. */
const inLobby = (): boolean => !!document.getElementById('hud')?.classList.contains('lobby');

/** A bar's width in a row `wide` css px across (px of the HUD): half of what the keys leave there, 300 at most. */
function rowBarWidth(wide: number): number {
  const scale = uiScales.hud || 1;
  // (the page's keys as they stand now: read off the drawn tray, a change of the keys (the yard's practice) remade the
  // bars once as the tray followed and again the frame after, 10 ms each with the CPU 4 times slower)
  const page = document.getElementById('hotbar');
  const keys = page ? pageHotbarWidth(page) - KEYS_OVER * 2 : 2 * BAG_BAR.less;
  const avail = (wide - 2 * NARROW.edge) / scale;
  return Math.floor(Math.min(DESKTOP.w, (avail - keys) / 2 - ORB_ROOM));
}

/** A desktop bar's width now (px of the HUD): half the row the keys leave in the window, 300 at most; with the
 *  bag open, the lobby's key bar's (its room's half less 300), or a run's own bar's between waves, half the row its
 *  keys leave in the room (by the key bar's rule, which keeps room for a chevron it hasn't got, a room 454 css px
 *  wide left its orbs out with 7 px to spare for them). Under `NARROW.bare` the bars and orbs aren't drawn
 *  (`follow`). */
export function barWidth(bag: boolean, room: number): number {
  if (!bag) return rowBarWidth(innerWidth);
  if (!inLobby()) return rowBarWidth(room);
  const scale = uiScales.hud || 1;
  return Math.round(Math.min(BAG_BAR.most, room / scale / 2 - BAG_BAR.less - ORB_ROOM));
}

/** The touch bars' width (px: `--touch-bar`). */
export function touchBarWidth(): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--touch-bar')) || TOUCH.w;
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
