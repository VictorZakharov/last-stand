// Whether a page's element shows (`checkVisibility()`, its `display` and its ancestors'), asked again only as what
// decides it changes (#973). The kit's panels follow the page's elements kept out of sight, and each frame each one
// asked the browser whether its element showed: every ask after the page's own writes laid out its styles again, 2.6 s
// of a slowed CPU's wave 36 (`lab perf --wave 36 --throttle 4 --profile=frame`). An element's `display` is decided by
// its own attributes and its ancestors' (a class, a style, `hidden`) and by the window's size (a media query), so the
// answer is kept until a mutation observer sees one of those attributes change, the window resized, or
// `REFRESH_FRAMES` frames went by (a rule met another way: a sibling's class, a stylesheet added).
//
// A mirror can be put away for the kit alone (`putAway`, the class `kit-away`): no rule of the page's reads the
// class, so setting it styles nothing again, where hiding a mirror by its `display` styled and laid out everything in
// it, out of sight as it is: the bottom bar's 63 elements (0.2 to 0.3 ms of the page's styles a time on the owner's
// PC) and the minimap column's 31 (0.1), in the frame the bag opened or shut in (`docs/agents/ui-bag-open.md`).
// The page still has a mirror put away: a reader of its parts asks here, never `checkVisibility` alone
// (`src/ui/kit/AGENTS.md`).
import { kitFrame } from './kitCounts';

/** the frames an answer is kept at most, whatever changed: every answer is let go on the same frame, a multiple of
 *  it, as the first ask after the page's writes pays for its styles and the rest in that frame ride on it (each kept
 *  60 frames from its own ask, the 15 elements' asks fell on 15 frames, each laying the styles out: 192 ms of a
 *  slowed wave 36) */
const REFRESH_FRAMES = 60;
/** the attributes that decide whether an element shows */
const DECIDING = ['class', 'style', 'hidden'];
/** the class of a mirror put away for the kit alone (`putAway`) */
const AWAY = 'kit-away';

/** Mirrors currently hidden for the kit alone (`putAway`), avoiding per-frame `classList.contains` ancestor walks. */
const awayMirrors = new Set<Element>();

/** `mirror` put away for the kit, or back: what follows it (`shownOnPage`) reads it and everything in it as not
 *  shown, and the page styles nothing again. For a mirror alone (`.kit-mirror`: out of sight, taking no pointer):
 *  anything else of the page's would stay in sight. Written only as it changes. */
export function putAway(mirror: Element, away: boolean): void {
  // (`putAway` is the one writer of `kit-away`, so the set says what the class is, with no read of the page, #1568)
  if (awayMirrors.has(mirror) === away) return;
  if (away) awayMirrors.add(mirror);
  else awayMirrors.delete(mirror);
  mirror.classList.toggle(AWAY, away);
}

/** Whether `element` or anything round it is put away (`putAway`). */
function isAway(element: Element): boolean {
  if (awayMirrors.size === 0) return false;
  for (let at: Element | null = element; at; at = at.parentElement) if (awayMirrors.has(at)) return true;
  return false;
}

/** `classes` without the kit's own class. */
const pageClasses = (classes: string | null): string =>
  (classes ?? '').split(/\s+/).filter((name) => name && name !== AWAY).sort().join(' ');

interface Kept {
  /** the element asked about */
  element: Element;
  shown: boolean;
  /** the frame it was asked at, and the window's size then */
  frame: number;
  width: number;
  height: number;
  /** its own attributes and its ancestors', watched, as they stood under `parent` */
  watch: MutationObserver;
  parent: Element | null;
  /** a change seen by the watch's own callback (records handed to it are gone from `takeRecords`) */
  changed: boolean;
  /** its own `display` and its ancestors' as their styles said when it was last asked: a write to a style that leaves
   *  it as it was can't hide or show it (the hidden bottom bar's styles are written every frame, its widths and
   *  cooldowns, and each such write threw the answers under it away: 235 ms of `checkVisibility` in a slowed wave 36) */
  displays: Map<Element, string>;
}

const kept = new WeakMap<Element, Kept>();
/** The display `element`'s own style gives it (none for an element with no style of its own). */
const ownDisplay = (element: Element): string => (element as HTMLElement).style?.display ?? '';

/** Whether `record` can change whether `entry`'s element shows: any change of a class or `hidden`, a style's only
 *  where its `display` moved from what it was as the element was last asked about. */
function decides(entry: Kept, record: MutationRecord): boolean {
  // (it or an ancestor taken off the page, or moved: a move takes it off first)
  if (record.type === 'childList') return [...record.removedNodes].some((node) => node.contains(entry.element));
  const element = record.target as Element;
  // (a class written with the page's own classes as they were: the kit's `kit-away` alone, which no rule reads)
  if (record.attributeName === 'class') {
    return pageClasses(record.oldValue) !== pageClasses(element.getAttribute('class'));
  }
  if (record.attributeName !== 'style') return true;
  return ownDisplay(element) !== entry.displays.get(element);
}

/** `element`'s and each of its ancestors' own `display` as it stands now, kept on `entry` (`decides`). */
function keepDisplays(entry: Kept, element: Element): void {
  for (let at: Element | null = element; at; at = at.parentElement) entry.displays.set(at, ownDisplay(at));
}

/** A watch on `element`'s attributes and each of its ancestors' that decide whether it shows, and on their
 *  children, `entry` marked changed as they do: any of them taken off the page is a child taken from the next one up,
 *  so the answer stands with no read of `isConnected` each time it's asked (21 a frame of a fight, #1568). */
function watchOf(element: Element, entry: Kept): MutationObserver {
  const watch = new MutationObserver((records) => {
    if (records.some((record) => decides(entry, record))) entry.changed = true;
  });
  for (let at: Element | null = element; at; at = at.parentElement) {
    watch.observe(at, { attributes: true, attributeFilter: DECIDING, attributeOldValue: true, childList: true });
  }
  return watch;
}

/** Whether the answer kept for `element` may stand: nothing that decides it changed, and not too old. */
function stands(entry: Kept): boolean {
  if (entry.changed || entry.watch.takeRecords().some((record) => decides(entry, record))) return false;
  if (entry.width !== innerWidth || entry.height !== innerHeight) return false;
  return Math.floor(kitFrame() / REFRESH_FRAMES) === Math.floor(entry.frame / REFRESH_FRAMES);
}

/** Whether `element` or any ancestor is plainly hidden by `.hidden` (`display: none !important` in `_base.scss`),
 *  `[hidden]`, or inline `display: none`: lets `shownOnPage` skip `checkVisibility()`, which forces a Blink style
 *  recalc after any DOM mutation on the page. */
function plainlyHidden(element: Element): boolean {
  for (let at: Element | null = element; at; at = at.parentElement) {
    if (at.classList.contains('hidden') || (at as HTMLElement).hidden || ownDisplay(at) === 'none') return true;
  }
  return false;
}

/** The village's two fixed HUD mirrors. Asking Blink on the way out of the hall or into the bag
 *  flushes the styles of the entire page. Only their own display rules matter here. Runs (including
 *  spectating) and any other elements keep the general visibility check. */
export function lobbyMirrorShown(element: Element): boolean {
  const parent = element.parentElement;
  const inMap = parent?.id === 'minimap-wrap';
  const hud = inMap ? parent.parentElement : parent;
  if (hud?.id !== 'hud' || !hud.classList.contains('lobby') || hud.classList.contains('watching')) {
    return shownOnPage(element);
  }
  if (inMap) {
    // _hud.scss hides objectives and spoils here. _quest.scss leaves only the tracker indoors.
    if (element.id === 'spoils' || element.classList.contains('objectives')) return false;
    if (parent.classList.contains('indoors')) return false;
  }
  return !document.body.classList.contains('in-hall') && !isAway(element) && !plainlyHidden(element);
}

/** Whether `element` shows on the page (`checkVisibility()`), kept till what decides it changes; never while it's
 *  put away (`putAway`). */
export function shownOnPage(element: Element): boolean {
  if (isAway(element)) return false;
  let entry = kept.get(element);
  if (entry && stands(entry)) return entry.shown;
  if (!entry || entry.parent !== element.parentElement) {
    // (moved under another parent: its new ancestors watched)
    entry?.watch.disconnect();
    const made: Kept = {
      element, shown: false, frame: 0, width: 0, height: 0, watch: null!, parent: element.parentElement, changed: true,
      displays: new Map(),
    };
    made.watch = watchOf(element, made);
    entry = made;
    kept.set(element, entry);
  }
  entry.changed = false;
  keepDisplays(entry, element);
  entry.shown = plainlyHidden(element) ? false : element.checkVisibility();
  entry.frame = kitFrame();
  entry.width = innerWidth;
  entry.height = innerHeight;
  return entry.shown;
}

/** Whether `element` is there and shows on the page (`shownOnPage`). */
export const shownIf = (element: Element | null): boolean => !!element && shownOnPage(element);
