// Where the talk's screen stands its parts, in px of the lobby's scale: the margins, the questions' column down its
// right, the order button under it, and each banner over what it offers in the room (game/talkCam.ts `pinnedAt`).
import { pinnedAt, sinceLanding, talkFollows, talkNearer } from '../../../game/talkCam';
import { lerp } from '../../../util';
import { SHORT, TOUCH } from '../../controlsSheet';
import { safeInsets } from '../../kit/safeArea';
import { easeOut } from '../../kit/motion';
import { runsOnTheClock } from '../../kit/sheetDirty';
import { uiScales } from '../../scale';
import { FOOT } from './talkArt';

export const wide = (): number => innerWidth / uiScales.ui;
export const tall = (): number => innerHeight / uiScales.ui;
/** an upright screen: the room over the words, everything in one column under it */
export const stacked = (): boolean => innerHeight > innerWidth;

/** The clear margin at each side: past a phone's cutout. */
export function margins(): { left: number; right: number; bottom: number } {
  const least = SHORT() ? 24 : stacked() ? 26 : 38, inset = safeInsets(), by = uiScales.ui;
  return { left: Math.max(least, inset.left / by + 12), right: Math.max(least, inset.right / by + 12),
    bottom: (SHORT() ? 16 : 28) + inset.bottom / by };
}
/** How wide the questions and the order button are. */
export const rail = (): number => (stacked() ? wide() - margins().left - margins().right : Math.min(wide() * 0.27, 350));
export const railTop = (): number => (SHORT() ? 58 : 92);
/** What's pressed is at least a finger tall on touch. */
export const pressable = (least: number): number => (TOUCH() ? Math.max(least, 36 / uiScales.ui) : least);
export const orderHigh = (): number => pressable(SHORT() ? 50 : 62);

/** a banner's height: its name alone, or over what it gives */
const HIGH = { name: 40, both: 60 };
const GAP = 8;
/** how far down one is moved to clear the questions' foot (px) */
const NUDGE = 62;
/** how near its end a banner's point may come (px) */
const TIP = 32;
/** what the letters of a name and of a note come to across (px), and what's round them */
const LETTER = { name: 11, note: 7.6, round: 50 };
/** where the banners stand with nothing in the room to be pinned to: a row, this share of the way down */
const ROW = 0.8;

/** a banner's box, and how far along it its point is */
interface Pin { x: number; y: number; w: number; h: number; tip: number }

function sized(pin: HTMLElement): Pin {
  const letters = (at: string): number => pin.querySelector(at)?.textContent?.length ?? 0;
  const note = letters('.note');
  const w = Math.max((letters('.nm') || letters('.tx')) * LETTER.name, note * LETTER.note, 100) + LETTER.round;
  return { x: 0, y: 0, w, h: (note ? HIGH.both : HIGH.name) + FOOT, tip: w / 2 };
}

/** Every banner's place: its point on what it offers, or in a row as he's brought nearer and that leaves the picture. */
function places(pins: HTMLElement[]): Pin[] {
  const pinned = placed(pins, (offer) => pinnedAt(offer)), near = talkNearer();
  if (!near) return pinned;
  const row = placed(pins, () => null);
  return pinned.map((pin, i) => ({ ...pin, x: lerp(pin.x, row[i].x, near), y: lerp(pin.y, row[i].y, near),
    tip: lerp(pin.tip, row[i].tip, near) }));
}

/** Each banner with its point `at` its place, or in the row where that's none: held on the screen clear of the
 *  questions, and none over another. */
function placed(pins: HTMLElement[], pointAt: typeof pinnedAt): Pin[] {
  const { left } = margins(), right = wide() - rail() - margins().right - 16;
  const all = pins.map(sized);
  const points: (number | null)[] = [];
  let row = left;
  all.forEach((pin, i) => {
    const at = pointAt(pins[i].dataset.offer!);
    points.push(at && at.x / uiScales.ui);
    pin.x = at ? at.x / uiScales.ui - pin.w / 2 : row;
    pin.y = (at ? at.y / uiScales.ui : tall() * ROW) - pin.h;
    row += pin.w + GAP;
    // (over the bar the questions end, and a banner may stand under them)
    const foot = railTop() + railHigh + GAP;
    if (at && pin.x + pin.w > right && pin.y > foot - NUDGE) pin.y = Math.max(pin.y, foot);
    const under = pin.y >= foot;
    pin.x = Math.max(left, Math.min((under ? wide() - margins().right : right) - pin.w, pin.x));
    pin.y = Math.max(railTop(), Math.min(tall() - 150, pin.y));
  });
  const across = [...all].sort((a, b) => a.x - b.x);
  for (let i = 1; i < across.length; i++) {
    for (const before of across.slice(0, i)) {
      const pin = across[i];
      if (Math.abs(before.y - pin.y) < Math.max(before.h, pin.h) && pin.x < before.x + before.w + GAP) {
        // (moved apart, their points kept on what they're for, as far as the screen lets them; else one over the other)
        const lap = before.x + before.w + GAP - pin.x;
        if (i === 1 || before === across[i - 1]) {
          const back = Math.min(lap, Math.max(0, before.x - (i > 1 ? across[i - 2].x + across[i - 2].w + GAP : left)));
          before.x -= back;
          if (lap > back) pin.x += lap - back;
        }
        if (pin.x + pin.w > wide() - margins().right) pin.y = before.y - pin.h - GAP;
      }
    }
  }
  all.forEach((pin, i) => {
    const at = points[i];
    if (at !== null) pin.tip = Math.max(TIP, Math.min(pin.w - TIP, Math.round(at - pin.x)));
  });
  return all;
}

/** A phone held sideways has the × alone for its way out: Leave under the questions stood where the banners do. */
export const leaveLeftOut = (): boolean => SHORT() && TOUCH();

/** how tall the questions stand, by how many there are (set as they're laid out) */
let railHigh = 0;
export const rowHigh = (): number => pressable(SHORT() ? 38 : 50);
export function railStands(rows: number): void { railHigh = 34 + rows * rowHigh(); }

/** how long what can be picked takes to fade in (s) */
const FADE = 0.35;
/** What can be picked fades in once the camera has come to him (from the owner), and not before: how much of it shows.
 *  (Read off the camera, not a rule's `enters`: the kit plays that the first time a window is built and never again.) */
export function choicesIn(): number {
  const share = Math.min(1, sinceLanding() / FADE);
  if (share < 1) runsOnTheClock();
  return easeOut(share);
}

const tips = new WeakMap<Element, number>();
/** Where along banner `element` its point is, as last placed. */
export const tipOf = (element: Element): number | undefined => tips.get(element);

/** Banner `element`'s box now: it keeps on what it's pinned to as the camera follows him about his room. */
export function bannerPlace(element: Element): { width: number; height: number; inset: [number, 'auto', 'auto', number] } {
  if (talkFollows()) runsOnTheClock();
  const pins = [...element.parentElement!.children] as HTMLElement[];
  railStands(document.querySelectorAll('#talk .tk-chat .tk-reply').length - (leaveLeftOut() ? 1 : 0));
  const { x, y, w, h, tip } = places(pins)[pins.indexOf(element as HTMLElement)];
  tips.set(element, tip);
  return { width: w, height: h, inset: [y, 'auto', 'auto', x] };
}
