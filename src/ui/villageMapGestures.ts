// The large map brought closer (ui/villageMap.ts): the wheel turned over it, two fingers drawn apart on it, and, once it's
// larger than it lies whole, a drag that moves it along. How far it's come and which part of it is before him is
// villageMapZoom.ts's; here is what asks for it. From the owner: "zoom in out with mouse wheel, our map is large now, would
// be very helpful". A drag is none of a press's: let go, it picks no name and folds nothing away. Put away, how close it was is
// kept, and it comes back as close, about him, once it lies flat (from the owner: "map should keep its zoom level between
// openings... but center the player's location").
import { elementAt, windowAt } from './kit/forward';
import { CURSOR, drawnAt, wantCursor } from './kit/press';
import {
  centredOn, CLOSEST, comesAbout, dragged, eased, isZoomed, WHOLE, zoomedAbout, type MapView, type OnBox,
} from './villageMapZoom';

/** how far the wheel is turned (px) to bring it e times closer, how far a touchpad's fingers are drawn, and the most one turn of
 *  either counts for */
const WHEEL = 450, PINCHED = 120, TURN_MOST = 240;
/** the px a wheel's line stands for; a notch of a mouse's wheel as the browser counts it (`wheelDeltaY`), and in px */
const LINE = 16, NOTCH = 120, NOTCH_PX = 100;
/** how far a press goes before it's a drag (css px): a mouse's, a finger's */
const DRAG_FROM = 6, FINGER_DRAG_FROM = 12;
/** the least two fingers stand apart (css px) */
const FINGERS_APART = 12;
/** how many times faster it's drawn back to be folded away than it comes closer */
const BACK_FASTER = 2.5;

interface At { clientX: number; clientY: number }

/** the map's element, and where in it the sheet lies whole */
let root: HTMLElement, frame: HTMLElement;
let view: MapView = WHOLE;
/** the zoom it's on its way to, and what stays where it is meanwhile */
let goal = 1, about: OnBox = { x: 0.5, y: 0.5 };
/** the fingers on it */
const fingers = new Map<number, At>();
/** the press that may be a drag: where it's come to, and whether it's one yet */
let held: { id: number; at: At; drags: boolean } | null = null;
/** whether the click a drag ends in is still to come */
let swallows = false;
/** whether the last press on it was dragged away from where it began, whatever the map did */
let strayed = false;
/** Whether what's let go of was a drag: no click on a spot, where the map lies whole and nothing moves with it too. */
export const mapDragged = (): boolean => strayed;
/** whether the cursor says it can be drawn along */
let moves = false;
/** what `stepMapZoom` last told of */
let told: MapView = WHOLE;
/** how close it was as it was last put away, and whether it has come back to that since it was opened */
let keptZoom = 1, cameBack = false;
/** a harness's: `forgets` has it open whole every time, as it did, and `held` lays it so, whatever asks for it */
export const MAP_ZOOM: { forgets: boolean; held: MapView | null } = { forgets: false, held: null };

/** A harness's: how close it was let go of, for the next opening to be a first one. */
export const forgetMapZoom = (): void => { keptZoom = 1; };

/** The part of the map before him now. */
export const mapView = (): MapView => view;

/** Whether it's open, or opening, and whether it lies flat (ui/villageMap.ts sets both classes). */
const isOpen = (): boolean => root.classList.contains('open');
const isFlat = (): boolean => root.classList.contains('flat');

/** The part of the map that will be before him once it's there: with `him` on it (shares of the sheet) while it unfolds. */
function mapGoesTo(him: OnBox): MapView {
  if (MAP_ZOOM.held) return MAP_ZOOM.held;
  if (isOpen() && !cameBack) return keptZoom > 1 ? centredOn(him, keptZoom) : WHOLE;
  return view.zoom === goal ? view : zoomedAbout(view, goal, about);
}

/** Whether it's being moved, or is on its way somewhere. */
export const mapMoving = (): boolean => view.zoom !== goal || !!held?.drags || fingers.size > 1;

/** `at` on the map's frame, where the kit draws it. */
function onFrame({ clientX, clientY }: At): OnBox {
  const box = drawnAt(frame);
  return box ? { x: (clientX - box.x) / box.w, y: (clientY - box.y) / box.h } : { x: 0.5, y: 0.5 };
}

/** `at` on the sheet itself, whatever part of it is before him (shares of it). */
export function onMapAt(at: At): OnBox {
  const { x, y } = onFrame(at);
  return { x: (x - view.x) / view.zoom, y: (y - view.y) / view.zoom };
}

/** The map's element under `at`, unless something lies over the map there. */
function mapUnder({ clientX, clientY }: At): Element | null {
  const under = elementAt(clientX, clientY);
  return under && root.contains(under) ? under : null;
}

/** It drawn along from `from` to `to`. */
function moveAlong(from: At, to: At): void {
  const was = onFrame(from), is = onFrame(to);
  view = dragged(view, is.x - was.x, is.y - was.y);
}

/** The two fingers moved: `old` to `now`, the other at `other`. */
function pinch(old: At, now: At, other: At): void {
  const gap = (finger: At): number =>
    Math.max(FINGERS_APART, Math.hypot(finger.clientX - other.clientX, finger.clientY - other.clientY));
  const between = (finger: At): At =>
    ({ clientX: (finger.clientX + other.clientX) / 2, clientY: (finger.clientY + other.clientY) / 2 });
  view = zoomedAbout(view, view.zoom * gap(now) / gap(old), onFrame(between(old)));
  goal = view.zoom;
  moveAlong(between(old), between(now));
}

/** How far `event` turns the map closer (of the zoom's logarithm; less than 0: further). A mouse's wheel by its notches: its px
 *  are the screen's own, and a laptop scaled to 200% was brought half as far by each. */
function turnedBy(event: WheelEvent): number {
  const pixels = event.deltaY * (event.deltaMode === 1 ? LINE : event.deltaMode === 2 ? innerHeight : 1);
  const notches = -((event as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY ?? 0) / NOTCH;
  // (a touchpad's two fingers come as a wheel with Ctrl, a few px at a time, each said to be a notch)
  const pinched = event.ctrlKey && Math.abs(pixels) * devicePixelRatio < NOTCH_PX;
  const far = notches && Number.isInteger(notches) && !pinched ? notches * NOTCH_PX : pixels;
  return -Math.max(-TURN_MOST, Math.min(TURN_MOST, far)) / (pinched ? PINCHED : WHEEL);
}

/** The wheel turned over the map: the map's alone, never the camera's under it. */
function turnWheel(event: WheelEvent): void {
  // (over the frame rate's overlay too: under it the wheel would be the camera's)
  if (!isOpen() || !root.contains(windowAt(event.clientX, event.clientY))) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!isFlat() || !event.deltaY) return;
  goal = Math.min(CLOSEST, Math.max(1, goal * Math.exp(turnedBy(event))));
  about = onFrame(event);
  if (!held) showCursor(event);
}

/** A press on the map. */
function press(event: PointerEvent): void {
  if (!event.isTrusted || !isOpen() || !isFlat()) return;
  const under = mapUnder(event);
  if (!under || under.closest('.vm-tools')) return;
  strayed = false;
  const finger = event.pointerType === 'touch';
  if (finger) fingers.set(event.pointerId, event);
  else if (event.button !== 0) return;
  if (fingers.size > 1) {
    held = null;
    swallows = true;
    return;
  }
  held = { id: event.pointerId, at: event, drags: false };
}

/** A pointer moved: with it the map, once it's a drag. */
function move(event: PointerEvent): void {
  if (!event.isTrusted || !isOpen()) return;
  const was = fingers.get(event.pointerId);
  if (was) fingers.set(event.pointerId, event);
  if (was && fingers.size === 2) {
    const [other] = [...fingers].filter(([id]) => id !== event.pointerId);
    pinch(was, event, other[1]);
    return;
  }
  if (held?.id === event.pointerId) drag(held, event);
  if (!held && event.pointerType === 'mouse') showCursor(event);
}

/** The press `on` moved to `event`'s place. */
function drag(on: NonNullable<typeof held>, event: PointerEvent): void {
  const far = Math.hypot(event.clientX - on.at.clientX, event.clientY - on.at.clientY);
  if (!on.drags) {
    if (far <= (event.pointerType === 'touch' ? FINGER_DRAG_FROM : DRAG_FROM)) return;
    strayed = true;
    if (!isZoomed(view)) return;
    on.drags = swallows = true;
    // (its goal is where it is: a drag begun while it comes closer isn't pulled on)
    goal = view.zoom;
  }
  moveAlong(on.at, event);
  on.at = event;
}

/** whether a click on the sheet there sends him somewhere */
let leads = (_at: At): boolean => false;
/** Asked with `ask` from now on. */
export function askWhatLeads(ask: (at: At) => boolean): void { leads = ask; }

/** The mouse's cursor over the map: four ways where it can be drawn along, a hand where a click sends him. */
function showCursor(at: At): void {
  const under = mapUnder(at);
  if (!under) return;
  const button = under.closest<HTMLButtonElement>('button');
  moves = !button && goal > 1;
  const picks = button ? !button.disabled : !under.closest('.vm-tools, .vm-name') && leads(at);
  wantCursor(moves ? CURSOR.move : picks ? CURSOR.hand : '');
}

/** A pointer let go, or lost. */
function letGo(event: PointerEvent): void {
  if (!event.isTrusted) return;
  fingers.delete(event.pointerId);
  // (the finger that stays drags on)
  const [left] = fingers;
  if (left && !held) held = { id: left[0], at: left[1], drags: isZoomed(view) };
  if (held?.id !== event.pointerId) return;
  held = null;
  if (event.pointerType === 'mouse') showCursor(event);
}

/** Every pointer let go. */
function letAllGo(): void {
  held = null;
  fingers.clear();
}

/** The map `element` brought closer by the wheel, by two fingers and by a drag from now on. Bound once the kit draws it: its
 *  pointer tells the kit's sheets first (kit/forward.ts), whose cursor gives way to a drag's here. */
export function bindMapZoom(element: HTMLElement): void {
  root = element;
  frame = root.querySelector<HTMLElement>('.vm-frame')!;
  addEventListener('wheel', turnWheel, { capture: true, passive: false });
  addEventListener('pointerdown', press, true);
  addEventListener('pointermove', move, true);
  for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, letGo, true);
  addEventListener('blur', letAllGo);
  // (two fingers on it are the map's: the camera's own pinch, ui/touch.ts, hears nothing of them)
  addEventListener('touchstart', (event) => {
    if (event.touches.length > 1 && isOpen()) event.stopImmediatePropagation();
  }, { capture: true, passive: true });
  root.addEventListener('click', (event) => {
    if (!swallows) return;
    event.stopImmediatePropagation();
    event.preventDefault();
  }, true);
}

/** Opened again and lying flat, it goes to as close as it was, about `him`; not where he has brought it closer himself first. */
function comeBack(him: OnBox): void {
  if (goal === 1) {
    const back = mapGoesTo(him);
    goal = back.zoom;
    if (goal > 1) about = comesAbout(back);
  }
  cameBack = true;
}

/** A frame of it: on its way to where it's asked, as close as it was once it lies flat, about `him` (shares of the sheet), or back
 *  to lying whole once it's to be folded away; with `still` motion at once. Whether another part of it is before him than the frame
 *  before. */
export function stepMapZoom(dt: number, { still, him }: { still: boolean; him: OnBox }): boolean {
  const open = isOpen();
  if (open && isFlat() && !cameBack) comeBack(him);
  if (!open) {
    if (cameBack) keptZoom = MAP_ZOOM.forgets ? 1 : goal;
    cameBack = false;
    goal = 1;
    if (held || fingers.size) letAllGo();
    if (moves) wantCursor('');
    moves = false;
  }
  // (the click comes as the pointer's let go, before the next frame)
  if (!held && !fingers.size) swallows = false;
  if (view.zoom !== goal) view = eased(view, goal, about, open ? dt : dt * BACK_FASTER, still);
  if (MAP_ZOOM.held) {
    view = MAP_ZOOM.held;
    goal = view.zoom;
  }
  const moved = view.zoom !== told.zoom || view.x !== told.x || view.y !== told.y;
  told = view;
  return moved;
}
