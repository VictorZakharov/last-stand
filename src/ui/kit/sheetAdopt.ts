// A screen's markup written again the same, its panels kept (from play: "bug when creating the room, it flickers a
// few times", "also when restoring the tab, it flickers too"). A screen renders by writing its markup afresh
// (`innerHTML`), and its timers and events render it again with nothing new: Play together's friends' view every 8 s
// and as the tab was looked at again. Each write is new elements, and the kit made every panel again for them, drawn
// a frame or more later, so the screen flickered. Here new elements written as the old ones were take the old ones'
// nodes, their panels drawn on as they stood, and are followed again; anything else is made afresh as before
// (`followKids`, held while it gets ready: `sheetHold.ts`). One place for every screen, so none can flicker so.
import type { Node } from './sheetNode';

/** Whether elements written the same take the old ones' panels (off: `lab ui --canary`'s fault, every rewrite made
 *  afresh as before, `tools/lab/page/uiStill.ts`). */
export const KIT_ADOPT = { on: true };

/** A box of a node's: an element, or a run of words beside boxes. */
type Box = Element | Text;

/** What a tree reads its children's boxes by (`SheetTree.boxesOf`, which leaves out what another tree draws). */
export type BoxesOf = (element: Element) => Box[];

/** Whether `node` can take `box`'s place: the same box, or one written the same where the old was taken off the page,
 *  with nothing bound to its old element (a field or a control holds its input), and a box for each child it made. */
function canTake(node: Node, box: Box, boxesOf: BoxesOf, top: boolean): boolean {
  if (node.words) return box instanceof Text && box.data === node.words.data;
  if (!(box instanceof Element) || box.tagName !== node.element.tagName) return false;
  if (box === node.element) return true;
  if (node.field || node.control || node.element.isConnected) return false;
  // (the markup compared once, at the top: what's inside is written the same if the top is)
  if (top && box.outerHTML !== node.element.outerHTML) return false;
  // (a node never followed has made no children: made from the new element as it's followed)
  if (node.kids.length === 0) return true;
  const boxes = boxesOf(box);
  if (boxes.length !== node.kids.length) return false;
  return node.kids.every((kid, at) => canTake(kid, boxes[at], boxesOf, false));
}

/** `node` and what's in it bound to `box` and its children (`canTake` said it can), each told by `bind`. */
function take(node: Node, box: Box, boxesOf: BoxesOf, bind: (node: Node) => void): void {
  if (node.words) {
    node.words = box as Text;
    node.element = (box as Text).parentElement!;
    return;
  }
  if (box === node.element) return;
  node.element = box as Element;
  bind(node);
  if (node.kids.length === 0) return;
  const boxes = boxesOf(node.element);
  node.kids.forEach((kid, at) => take(kid, boxes[at], boxesOf, bind));
}

/**
 * Whether `kids` were bound to `boxes`, the children a parent has now: true where every one is its kid's box or was
 * written the same as it (each then followed again whole, its panels drawn on), false where any isn't, nothing bound.
 */
export function takeWrittenSame(kids: Node[], boxes: Box[], boxesOf: BoxesOf, bind: (node: Node) => void): boolean {
  if (!KIT_ADOPT.on || kids.length !== boxes.length || kids.length === 0) return false;
  if (!kids.every((kid, at) => canTake(kid, boxes[at], boxesOf, true))) return false;
  kids.forEach((kid, at) => {
    const was = kid.words ?? kid.element;
    take(kid, boxes[at], boxesOf, bind);
    if (was === boxes[at]) return;
    kid.wholeAgain = true;
    kid.lively = true;
    kid.settled = false;
  });
  return true;
}
