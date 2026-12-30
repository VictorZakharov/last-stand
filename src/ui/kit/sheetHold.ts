// A screen's markup written afresh while it shows (a tab's page, a list filtered), held so it never flickers (#973;
// from play: "in guide and in play together when switching tabs there is noticeable flicker and/or layout shift").
// The kit draws a new element's words only once they're painted and wraps them only once its box is laid out, both a
// frame or more after it's made: drawn at once, the first frame was empty boxes with their words squeezed narrow,
// 3 to 12% of Play together's and the guide's pixels apart from the frame after (`lab ui --states coopSwitch,
// guideSwitch`). So the elements replaced stay drawn where they stood, and the new ones are drawn at nothing (their
// words painted all the same, `keepsTexts`) until nothing is left to paint or lay out; then one frame swaps them.
import type { Panel } from './panel';
import { anchorsIn, type Node } from './sheetNode';
import { laidLength, relaidLength, type PanelLook, type PanelStyle } from '../../engine/ui';

/** the most frames a rewrite is held: a page held longer shows as it comes, never late */
export const HOLD_MOST = 8;
/** and a rewrite of a page made in steps (`inSteps`), which takes more frames than that by its nature: let go at 8, the
 *  guide's hero page showed its tiles and card empty for the 6 to 9 it was still being painted in (`lab ui --states
 *  guideSwitch`, 20% of the page at 1920x1080, 39% on a phone) */
export const HOLD_STEPPED = 24;
/** the frames a rewrite is held once its words are painted: a text is laid out at its size as it's said (13597113e),
 *  so the frame its last words were painted in is enough. Two, a frame more, and with the paints a frame held to 90,
 *  a foe's guide page showed 5 frames after its click (`lab ui --states guideSwitch`) */
export const LAID_AFTER = 1;

/** What a tree holds while a rewrite gets ready: the panels replaced, still drawn, and the nodes made in their place,
 *  each with the look its rules give it (none till it's followed), given back the frame the old ones go; how many
 *  frames it's been held, the most it may be, and for how many of the last its words were all painted. */
export interface Hold {
  old: Panel[];
  fresh: Map<Node, PanelLook | null>;
  /** the boxes round what's held, each stood at its drawn size, with the sizes its rules give it now */
  sized: Map<Node, Sized>;
  frames: number;
  most: number;
  painted: number;
}

/** A box held at its drawn size while a rewrite in it is held: the size it's held at, and its rules' own. */
export interface Sized {
  held: PanelStyle;
  ruled: PanelStyle;
}

/** A new hold, nothing in it yet. */
export const emptyHold = (): Hold => ({ old: [], fresh: new Map(), sized: new Map(), frames: 0, most: HOLD_MOST, painted: 0 });

/** the fields a held box's size is kept in */
const SIZE_FIELDS = ['width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight', 'grow', 'shrink'] as const;

/** the size `panel` is drawn at, as fields that hold it there whatever its contents ask (null where not drawn) */
function drawnSize(panel: Panel, scale: number): PanelStyle | null {
  const box = panel.rect();
  if (!box) return null;
  const width = relaidLength(box.w, scale);
  const height = relaidLength(box.h, scale);
  return { width, height, minWidth: width, minHeight: height, maxWidth: width, maxHeight: height, grow: 0, shrink: 0 };
}

/** `style`'s size fields alone, each given (a field it lacks given as none, to be taken back). */
function sizeOf(style: Readonly<PanelStyle>): PanelStyle {
  const size: Record<string, unknown> = {};
  for (const field of SIZE_FIELDS) size[field] = style[field];
  return size as PanelStyle;
}

/** `nodes` (the box whose children are held and every box round it, out to the tree's root) each stood at its drawn
 *  size till the hold lets go. A box sized by what's in it took the new page's size at once while the old one was still
 *  drawn in it: opening a room in Play together drew the room's page in a box the size of Create room's, its foot
 *  half way up it, for a frame (from play: "switching screens seems to flicker with layout shift for previous screen,
 *  then shows next"; `lab ui --states coopOpenRoom`, 13.6% of the screen). */
export function holdSizes(hold: Hold, nodes: Node[], scale: number): void {
  for (const node of nodes) {
    if (hold.sized.has(node)) continue;
    const held = drawnSize(node.panel, scale);
    if (!held) continue;
    hold.sized.set(node, { held, ruled: sizeOf(node.panel.styled) });
    node.panel.style(held);
  }
}

/** `box` (a held box's style as its rules give it now) held at its drawn size, its rules' size kept for the release. */
export function heldSize(sized: Sized, box: PanelStyle): void {
  sized.ruled = sizeOf(box);
  Object.assign(box, sized.held);
}

/** Whether `node`'s children can be held where they stand: it's drawn as last laid out, and isn't scrolled. A tree
 *  that a rewrite before changed this frame has no boxes to read (the guide's tabs, then its entries, then its page:
 *  read laid out afresh, its pieces stood piled out of place), and isn't held. */
export function canHold(node: Node): boolean {
  return node.kids.length > 0 && node.panel.rect() !== null && !node.panel.scrolled;
}

/** The left and top of `panel`'s border, in its own units, as each side is set (a number or the four sides). */
function borderOf(panel: Panel): { top: number; left: number } {
  const border = panel.styled.border;
  if (typeof border === 'number') return { top: border, left: border };
  if (Array.isArray(border)) {
    const sides = border as number[];
    return { top: sides[0] ?? 0, left: sides[3] ?? sides[1] ?? sides[0] ?? 0 };
  }
  return { top: 0, left: 0 };
}

/** The left and top of `panel`'s border as the engine laid it out, px of its own (each held to its steps). */
function laidBorderOf(panel: Panel, scale: number): { top: number; left: number } {
  const border = borderOf(panel);
  return { top: laidLength(border.top * scale), left: laidLength(border.left * scale) };
}

/** `node`'s children's panels stood still where they're drawn now, out of its layout (each its last box, absolute
 *  in its padding box): returned to be taken away as the hold lets go. One not drawn is taken away now. Each is
 *  given back on the engine's own step: given its border as styled (0.6 laid out as 38/64) and its box over the
 *  scale, a panel stood a step up and left of where it was drawn, and a guide page held through a switch drew its
 *  words a shade otherwise for a frame (0.9% of the frame, `lab ui --states guideSwitch`). */
export function standStill(node: Node, kids: Node[], scale: number): Panel[] {
  const round = node.panel.rect()!;
  const border = laidBorderOf(node.panel, scale);
  const kept: Panel[] = [];
  for (const kid of kids) {
    const box = kid.panel.rect();
    kid.anchor?.remove();
    // (a menu lifted out from inside it stands on the whole screen already: taken away with it)
    const lifted = kid.kids.flatMap(anchorsIn);
    if (!box) {
      for (const panel of [kid.panel, ...lifted]) panel.remove();
      continue;
    }
    kid.panel.style({
      position: 'absolute',
      inset: [relaidLength(box.y - round.y - border.top, scale), 'auto', 'auto',
        relaidLength(box.x - round.x - border.left, scale)],
      width: relaidLength(box.w, scale),
      height: relaidLength(box.h, scale),
      margin: 0,
    });
    kept.push(kid.panel, ...lifted);
  }
  return kept;
}

/** The hold let go: each new node shown as its rules have it and the panels replaced taken away, in the same frame
 *  (shown at the next follow instead, the frame between drew neither). */
export function release(hold: Hold): void {
  // (a node a later rewrite took away is left: its panel's id is another's now)
  for (const [node, look] of hold.fresh) {
    if (!node.panel.gone) node.panel.look({ opacity: look?.opacity, keepsTexts: look?.keepsTexts });
  }
  for (const [node, sized] of hold.sized) {
    if (!node.panel.gone) node.panel.style(sized.ruled);
  }
  for (const panel of hold.old) panel.remove();
}

/** The look a held new node is drawn with: at nothing, its words painted all the same. */
export function heldLook(look: PanelLook): PanelLook {
  return { ...look, opacity: 0, keepsTexts: true };
}

/** whether the boxes round a held rewrite are held at their size (`holdSizes`): off is `lab ui --states
 *  coopOpenRoom`'s canary */
export const HOLD_SIZES = { on: true };
