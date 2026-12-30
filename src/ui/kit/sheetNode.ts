// A sheet's node (`sheet.ts`: a panel standing for one element of the page's) and what it's dressed in apart from its
// layout (#973): its ring, its corner brackets and a painted picture, made as a rule first asks for them; its marks
// over its corners; an SVG drawn as a picture; and its text field's helpers.
import type { PanelStyle } from '../../engine/ui';
import { Panel } from './panel';
import type { PressState } from './press';
import type { RunLine } from './runs';
import { svgArt } from './svgArt';
import { INK, alpha } from './theme';
import type { Field, FieldInput } from './field';
import type { Control } from './formControls';
import type { KeptText } from './keptText';
import type { NodeFlow } from './sheetFlow';
import { accent } from '../diagFrame';
import { uiScales } from '../scale';
import { BODY, type Enters, type Finger, type Gathered, type Rule, type SheetText } from './sheetRules';
import type { TextStyle } from '../overlay/paint';
import { makeBrackets, type Moving } from './sheetParts';

/** A panel standing for one element of the page's. */
export interface Node {
  element: Element;
  panel: Panel;
  /** where a lifted node stands: a panel over the whole screen placed on its parent's box each frame */
  anchor: Panel | null;
  /** the ring, the brackets and a painted picture, made as a rule first asks for them (drawn under what's in it) */
  ring: Panel | null;
  /** its outline, made as a rule first asks for it */
  outline: Panel | null;
  brackets: Panel | null;
  painted: Panel | null;
  /** its marks over its corners, drawn over what's in it */
  marks: Panel[];
  /** its words, where it's a line of text; its picture, where it's an SVG; its field, where it's a text field */
  line: RunLine | null;
  field: Field | null;
  /** its ticked box or slider, where it's one */
  control: Control | null;
  /** the words it stands for, where it's a run of words beside boxes in its parent (CSS's anonymous box: a label's
   *  words after its ticked box), its `element` then the parent's */
  words: Text | null;
  picture: Panel | null;
  kids: Node[];
  state: PressState;
  /** whether it takes the pointer, by its rules or what's round it */
  hits: boolean;
  /** whether it and all in it take no pointer now, whatever their own `hits` (`Rule.shut`) */
  shut?: boolean;
  /** how far past its box a finger presses it, if it's a control smaller than one (`Rule.finger`) */
  finger?: Finger;
  /** whether it was made to scroll */
  scrolling: boolean | 'across' | 'bar';
  /** whether it was ever followed (a scrolling panel's first build goes a few frames' worth at a time) */
  followed?: boolean;
  /** the kit's frame it was first followed in */
  firstAt?: number;
  /** its place in a block's flow, its margins collapsed (inside a panel whose rule says `blocks`) */
  flow?: NodeFlow;
  /** a `pre`'s lines, a panel each */
  kept: KeptText | null;
  /** its opacity and shift in their transition */
  moving: Moving | null;
  /** the coming in it plays (`Rule.enters`) and when it began (the kit's clock, s) */
  entered?: Enters | null;
  enteredAt?: number;
  /** the count of boxes read as its own follow began (`layoutReads`) */
  readsFrom?: number;
  /** whether what it was last followed by may change without its markup changing (a box laid out read, a look on
   *  the clock, a transition or a coming in under way): followed again in a frame that follows only what isn't
   *  settled */
  lively?: boolean;
  /** whether it and everything in it were followed and none is lively: passed by in such a frame */
  settled?: boolean;
  /** the round of paced follows that last got to its end (`SheetTree.paceRound`) */
  pacedIn?: number;
  /** what it was last followed with, to follow it again alone */
  /** told a mutation in it: followed whole the next time it's followed, what's in it too (`SheetTree.changed`) */
  wholeAgain?: boolean;
  followedWith?: { around: TextStyle & SheetText; parentKey: string; hitsRound: boolean; round: Node | null };
  /** what its children were followed with the time before (`kidsWith` as its follow began) */
  kidsWas?: Node['kidsWith'];
  /** what its children were last followed with, to reach those that aren't settled */
  kidsWith?: { text: TextStyle & SheetText; key: string; hits: boolean; steps: boolean; blocks: boolean };
  /** whether this node's own childList changed since its children were last reconciled */
  kidsDirty?: boolean;
  /** whether this settled node received only a `class` attribute mutation (eligible for marks-only fast path) */
  classOnly?: boolean;
  /** The previous display:none came from the element, so identical sheet rules alone can't keep it hidden. */
  hiddenByElement?: boolean;
  /** whether this node or any descendant was hovered/down on the last `showHovers` pass (O(1) skip for unhovered subtrees) */
  hadHover?: boolean;
  /** the layout's and the look's fields it was last given, so a field no rule gives now is taken back */
  given: { box: string[]; look: string[] };
  /** the rules that matched it, for the key they matched by */
  matched: { key: string; rules: Rule[] } | null;
}

const lastMarkRef = new WeakMap<Panel, Gathered['marks'][number]>();

/** Its marks, made after what's in it so drawn over it, and shown as its rules give them now. Unused mark panels
 *  stay hidden (`opacity: 0, keepsTexts: true`) rather than being removed and recreated on rapid toggles (such as
 *  `.sitem.up` toggling across stash weapons whenever a weapon is unequipped and re-equipped). */
export function markNode(node: Node, marks: Gathered['marks']): void {
  if (!marks.length && !node.marks.length) return;
  while (node.marks.length < marks.length) node.marks.push(new Panel(node.panel, { position: 'absolute' }));
  for (let at = 0; at < node.marks.length; at++) {
    const panel = node.marks[at];
    if (at >= marks.length) {
      if (panel.looked.opacity !== 0) panel.look({ opacity: 0, keepsTexts: true });
      continue;
    }
    const mark = marks[at];
    if (lastMarkRef.get(panel) === mark && !mark.bar) {
      if (panel.looked.opacity !== 1) panel.look({ opacity: 1, keepsTexts: true });
      continue;
    }
    lastMarkRef.set(panel, mark);
    const side = mark.dot?.side;
    const bar = mark.bar;
    panel.style({ inset: mark.inset, width: side ?? bar?.width, height: side ?? bar?.height });
    const barFill = typeof bar?.fill === 'function' ? bar.fill(node.element) : bar?.fill;
    panel.look({ fill: mark.dot?.fill ?? barFill, radius: side ? side / 2 : undefined, opacity: 1, keepsTexts: true });
    if (mark.picture) {
      const { key, size: [w, h], paint, shared } = mark.picture;
      panel.picture(`mark ${key} ${w}x${h}`, w, h, paint, shared);
    } else panel.say(mark.says ?? '', { ...BODY, ...mark.text });
  }
}

/** The box a painted picture goes across, inside its border (px of its own): its rule's width, and its height or as
 *  tall as wide; else, where the rule gives no width (a button sized by its words), the box as the engine laid it out,
 *  none till it has. By the rule's alone, Abandon run's fill as it's held was never painted. */
function paintedBox(node: Node, style: Gathered): [number, number] {
  const border = typeof style.box.border === 'number' ? style.box.border : 0;
  if (typeof style.box.width === 'number') {
    const w = style.box.width - border * 2;
    const h = (typeof style.box.height === 'number' ? style.box.height : w + border * 2) - border * 2;
    return [w, h];
  }
  const laid = node.panel.rect();
  // (none till it's laid out, painted at the tree's next follow: asked for again each frame till then, a hidden one,
  // never laid out, held its tree following every frame)
  if (!laid || laid.w <= 0) return [0, 0];
  const scale = uiScales[node.panel.scaled];
  return [laid.w / scale - border * 2, laid.h / scale - border * 2];
}

/** Whether a painted picture of a panel laid out waits for its box this frame (`decorate`), or an svg that asks for it
 *  (`data-strips`) for its image: a held rewrite isn't let go meanwhile (`awaitedBoxes`, `SheetTree.letGo`). Its
 *  words were all it waited for, and Play together's tabs showed a frame of words with no bevels, arrows or art
 *  (`lab ui --states coopSwitch`), a hero's page in the guide one without his steel name (`guideSwitch`). */
let boxAwaited = false;

/** Whether a painted picture waited for its box since the last call, and from now none. */
export function awaitedBoxes(): boolean {
  const awaited = boxAwaited;
  boxAwaited = false;
  return awaited;
}

/** Its ring, its brackets and its painted picture, made as first asked for, shown as asked. */
export function decorate(node: Node, style: Gathered): void {
  // (the painted picture first, so under the ring: a slot's frame is drawn over its art, as `.slot.art::after`)
  const [w, h] = style.paint ? paintedBox(node, style) : [0, 0];
  // (one laid out with no height yet as well: 2 px under none inside its border, it took a slot of the atlas, and the engine
  //  refused the whole of the atlas's next packing for it, every label with it. One with a size of its own takes that
  //  size's slot whatever its box: the campfire's sky, its box 0 tall while a rewrite is held, came a frame after the
  //  rest of it as a room was left, `lab ui --states coopOpenRoom`)
  const asked = w > 0 ? style.paint?.(node.element, w, h) ?? null : null;
  //  (one whose size is a share of its box has none either: the guide's ground threw at 0 px)
  const painted = asked && Math.min(...(asked.size ?? [h])) > 0 ? asked : null;
  if (style.paint && w <= 0 && node.panel.displayed) boxAwaited = true;
  if (painted && !node.painted) {
    // A store cell's width can arrive after its SVG has been placed.
    const first = node.panel.childSet.values().next().value;
    node.painted = new Panel(node.panel, { position: 'absolute', inset: 0 }, { radius: style.look.radius });
    if (first) node.painted.moveBefore(first);
  }
  node.painted?.show(!!painted);
  const [pw, ph] = painted?.size ?? [w, h];
  if (painted) node.painted!.picture(`painted ${painted.key} ${pw}x${ph}`, pw, ph, painted.paint, painted.shared);
  const ring = style.ring;
  if (ring && !node.ring) node.ring = new Panel(node.panel, { position: 'absolute', inset: 0, border: 1 });
  if (node.ring) {
    node.ring.show(!!ring);
    if (ring) node.ring.look({ border: ring, radius: node.panel.looked.radius });
  }
  const outline = style.outline;
  if (outline && !node.outline) node.outline = new Panel(node.panel, { position: 'absolute' });
  if (node.outline) {
    node.outline.show(!!outline);
    if (outline) {
      // (round its box's corners as Chrome draws an outline: the radius grown by how far out it stands)
      // (from the border's outer edge, where CSS measures it: a child stands inside the border)
      const border = typeof style.box.border === 'number' ? style.box.border : 0;
      const out = outline.offset + outline.width;
      const radius = node.panel.looked.radius;
      const rounded = typeof radius === 'number' && radius > 0 ? radius + out : 0;
      node.outline.style({ inset: -(out + border), border: outline.width });
      node.outline.look({ border: outline.color, dash: outline.dash, radius: rounded });
    }
  }
  if (style.brackets && !node.brackets) node.brackets = makeBrackets(node.panel);
  node.brackets?.show(style.brackets);
  if (style.brackets) for (const bar of node.brackets!.inside) bar.look({ fill: accent() });
}

/** Its SVG (itself, or the one in it) drawn as its stylesheet paints it, at `size` (px) or its own box's, turned
 *  `turn` degrees. */
export function drawPicture(node: Node, size: [number, number, 'stretch'?] | undefined, turn: number): void {
  const svg = node.element instanceof SVGSVGElement ? node.element : node.element.querySelector('svg');
  if (!svg) return;
  const [w, h] = size ?? [Number(svg.getAttribute('width')) || 16, Number(svg.getAttribute('height')) || 16];
  // A zooming grid scales the existing picture with the cell. Rasterizing every
  // intermediate size would fill the atlas and stall the next inventory open.
  const style: PanelStyle = size?.[2] === 'stretch'
    ? { position: 'absolute', inset: 0 } : { width: w, height: h, shrink: 0 };
  node.picture ??= new Panel(node.panel, style);
  node.picture.style(style);
  const { key, image } = svgArt(svg, w, h);
  if (!image) {
    if ('strips' in svg.dataset && node.panel.displayed) boxAwaited = true;
    return;
  }
  node.picture.picture(`sheet ${key} ${w}x${h} ${turn}`, w, h, (c) => {
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate((turn * Math.PI) / 180);
    c.drawImage(image, -w / 2, -h / 2, w, h);
    c.restore();
  }, true);
}

/** Whether `element` is a field typed into: a text input or a text area (not a box ticked, a slider or a button). */
export function isField(element: Element): element is FieldInput {
  if (element instanceof HTMLTextAreaElement) return true;
  // (a ticked box and a slider are `formControls.ts`'s)
  return element instanceof HTMLInputElement && !NOT_TYPED.has(element.type);
}

/** the inputs that aren't typed into */
const NOT_TYPED = new Set(['checkbox', 'radio', 'range', 'button', 'submit', 'reset', 'color', 'file', 'hidden']);

/** A placeholder's colour: its field's at half its opacity (the browser's own `::placeholder`), where it's `#rrggbb`. */
export function dimmed(color: string | undefined): string {
  const hex = color && /^#[0-9a-f]{6}$/i.test(color) ? color : INK;
  return alpha(hex, 0.5);
}

/** Every text field in `node` and what's in it stops following its input (taken away). */
export function stopFields(node: Node): void {
  node.field?.stop();
  for (const kid of node.kids) stopFields(kid);
}

/** The anchors of `node` and of every node in it: a lifted box stands over the whole screen, outside its parent's
 *  panel, so it isn't taken away with it (a dropdown written again while open stayed drawn, dead to the pointer). */
export function anchorsIn(node: Node): Panel[] {
  const inside = node.kids.flatMap(anchorsIn);
  return node.anchor ? [node.anchor, ...inside] : inside;
}
