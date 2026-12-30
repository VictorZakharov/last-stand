// The pointer over a sheet's tree (`sheet.ts`): which of its elements is drawn under a point, and each node's
// `:hover` and `:active` as the pointer stands.
import { input } from '../../core/input';
import type { Node } from './sheetNode';

/** Whether a control smaller than a finger is pressed beside its box (`Rule.finger`): the lab's canary turns it off
 *  (`lab ui --states bagTouch`). */
export const FINGER_REACH = { on: true };

/** The deepest element taking the pointer drawn under (`x`, `y`) css px in `root`'s tree (the last drawn of those
 *  that meet); on touch, where a finger lands beside a control smaller than itself, that control (`Rule.finger`). */
export function elementUnder(root: Node, x: number, y: number): Element | null {
  const drawn = drawnUnder(root, x, y);
  if (!drawn || !input.touchMode || !FINGER_REACH.on) return drawn;
  const nearest: Reached = { element: null, far: Infinity };
  reachFrom(root, drawn, x, y, nearest);
  return nearest.element ?? drawn;
}

/** The control a finger reaches, and how far past its box it lies (css px). */
interface Reached { element: Element | null; far: number }

/** `nearest` made the control in `node`'s tree nearest a finger at (`x`, `y`), of those it reaches: only where what's
 *  `drawn` there is what the control stands in, or what its rule lets it lie over, so an item, a tab or another
 *  control beside it keeps every press on its own box. */
function reachFrom(node: Node, drawn: Element, x: number, y: number, nearest: Reached): void {
  if (node.shut || !node.panel.seen || (node.anchor && !node.anchor.seen)) return;
  const { finger, element } = node;
  if (finger && (drawn.contains(element) || (finger.over && drawn.matches(finger.over)))) {
    const box = node.panel.rect();
    const across = box ? Math.abs(x - box.x - box.w / 2) : Infinity;
    const down = box ? Math.abs(y - box.y - box.h / 2) : Infinity;
    if (box && Math.max(across, down) <= finger.side / 2) {
      const far = Math.hypot(Math.max(0, across - box.w / 2), Math.max(0, down - box.h / 2));
      if (far < nearest.far) Object.assign(nearest, { element, far });
    }
  }
  for (const kid of node.kids) reachFrom(kid, drawn, x, y, nearest);
}

/** The deepest element taking the pointer drawn under (`x`, `y`) css px, nothing taken past its box. */
function drawnUnder(root: Node, x: number, y: number): Element | null {
  // (a lifted node is drawn over the whole screen, so over its parent's later siblings too: tried first, the last
  // drawn first; tried among its own siblings alone, the bug report's picture lifted over the column after its own
  // lost its tick's press to what lay under it)
  const lifted: Node[] = [];
  gatherLifted(root, lifted);
  for (let at = lifted.length - 1; at >= 0; at--) {
    const found = hitIn(lifted[at], x, y);
    if (found) return found;
  }
  return hitIn(root, x, y);
}

/** The nodes in `node`'s tree lifted over the screen (`lift`), in the order they're drawn. */
function gatherLifted(node: Node, lifted: Node[]): void {
  if (node.anchor) lifted.push(node);
  for (const kid of node.kids) gatherLifted(kid, lifted);
}

/** The deepest element taking the pointer under (`x`, `y`) in `node` or what's in it. */
function hitIn(node: Node, x: number, y: number): Element | null {
  if (node.shut || !node.panel.seen || (node.anchor && !node.anchor.seen)) return null;
  const box = node.panel.rect();
  const inside = !!box && x >= box.x && y >= box.y && x < box.x + box.w && y < box.y + box.h;
  // (what's in a box may reach past it, unless it's cut there)
  if (!inside && node.panel.styled.overflow && node.panel.styled.overflow !== 'visible') return null;
  // (tried from the last: an absolutely placed kid over its in-flow siblings, as CSS paints a positioned box after
  // them whatever its place in the markup: the talk's ×, before its lines, lost its click to them and closed
  // nothing; the lifted are tried apart, `elementUnder`)
  const kids = node.kids;
  if (kids.length > 0) {
    let needsSort = false;
    if (kids.length > 1 && HIT_ORDER.positionedOver) {
      for (let i = 0; i < kids.length; i++) {
        if (!kids[i].anchor && kids[i].panel.styled.position === 'absolute') {
          needsSort = true;
          break;
        }
      }
    }
    const order = needsSort ? [...kids].sort((a, b) => stacked(a) - stacked(b)) : kids;
    for (let at = order.length - 1; at >= 0; at--) {
      const found = hitIn(order[at], x, y);
      if (found) return found;
    }
  }
  return inside && node.hits ? node.element : null;
}

/** How the pointer's hits are ordered: `positionedOver` false is the lab's canary, the order before (tree order
 *  alone, the talk's × losing its click to his lines: `lab talk --canary`). */
export const HIT_ORDER = { positionedOver: true };

/** Where `node` stands among its siblings for the pointer, the higher over the lower (tree order within each). */
const stacked = (node: Node): number => node.anchor ? 0
  : HIT_ORDER.positionedOver && node.panel.styled.position === 'absolute' ? 2 : 1;

/** Each node in `node`'s tree shown as the pointer stands: over it or what's in it (CSS's `:hover`), pressing it
 *  (`:active`); each node whose state changed put in `changed`. */
export function showHovers(node: Node, over: Element | null, pressed: Element | null, changed: Node[]): void {
  const hovered = !!over && node.element.contains(over);
  if (!hovered && !node.hadHover) return;
  node.hadHover = hovered;
  const state = hovered ? (pressed && node.element.contains(pressed) ? 'down' : 'hover') : 'none';
  if (state !== node.state) changed.push(node);
  node.state = state;
  for (const kid of node.kids) showHovers(kid, over, pressed, changed);
}
