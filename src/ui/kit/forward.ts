// The pointer's events over a screen the kit draws, dispatched to the page's element drawn there (#973: the lobby's
// panels hang their behaviour on the page's events: a tooltip on the mouse's enter and leave, a right-click that
// unequips, HTML's drag and drop between the stash and the equipment, a long press on touch). The engine's canvas
// takes the pointer, and each screen's elements stay on the page out of sight (`.kit-mirror`); here, each event of
// the pointer's on the canvas is told to the element whose panel is drawn under it, as the browser tells its own:
// over and out (bubbling), enter and leave (each element entered or left), move, down and up, a click where a press
// began and ended on one element, the context menu, and a drag of a `draggable` element (dragstart, dragenter,
// dragover, dragleave, drop and dragend, with a `DataTransfer` the page's handlers write and read). The game's code
// listens as it did.
import { focusAtEnd } from './field';
import { engineCanvas } from '../../engine/index';
import { input, overPanels } from '../../core/input';
import { uiHit } from '../../engine/ui';
import { Panel, LAYERS, layer, onPanes, panelAt } from './panel';
import { uiScales } from '../scale';
import { svgArt } from './svgArt';
import { drawnAt } from './press';
import { beginAltRange, dragAltRange, endAltRange, openAltSelect, outsideAltSelect } from '../altForms';

/** A screen whose elements take the pointer's events: the element drawn under a point, if any takes the pointer. */
export interface Forwarded {
  /** the deepest element taking the pointer whose panel is drawn under (`x`, `y`) css px, or none */
  elementAt(x: number, y: number): Element | null;
  /** told which of its elements the pointer's over (with every element round it, as CSS's `:hover`), and which it
   *  presses (`:active`) */
  hovers(over: Element | null, pressed: Element | null): void;
}

/** how far a press moves before it's a drag (css px), as a browser's threshold */
const DRAG_AFTER = 4;
/** the drag's picture: its side (px of the touch controls), its look */
const GHOST = 40;
const GHOST_LOOK = { fill: 'rgba(240,200,96,.18)', border: 'rgba(240,200,96,.8)', radius: 3 };

const screens: Forwarded[] = [];
let listening = false;
let over: Element | null = null;
/** the pointer's last event over the canvas, none once it left (a finger lifted) */
let last: PointerEvent | null = null;
let pressed: { element: Element; x: number; y: number; button: number } | null = null;
/** a drag held: what it began on, its data, where it is and whether that takes it, its picture (`side` px of the
 *  touch controls) and whether the item's art is on it yet */
let drag: { source: Element; data: DataTransfer; over: Element | null; accepted: boolean; ghost: Panel;
  side: number; drawn: boolean } | null = null;
/** whether this press's click was told already, so the browser's own after it is none of the page's: a tap on a
 *  stash item opened its sheet, and the browser's click of the same tap, coming after, landed on the sheet's backdrop
 *  and shut it */
let clicked = false;
/** whether a slider's being dragged (`altForms.ts`) */
let sliding = false;

/** `screen`'s elements take the pointer's events from now on (the last one given is over the ones before). */
export function forwards(screen: Forwarded): void {
  screens.push(screen);
  listen();
}

/** `screen`'s elements take no events from now on. */
export function unforward(screen: Forwarded): void {
  const at = screens.indexOf(screen);
  if (at >= 0) screens.splice(at, 1);
}

/** The element drawn under (`x`, `y`) taking the pointer: none where an overlay over every window takes the mouse there (the frame
 *  rate's). A finger's press is the window's: on a phone the overlay lies over its buttons. */
export const elementAt = (x: number, y: number): Element | null =>
  (!input.touchMode && onPanes(panelAt(x, y)) ? null : windowAt(x, y));

/** The element taking the pointer drawn under (`x`, `y`), whatever overlay lies over it, of the screen laid over the others first. */
export function windowAt(x: number, y: number): Element | null {
  for (let at = screens.length - 1; at >= 0; at--) {
    const found = screens[at].elementAt(x, y);
    if (found) return found;
  }
  return null;
}

/** Whether the pointer is over `element` (or something in it) where the kit draws it, or where the page does: CSS's
 *  `:hover`, which an element out of sight on the page never matches. */
export function pointerOn(element: Element): boolean {
  return element.matches(':hover') || (!!over && element.contains(over));
}

/** the page's elements over the canvas that the kit's screens are drawn over (`seeThrough`) */
const through = new Set<EventTarget>();

/** `element`, a page's element over the engine's canvas, under the kit's screens as the player sees them: a press on
 *  it where one of their elements is drawn is that element's (the touch controls' move pad, over the left half of the
 *  screen: the page's panels stood over it, and drawn by the kit the village's card took no tap there). */
export function seeThrough(element: Element): void {
  through.add(element);
}

/** Whether `element` is a page's element the kit's screens are drawn over (`seeThrough`). */
export const seenThrough = (element: Element): boolean => through.has(element);

/** the screens drawn over the controls the page keeps (`overGhosts`), and whether they are pressed so (false: a lab's canary) */
const overTheRest: Element[] = [];
export const GHOSTS = { under: true };

/** `screen`, whose panels are drawn over the controls the page lays out and the kit draws (`.kit-ghost`: the touch buttons), has
 *  every press where it's drawn: unseen under the large map brought closer, the pause button took the tap on a name over it. */
export function overGhosts(screen: Element): void {
  overTheRest.push(screen);
}

/** Whether `target` is a control of the page's with a screen of `overGhosts` drawn over it at (`x`, `y`). */
function covered(target: EventTarget, x: number, y: number): boolean {
  if (!GHOSTS.under || !(target instanceof Element) || !target.closest('.kit-ghost, #touch')) return false;
  const drawn = elementAt(x, y);
  return !!drawn && overTheRest.some((screen) => screen.contains(drawn));
}

/** Whether a pointer event is the engine's canvas's, its place a place on it (not under the mouse's lock). */
function onCanvas(e: PointerEvent | MouseEvent): boolean {
  const target = e.target;
  if (!target || document.pointerLockElement) return false;
  return target === engineCanvas() || through.has(target) || covered(target, e.clientX, e.clientY);
}

/** The mouse event `type` as the browser makes it at `e`'s place. */
function mouse(type: string, e: MouseEvent, bubbles = true, related: Element | null = null): MouseEvent {
  return new MouseEvent(type, {
    bubbles, cancelable: true, composed: true, clientX: e.clientX, clientY: e.clientY, screenX: e.screenX,
    screenY: e.screenY, button: e.button, buttons: e.buttons, detail: type === 'click' ? 1 : 0,
    ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey, relatedTarget: related,
  });
}

/** The pointer event `type` as the browser makes it at `e`'s place, at `e`'s own time (a copy's is when it's
 *  told: behind a long frame, a short press would read as held through it, `ui/holdButton.ts`). */
function pointer(type: string, e: PointerEvent, bubbles = true, related: Element | null = null): PointerEvent {
  const copy = new PointerEvent(type, {
    bubbles, cancelable: true, composed: true, clientX: e.clientX, clientY: e.clientY, button: e.button,
    buttons: e.buttons, pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary,
    ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey, relatedTarget: related,
  });
  Object.defineProperty(copy, 'timeStamp', { value: e.timeStamp });
  return copy;
}

/** `element` and every element round it, the outermost last. */
function chainOf(element: Element | null): Element[] {
  const chain: Element[] = [];
  for (let at = element; at; at = at.parentElement) chain.push(at);
  return chain;
}

/** The pointer moved onto `under` from `over`: out and leave told to what it left, over and enter to what it met. */
function moveOver(under: Element | null, e: PointerEvent): void {
  if (under === over) return;
  const left = chainOf(over);
  const met = chainOf(under);
  if (over) {
    over.dispatchEvent(pointer('pointerout', e, true, under));
    over.dispatchEvent(mouse('mouseout', e, true, under));
    for (const element of left.filter((one) => !met.includes(one))) {
      element.dispatchEvent(pointer('pointerleave', e, false, under));
      element.dispatchEvent(mouse('mouseleave', e, false, under));
    }
  }
  const before = over;
  over = under;
  if (under) {
    under.dispatchEvent(pointer('pointerover', e, true, before));
    under.dispatchEvent(mouse('mouseover', e, true, before));
    for (const element of met.filter((one) => !left.includes(one)).reverse()) {
      element.dispatchEvent(pointer('pointerenter', e, false, before));
      element.dispatchEvent(mouse('mouseenter', e, false, before));
    }
  }
}

/** Every screen told what the pointer's over and presses now. */
function showHover(): void {
  for (const screen of screens) screen.hovers(over, pressed?.element ?? null);
}

/** What the pointer rests on asked again, the pointer not moved: a screen that turned another page under it tells the
 *  page that shows of the pointer, and the one that went that it left (`ui/guide/turning.ts`). */
export function hoverAgain(): void {
  if (!last || drag || sliding || pressed) return;
  const under = elementAt(last.clientX, last.clientY);
  if (under === over) return;
  moveOver(under, last);
  showHover();
}

/** The drag of `source` begun: its start told, refused where the page cancels it. */
function startDrag(source: Element, e: PointerEvent): void {
  const data = new DataTransfer();
  const start = new DragEvent('dragstart', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY,
    dataTransfer: data });
  if (!source.dispatchEvent(start)) return;
  // (an item's as large as its cell is drawn, from the owner: "when I grab an item... animate the item in my mouse
  // hold"; a plain box it showed no rarity)
  const cell = itemIconOf(source) ? drawnAt(source) : null;
  const side = cell ? cell.w / uiScales.touch : GHOST;
  const ghost = new Panel(layer(LAYERS.drag), { position: 'absolute', width: side, height: side }, GHOST_LOOK,
    'touch');
  drag = { source, data, over: null, accepted: false, ghost, side, drawn: false };
  drag.drawn = ghostArt(drag.ghost, source, side);
}

/** A picture of the item `source` shows as large as its cell, on the drag's layer over every panel (`dragLift.ts`:
 *  an item moved across panels, which each grid's scrolling cuts off at its edge), placed by its caller in the
 *  touch scale's px; none where `source` shows no item. */
export function itemPicture(source: Element): { panel: Panel; side: number } | null {
  const cell = itemIconOf(source) ? drawnAt(source) : null;
  if (!cell) return null;
  const side = cell.w / uiScales.touch;
  const panel = new Panel(layer(LAYERS.drag), { position: 'absolute', width: side, height: side }, GHOST_LOOK,
    'touch');
  ghostArt(panel, source, side);
  return { panel, side };
}

/** the icon of the item `source` shows, if any (a stored item's, a worn one's; an empty slot's placeholder not) */
const itemIconOf = (source: Element): SVGSVGElement | null =>
  source.querySelector<SVGSVGElement>('svg.item-icon:not(.hidden):not(.placeholder)');

/** The item `source` shows drawn on the drag's picture, `side` px: its icon in its rarity's colour (`--c`) over a
 *  dark cell. Whether it's drawn (none to draw, or drawn): an icon's picture not loaded yet is asked again. */
function ghostArt(ghost: Panel, source: Element, side: number): boolean {
  const icon = itemIconOf(source);
  if (!icon) return true;
  const { key, image } = svgArt(icon);
  if (!image) return false;
  const colour = (source as HTMLElement).style.getPropertyValue('--c').trim() || GHOST_LOOK.border;
  ghost.look({ fill: 'rgba(16,14,16,.88)', border: colour, radius: 3 });
  ghost.style({ border: 2 });
  const inner = Math.max(1, side - 8);
  const art = new Panel(ghost, { position: 'absolute', inset: [2, 'auto', 'auto', 2], width: inner, height: inner });
  art.picture(`drag ${key} ${inner}`, inner, inner, (c) => c.drawImage(image, 0, 0, inner, inner));
  return true;
}

/** The drag event `type` at `e`'s place, told to `element` with the drag's `data`; whether the page cancelled
 *  it (a drop it takes). The data is handed over, never read from the drag in hand: a drag let go is no longer in
 *  hand as its drop is told, and read from it the drop threw, nothing was dropped, the drag's end was never told
 *  and its picture stayed on the screen (from play, on main: "when dragging weapon into off hand it freezes"). */
function dragEvent(type: string, element: Element, e: PointerEvent, data: DataTransfer,
  related: Element | null = null): boolean {
  const event = new DragEvent(type, { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY,
    dataTransfer: data, relatedTarget: related });
  return !element.dispatchEvent(event);
}

/** The drag moved to `e`'s place: its picture under the pointer, its enter, over and leave told. */
function moveDrag(e: PointerEvent): void {
  const now = drag!;
  // (its place in px of the touch controls' scale, which it's drawn at)
  const k = uiScales.touch;
  now.ghost.style({ inset: [e.clientY / k - now.side / 2, 'auto', 'auto', e.clientX / k - now.side / 2] });
  if (!now.drawn) now.drawn = ghostArt(now.ghost, now.source, now.side);
  dragEvent('drag', now.source, e, now.data);
  // (off every kit panel over the game canvas, tell the canvas itself — `menus.ts` drops items onto the floor only when
  // `dragover`/`drop` targets `G.renderer.domElement`; falling back to `document.body` broke dragging items onto the floor)
  const under = elementAt(e.clientX, e.clientY)
    ?? (onCanvas(e) && !overPanels.at(e.clientX, e.clientY) ? engineCanvas() : null)
    ?? document.body;
  if (under !== now.over) {
    if (now.over) dragEvent('dragleave', now.over, e, now.data, under);
    dragEvent('dragenter', under, e, now.data, now.over);
    now.over = under;
  }
  now.accepted = dragEvent('dragover', under, e, now.data);
}

/** The drag let go at `e`'s place: dropped where the page took it (unless cancelled), ended either way. */
function endDrag(e: PointerEvent, commit = true): void {
  const now = drag!;
  drag = null;
  // (its picture gone and its end told whatever its drop does)
  try {
    if (commit && now.over && now.accepted) dragEvent('drop', now.over, e, now.data);
    else if (now.over) dragEvent('dragleave', now.over, e, now.data);
  } finally {
    now.ghost.remove();
    const end = new DragEvent('dragend', { bubbles: true, clientX: e.clientX, clientY: e.clientY,
      dataTransfer: now.data });
    now.source.dispatchEvent(end);
  }
}

/** A press let go at `e`'s place: its up told, and a click where it began on the same element (a button's by its
 *  own `click`, which a disabled one refuses). */
function release(e: PointerEvent, under: Element | null): void {
  const began = pressed;
  pressed = null;
  // (told where it began too, as the pointer's capture would tell it: a held button let go off it, a colour disc's
  // drag ended past its edge)
  if (began && (!under || !began.element.contains(under))) began.element.dispatchEvent(pointer('pointerup', e));
  if (!under) return;
  under.dispatchEvent(pointer('pointerup', e));
  under.dispatchEvent(mouse('mouseup', e));
  if (!began || began.button !== e.button || e.button !== 0) return;
  const shared = chainOf(began.element).find((element) => element === under || element.contains(under));
  if (!shared) return;
  // (a button, a label, a ticked box and a summary by their own `click`: a dispatched click ticks nothing, and a
  // disabled button refuses its own)
  const own = shared.closest('button, label, input, summary, textarea, select');
  // (a field typed into focused, as a press on it focuses it: its own `click` focuses nothing; a select's list is
  // the game's own, drawn by the engine: its own `click` opens none, and the browser's popup is the system's)
  if (isTyped(own)) focusAtEnd(own);
  else if (own instanceof HTMLSelectElement) openAltSelect(own);
  else if (own instanceof HTMLElement) own.click();
  else shared.dispatchEvent(mouse('click', e));
  clicked = true;
}

/** the inputs typed into (not ticked, slid or pressed) */
const TYPED = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number']);

/** Whether `element` is a field typed into: a text area, or an input of a typed kind. */
function isTyped(element: Element | null): element is HTMLInputElement | HTMLTextAreaElement {
  return element instanceof HTMLTextAreaElement || (element instanceof HTMLInputElement && TYPED.has(element.type));
}

/** The browser's press `e`, told to the element under it already, stopped short of the page (heard on the window
 *  alone): the page's own listeners hear the element's copy, as they heard the element's press before the kit drew
 *  it. Left to go on, a finger's long press on a stash item was put out at once by the page's "a tap anywhere else"
 *  (its target the canvas). The right button's is the world's still (the camera turns with it over the HUD). */
function toldAlready(e: PointerEvent): void {
  if (e.button !== 2) e.stopPropagation();
}

/** The page's pointer listened to for the screens, once the first is given: the browser's own events alone (what's
 *  told to an element here comes round through the window too, and a move told to the item under the mouse read as
 *  the mouse leaving the canvas, the stash's focus put out as it lit). */
function listen(): void {
  if (listening) return;
  listening = true;
  const before = overPanels.at;
  // (a press over a screen's element taking the pointer is none of the world's)
  overPanels.at = (x, y) => elementAt(x, y) !== null || (before ? before(x, y) : uiHit(x, y) !== null);
  overPanels.element = (x, y) => elementAt(x, y);
  window.addEventListener('pointermove', (e) => {
    if (!e.isTrusted) return;
    if (drag) {
      moveDrag(e);
      return;
    }
    if (sliding) {
      dragAltRange({ x: e.clientX, y: e.clientY });
      return;
    }
    if (!onCanvas(e)) {
      last = null;
      moveOver(null, e);
      showHover();
      return;
    }
    last = e;
    const under = elementAt(e.clientX, e.clientY);
    moveOver(under, e);
    if (pressed && pressed.button === 0 && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > DRAG_AFTER) {
      const source = pressed.element.closest('[draggable="true"]');
      if (source) {
        pressed = null;
        startDrag(source, e);
        if (drag) moveDrag(e);
        showHover();
        return;
      }
    }
    if (under) {
      under.dispatchEvent(pointer('pointermove', e));
      under.dispatchEvent(mouse('mousemove', e));
    }
    showHover();
  }, true);
  window.addEventListener('pointerdown', (e) => {
    if (!e.isTrusted) return;
    clicked = false;
    if (!onCanvas(e)) return;
    const under = elementAt(e.clientX, e.clientY);
    // (an option list open is shut by a press anywhere but on it or its select)
    outsideAltSelect(under);
    moveOver(under, e);
    if (!under) return;
    pressed = { element: under, x: e.clientX, y: e.clientY, button: e.button };
    under.dispatchEvent(pointer('pointerdown', e));
    under.dispatchEvent(mouse('mousedown', e));
    // (a slider pressed is dragged along, wherever the pointer goes, till it's let go)
    if (e.button === 0) sliding = beginAltRange(under, { x: e.clientX, y: e.clientY });
    toldAlready(e);
    showHover();
  }, true);
  window.addEventListener('pointerup', (e) => {
    if (!e.isTrusted) return;
    if (sliding) {
      sliding = false;
      endAltRange();
    }
    if (drag) {
      moveDrag(e);
      endDrag(e);
      // (clear stale hover from the dragged source without firing a synthetic mouseenter on the drop target)
      moveOver(null, e);
      toldAlready(e);
      clicked = true;
      showHover();
      return;
    }
    const under = onCanvas(e) ? elementAt(e.clientX, e.clientY) : null;
    release(e, under);
    if (under) toldAlready(e);
    if (e.pointerType !== 'mouse') {
      last = null;
      moveOver(null, e);
    }
    showHover();
  }, true);
  window.addEventListener('pointercancel', (e) => {
    if (!e.isTrusted) return;
    if (drag) endDrag(e, false);
    if (sliding) {
      sliding = false;
      endAltRange();
    }
    pressed = null;
    over?.dispatchEvent(pointer('pointercancel', e));
    moveOver(null, e);
    showHover();
  }, true);
  // (stopped short of the page, but heard on the window: what listens there, as the lab's taps do, still hears it)
  window.addEventListener('click', (e) => {
    if (!clicked || !e.isTrusted) return;
    clicked = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  window.addEventListener('contextmenu', (e) => {
    if (!e.isTrusted) return;
    if (!onCanvas(e)) return;
    const under = elementAt(e.clientX, e.clientY);
    if (under && !under.dispatchEvent(mouse('contextmenu', e))) e.preventDefault();
    if (under) e.stopPropagation();
  }, true);
}
