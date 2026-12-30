// A style sheet's rules as the kit takes them (#973; `sheet.ts` draws a screen by them): each rule of the SCSS keyed
// by its own selector, its declarations as the kit's layout, look and text, and what CSS does that a rule says by
// hand. Here too the helpers that read the page's markup the way CSS reads it.
import type { Panel, Paint } from './panel';
import type { RunStyle } from './runs';
import type { Length, PanelLook, PanelStyle } from '../../engine/ui';
import type { TextStyle } from '../overlay/paint';
import { INK } from './theme';
import { sheetBody } from './sheetBody';
import { undrawn } from './sheetReads';

/** A value given as it is, or read as each frame needs it: from the element it's for and the panel round its own (a
 *  class's accent, an item's colour in its inline `--c`, a width shared out of its row's). */
export type Dyn<T> = T | ((element: Element, round: Panel | null) => T);

/** A text's style as a rule gives it: the parts it sets, and how its lines stand in their box (`text-align`). */
export type SheetText = Partial<RunStyle> & { align?: 'start' | 'center' | 'end' };

/** A picture a rule paints across its element's box (a skill slot's face, as the skill bar paints it): its key, which
 *  changes as what it shows does, and how it's painted (px of the art). */
export interface Painted {
  key: string;
  /** Identical paint across cells with this key can use a single atlas slot. */
  shared?: boolean;
  paint: Paint;
  /** the size it's painted at (px), stretched over its box: a smooth gradient over the whole screen painted small
   *  (the hero selection's shade), its box's own size where none */
  size?: [number, number];
}

/** A mark drawn above the contents of a box. Percentage insets track the box as it resizes. */
export interface Mark {
  inset: PanelStyle['inset'];
  dot?: { side: number; fill: string };
  picture?: Painted & { size: [number, number] };
  /** a bar down the box, this wide, in its element's colour (a side's border of another colour: `border-left: 3px
   *  solid var(--cc)`, a save's hero in his class's accent) */
  bar?: { width?: Length; height?: number; fill: string | ((element: Element) => string) };
  says?: string;
  text?: SheetText;
}

/** How far past its box a control takes a finger's press (`Rule.finger`). */
export interface Finger {
  /** the side of the box round its middle it's pressed in (css px) */
  side: number;
  /** what that box may lie over besides what the control stands in (a selector: a list's own padding). A press on
   *  anything else drawn there is that thing's */
  over?: string;
}

/** One rule of a screen's style sheet. */
export interface Rule {
  /** the SCSS rule's selector, matched by the page's own `matches` */
  at: string;
  /** whether it applies now (its `@media`'s query: a short screen's), always where none */
  when?: () => boolean;
  /** applies only while its tree's own element has this class: a switch (`sheetReads.ts`). `#menu.stowed .panel`
   *  is `at: '#menu .panel', under: 'stowed'` in `#menu`'s tree: toggled, the class follows again only the elements
   *  a rule under it matched, where a class in a selector has every element under it matched afresh. Only for a
   *  class of the tree's own element, and one no selector of the sheet reads */
  under?: string;
  /** drawn apart, by another screen or left on the page: no panel made for it here, nor stood in for it (the lobby's
   *  tree held the card's hidden, and the lab read the card as not shown) */
  apart?: boolean;
  /** its layout (not inherited) */
  box?: Dyn<PanelStyle>;
  /** laid out as CSS's flex or grid (`display: flex`): what's in it is boxes, never runs of a line of text */
  flex?: boolean;
  /** it and all in it take the pointer (CSS's `pointer-events: auto` on a box the page's `.kit-mirror` turns off):
   *  the pointer's events over them are the page's elements' (`forward.ts`), none of the world's */
  hits?: boolean;
  /** it and all in it take no pointer, whatever their own `hits` (HTML's `inert`, for the pointer): asked where
   *  the pointer is, never handed down, so switching it follows nothing in it again (`hits: false` is handed to
   *  everything in it, each followed again as it changes). For a panel fading out: at rest its opacity hides it
   *  from the pointer already */
  shut?: boolean;
  /** a control smaller than a finger: on touch it takes a press anywhere in a box this wide and tall round its middle
   *  (`sheetHits.ts`), the nearest of those that reach it. Nothing is laid out by it, so nothing moves */
  finger?: Finger;
  /** what's in it scrolls (`overflow-y: auto`), or scrolls across (`'across'`: `overflow-x: auto`, a row longer
   *  than its box), or with a thin bar while the pointer's over it (`'bar'`: `scrollBar.ts`): the wheel and a
   *  finger's drag move it (`scroll.ts`) */
  scrolls?: boolean | 'across' | 'bar';
  /** what's in it is made a few frames' worth at a time the first time, its top first (`FIRST_A_FRAME` in
   *  `sheet.ts`): a long page's thousands of elements, whose first frame held the page. Only where what's above it
   *  doesn't move as it fills: a box centred on its contents (the pause menu) moved for three frames */
  inSteps?: boolean;
  /** what's in it is laid out as CSS's blocks are, their margins collapsed (`sheetFlow.ts`): a page of paragraphs,
   *  lists and headings, each margin as the page's SCSS has it */
  blocks?: boolean;
  /** words after its own (CSS's `::after` with `content`), in their style */
  after?: { says: string; text?: SheetText };
  /** words before its own (CSS's `::before`, a `summary`'s marker), in their style */
  before?: { says: string; text?: SheetText };
  /** words in place of its own (a `::after` laid over them with `content`: a held button's hint) */
  says?: Dyn<string>;
  /** its look (not inherited) */
  look?: Dyn<PanelLook>;
  /** its text's style, inherited by everything inside it as CSS inherits font and colour */
  text?: Dyn<SheetText>;
  /** a ring drawn just inside its border (CSS's `box-shadow: inset 0 0 0 1px colour`) */
  ring?: Dyn<string>;
  /** a line round its box (CSS's `outline`): none while it's null */
  outline?: Dyn<Outline | null>;
  /** the ornamented frame's line and corner brackets inside it (`::before` with `corner-brackets`) */
  brackets?: boolean;
  /** an SVG in it drawn as a picture this size (px), as its stylesheet paints it */
  picture?: Dyn<[number, number, 'stretch'?]>;
  /** small marks laid over its corners (CSS's `::before` and `::after` boxes: a new item's dot, a better one's ▲) */
  marks?: Dyn<Mark[]>;
  /** its picture turned this far (degrees, clockwise: CSS's `transform: rotate()` on an icon) */
  turn?: number;
  /** a picture painted across the box inside its border (`w` by `h` px of the art), under what's in it and its ring */
  paint?: (element: Element, w: number, h: number) => Painted | null;
  /** what changes while the pointer's over it or pressing it (CSS's `:hover`; `lit`: `filter: brightness()`) */
  hover?: { look?: PanelLook; text?: SheetText; lit?: number; ring?: string };
  /** its opacity and its shift eased over this long (s: CSS's `transition: opacity, transform`) */
  ease?: number;
  /** moved this far across and down (px: CSS's `transform: translate()`), laid out where it was */
  shift?: Dyn<[number, number]>;
  /** its opacity running from `from` to `to` and back, each way `period` s (an `infinite alternate` animation) */
  pulse?: { period: number; from: number; to: number };
  /** played once as it takes this rule or shows again (CSS's `animation: name time curve` whose keyframes' `from`
   *  sets them): from `opacity` times its own and moved by `shift` (px) to as it stands, over `time` s */
  enters?: Enters;
  /** moved and faded by the page's Web Animations while they run (`element.animate`: the mirror's `animation: none`
   *  stops CSS's alone), read off its computed style: its transform's move (px) and its opacity */
  animated?: boolean;
  /** drawn over everything else of its screen (a `z-index` over its later siblings: the stash filter's panel over
   *  the stash), placed against its parent's box as an absolute box is */
  lift?: boolean;
}

/** An animation played as an element comes in (`Rule.enters`): where it starts, how long it takes, by what curve
 *  (`motion.ts`: CSS's `ease` where none is given). */
export interface Enters {
  time: number;
  opacity?: number;
  shift?: [number, number];
  curve?: (t: number) => number;
}

/** A screen's style sheet: its rules in the cascade's order. */
export type Sheet = readonly Rule[];

/** A text's style with its size times `factor` (a style that sets none inherits its parent's, already scaled). */
const sizedBy = (text: SheetText, factor: number): SheetText =>
  (text.size === undefined ? text : { ...text, size: text.size * factor });

/** A rule's text, as given or worked out, with its size times `factor`. */
function dynSizedBy(text: Dyn<SheetText>, factor: number): Dyn<SheetText> {
  if (typeof text !== 'function') return sizedBy(text, factor);
  return (element, round) => sizedBy(text(element, round), factor);
}

/** `sheet` with every text's size times `factor` (its rules', what they put after or before an element, and as it's
 *  hovered), its boxes as they were: a screen's words made larger alone (the guide's, from play: "lets also increase
 *  fonts"). A box sized to its words grows with them; one of a fixed size keeps it, and its words are `kept` as the
 *  stylesheet sizes them (the guide's styles' table: its names in places as wide as their pictures spilled out). */
export function textScaled(sheet: Sheet, factor: number, kept: (rule: Rule) => boolean = () => false): Sheet {
  return sheet.map((rule) => {
    if (kept(rule)) return rule;
    const scaled: Rule = { ...rule };
    if (rule.text) scaled.text = dynSizedBy(rule.text, factor);
    if (rule.after?.text) scaled.after = { ...rule.after, text: sizedBy(rule.after.text, factor) };
    if (rule.before?.text) scaled.before = { ...rule.before, text: sizedBy(rule.before.text, factor) };
    if (rule.hover?.text) scaled.hover = { ...rule.hover, text: sizedBy(rule.hover.text, factor) };
    return scaled;
  });
}

/** what CSS lays out inline: an element of these in a text's line is a run of it, not a box of its own */
export const INLINE = new Set(['SPAN', 'B', 'STRONG', 'EM', 'I', 'SMALL', 'S', 'A', 'KBD', 'CODE', 'BR', 'ABBR',
  'TIME']);
/** what's never drawn */
export const SKIPPED = new Set(['TEMPLATE', 'SCRIPT', 'STYLE', 'DEFS']);
/** the text every tree starts from (the page's body: its face, the browser's 16 px, the theme's ink) */
export const BODY: TextStyle = { face: 'body', size: 16, color: INK };

/** The value of `value` now, for `element` in `round`. */
export function now<T>(value: Dyn<T>, element: Element, round: Panel | null): T {
  return typeof value === 'function' ? (value as (e: Element, r: Panel | null) => T)(element, round) : value;
}

/** `fields` with each of `before` it hasn't now given back as none (a style keeps the fields it isn't given). */
export function whole<T extends object>(fields: T, before: string[]): T {
  let missing = false;
  for (let i = 0; i < before.length; i++) {
    if (!(before[i] in fields)) { missing = true; break; }
  }
  if (!missing) return fields;
  const out: Record<string, unknown> = { ...(fields as Record<string, unknown>) };
  for (let i = 0; i < before.length; i++) {
    const key = before[i];
    if (!(key in out)) out[key] = undefined;
  }
  return out as T;
}

/** Whether `element` is a line of text: words of its own, or only inline elements in it. */
export function isText(element: Element): boolean {
  // (a select is the words of its option chosen, as a rule's `says` gives them: its options are its list's, drawn
  // apart as it opens, `ui/altSelectSheet.ts`)
  if (element instanceof HTMLSelectElement) return true;
  let words = false;
  for (const child of element.childNodes) {
    if (child.nodeType === Node.TEXT_NODE && (child.textContent ?? '').trim()) words = true;
    else if (child instanceof Element && !INLINE.has(child.tagName) && !SKIPPED.has(child.tagName.toUpperCase())) {
      return false;
    }
  }
  return words || [...element.children].some((child) => INLINE.has(child.tagName) && child.textContent?.trim());
}

/** What an element's rules depend on: its own name, classes and attributes, its `style` only where `styled` (a sheet
 *  with rules on it: a placed element's style changes as it moves, matched again at each move). When `keepClasses` is
 *  given (building the ancestor key passed to children), classes outside `keepClasses` are omitted. */
export function ownKey(element: Element, styled = false, keepClasses?: ReadonlySet<string>,
  named?: ReadonlySet<string>): string {
  let key = element.tagName;
  for (const attribute of element.attributes) {
    // The mutation watcher already skips these. Waking a panel for its fade must not
    // sneak aria-hidden into every child's key when no selector reads that attribute.
    if (named && undrawn(attribute.name, named)) continue;
    if (!styled && attribute.name === 'style') continue;
    // CSS-only flags set by kitShown. A modal toggle shouldn't evict matches for every other panel.
    if (element.tagName === 'BODY' && (attribute.name === 'data-kit-modal' || attribute.name === 'data-kit-screen')) continue;
    if (element.tagName === 'BODY' && attribute.name === 'class') {
      const classes = sheetBody(attribute.value);
      if (classes) key += ` class=${classes}`;
      continue;
    }
    // (the page's own cursor hidden under a charge's, `ui/chargeMark.ts`; the window's size moving, `ui/scale.ts`)
    if (element.tagName === 'HTML'
      && (attribute.name === 'data-kit-charging' || attribute.name === 'data-kit-resizing')) continue;
    if (keepClasses && attribute.name === 'class') {
      let kept = '';
      for (const cls of element.classList) if (keepClasses.has(cls)) kept += ` ${cls}`;
      if (kept) key += ` class=${kept}`;
      continue;
    }
    key += ` ${attribute.name}=${attribute.value}`;
  }
  if ((element as HTMLButtonElement).disabled) key += ' :disabled';
  return key;
}

/** What the rules of an element at the root of a screen depend on round it: its ancestors' keys. */
export function aroundKey(element: Element): string {
  let key = '';
  for (let at = element.parentElement; at; at = at.parentElement) key = `${ownKey(at)}>${key}`;
  return key;
}

/** `colour` brightened `by`, as CSS's `brightness()` filter on it (a `#rrggbb`, `rgb()` or `rgba()`). */
export function lit(colour: string, by: number): string {
  const hex = /^#([0-9a-f]{6})$/i.exec(colour);
  const parts = hex
    ? [0, 2, 4].map((at) => parseInt(hex[1].slice(at, at + 2), 16)).concat(1)
    : (/rgba?\(([^)]+)\)/.exec(colour)?.[1].split(',').map(Number) ?? null);
  if (!parts) return colour;
  const [r, g, b] = parts.slice(0, 3).map((value) => Math.min(255, Math.round(value * by)));
  return `rgba(${r},${g},${b},${parts[3] ?? 1})`;
}

/** `look` brightened `by` (its fills and its border). */
export function litLook(look: PanelLook, by: number): PanelLook {
  const fill = look.fill;
  const lighter = Array.isArray(fill) ? [lit(fill[0], by), lit(fill[1], by)] as [string, string]
    : fill ? lit(fill, by) : fill;
  return { ...look, fill: lighter, border: look.border ? lit(look.border, by) : look.border };
}

/** CSS's `outline`: its colour, its width (px), how far outside the box it stands (px: less than nothing, inside
 *  it) and, dashed, each dash's length (Chrome's is three times the width). */
export interface Outline {
  color: string;
  width: number;
  offset: number;
  dash?: number;
}

/** The style an element's rules give it, gathered in the cascade's order. */
export interface Gathered {
  box: PanelStyle;
  look: PanelLook;
  text: TextStyle & SheetText;
  ring?: string;
  outline?: Outline | null;
  brackets: boolean;
  picture?: [number, number, 'stretch'?];
  marks: Mark[];
  turn: number;
  paint?: Rule['paint'];
  flex: boolean;
  after?: Rule['after'];
  before?: Rule['before'];
  says?: string;
  hits?: boolean;
  shut?: boolean;
  finger?: Finger;
  scrolls: boolean | 'across' | 'bar';
  inSteps: boolean;
  blocks: boolean;
  ease: number;
  shift: [number, number];
  pulse?: Rule['pulse'];
  enters?: Enters;
  animated?: boolean;
  lift: boolean;
}
