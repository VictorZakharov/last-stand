// A screen of the page's drawn by the kit as a typed style sheet (#973: the lobby's and the menus' screens, whose markup
// is many elements written by the game's code): each rule of the SCSS ported rule for rule, keyed by its own selector
// (`Rule.at` in `sheetRules.ts`, matched by the page's `Element.matches`, so `.seg button.active` or
// `#vcard[data-page="pvp"]` mean what they meant), its declarations as the kit's layout, look and text. A `SheetTree`
// follows an element of the page's, kept out of sight (`.kit-mirror`), each frame: a panel for each element, its text
// as styled runs, its SVG icons as pictures, and the pointer's events over it told to the page's element drawn there
// (`forward.ts`). The game's code writes the page's markup and listens to its events as before.
//
// What CSS does that a rule says by hand: text's inheritance (`text` passes down the tree, as CSS's font and colour
// do), an inset ring (`ring`), the ornamented frame's corner brackets (`brackets`), a `:hover` (`hover`), a transition
// (`ease`, `shift`), a looping animation of the opacity (`pulse`), an animation played as an element comes in
// (`enters`: CSS's `animation` from an opacity and an offset), a `z-index` over later siblings (`lift`). The
// cascade is the sheet's order: a later rule wins, so a port lists its rules as the SCSS's specificity orders them.
import { KeptText } from './keptText';
import { anchorsIn, awaitedBoxes, decorate, dimmed, drawPicture, isField, markNode, stopFields, type Node } from './sheetNode';
import { RuleIndex } from './ruleIndex';
import { Switches, attributesNamed, undrawn } from './sheetReads';
import { sameValue } from './panelCompare';
import { elementUnder, showHovers } from './sheetHits';
import { readingAs, readingFor } from './widthReads';
import { environmentChanged, runsOnTheClock, takeMutations, takeUnlaid, watchTree, type ChangeKind } from './sheetDirty';
import { Panel, kitFrame, kitSent, onFrame, type Scaled } from './panel';
import { CURSOR, standIn, wantCursor } from './press';
import { forwards, unforward, type Forwarded } from './forward';
import { RunLine, runsOf, type RunStyle } from './runs';
import { textField, type FieldInput } from './field';
import { isSlider, isTicked, slider, tickBox } from './formControls';
import { isScrolling, scrolls } from './scroll';
import { scrollBar } from './scrollBar';
import { collapseFlow, fitSaid, fitText, flowOf } from './sheetFlow';
import { sizeMoving, uiScales } from '../scale';
import { BODY, SKIPPED, aroundKey, isText, now, ownKey, whole, type Gathered, type Mark, type Rule, type Sheet,
  type SheetText } from './sheetRules';
import { animatedNow, entering, gather, step } from './sheetParts';
import {
  HOLD_SIZES, HOLD_STEPPED, LAID_AFTER, canHold, emptyHold, heldLook, heldSize, holdSizes, release, standStill, type Hold,
} from './sheetHold';
import { takeWrittenSame } from './sheetAdopt';
import {
  aheadPace, countFollowed, countMatched, frameElapsedMs, labelsWaiting, layoutReads, markSheetDeferred, markSheetTickRan,
  sheetTicksRanNow,
} from './kitCounts';
import { PIPELINES } from '../../engine/pipelinesAside';
import { now as clock, reducedMotion } from './motion';
import { holdLayout, type PanelStyle } from '../../engine/ui';
import { perfClock } from '../../core/perfClock';
import { lastFrameMs } from '../../perf/frameParts';
import type { TextStyle } from '../overlay/paint';

export type { Dyn, Painted, Rule, Sheet, SheetText } from './sheetRules';

/** the nodes inside a panel made in steps (`inSteps`) followed for the first time in a frame, the rest left for the frames after:
 *  a guide's hero page is some 1,900 elements, each 0.1 ms or so to follow the first time, and made in one frame it
 *  held the page 300 ms (`lab guide`, #973); its top, which shows, is made first (80 a frame were 112 to 140 ms
 *  of its opening frame with its entries list made whole; 50, the list in steps too: 67 to 75) */
const FIRST_A_FRAME = 50;
/** and of those, made only while the frame has spent less than this on them (ms, by the game's clock), past the
 *  first `FIRST_LEAST`: 50 a frame were 8 ms of each frame the guide's hero page was made in, with its texts' paints
 *  and the scene 15 to 25 ms, under 144 a second for the 40 frames it took. Under a harness's still clock, 50. */
const STEPS_MS = 1.5;
const FIRST_LEAST = 8;
// A closed menu can use more of a covered frame. After reveal leave room for
// the scene, but still advance on slower devices. Opening it bypasses this limit.
const COVERED_STEPS_MS = 4;
/** the frames in a row a closed menu may give way in, to a slow frame or to other sheets' work, before it takes a step
 *  all the same: where every frame ran long it gave way for good, and was made whole in the frame it opened in */
const SKIP_MOST = 3;
// A busy frame needs *less* hidden work. Share a small slice across unseen trees after reveal.
const UNSEEN_MS = 0.55;
/** whether a closed menu's elements are all made before any is followed again (`making`, `passedBy`): off is `lab kit`'s
 *  canary `ahead` */
export const PASSES_MADE = { on: true };

/** Whether `node` and everything in it were followed once, and none of it changed its children since. A panel whose
 *  children wait for a later frame (`followKidsOf`) has none yet, and isn't. */
function allMade(node: Node): boolean {
  if (!node.followed || node.kidsDirty) return false;
  if (!node.kids.length) return !node.lively || !node.element.childElementCount || !!node.words;
  return node.kids.every(allMade);
}

/** the trees whose first build was left for the frames after (`FIRST_A_FRAME`) */
const UNFINISHED = new Set<SheetTree>();
/** Whether some tree's first build is still going on (the lab's, before it pictures the screen). */
export const treesUnfinished = (): boolean => UNFINISHED.size > 0;
/** Lab diagnostic, only read on a timeout. */
export const unfinishedSheets = (): string[] => Array.from(UNFINISHED, tree => tree.progress());
/** the trees holding a rewrite till its new nodes are ready (`sheetHold.ts`) */
const HOLDING = new Set<SheetTree>();
/** Whether some tree holds a rewrite (the lab's, before it reads a screen as settled). */
export const treesHolding = (tree?: SheetTree): boolean => tree ? HOLDING.has(tree) : HOLDING.size > 0;

/**
 * A text field's own layout, a line along a row where its words stand, sent in its box's one style: an element's box
 * is a column unless its rules say (a column's centring stood the room name's words in the field's middle). Set by a
 * second style after the box's, each follow sent its box as a column and then as a row, and a tree that sends
 * anything follows again: every screen with a field (the bug report, the chat, a room's name) followed every frame.
 */
function fieldBox(input: FieldInput, text: TextStyle & SheetText): PanelStyle {
  const area = input instanceof HTMLTextAreaElement;
  const justify = text.align === 'center' ? 'center' : text.align === 'end' ? 'end' : 'start';
  return { overflow: 'hidden', direction: 'row', alignItems: area ? 'start' : 'center', justify };
}

/** Indices in `values` forming a longest strictly increasing subsequence: panels at those indices are already in
 *  relative order and need no `moveBefore` call (inserting or removing one stash item sends 0–1 moves instead of 60). */
function keepInOrder(values: number[]): Set<number> {
  const tails: number[] = [];
  const prev = new Int32Array(values.length).fill(-1);
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v < 0) continue;
    let lo = 0, hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (values[tails[mid]] < v) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0) prev[i] = tails[lo - 1];
    tails[lo] = i;
  }
  const keep = new Set<number>();
  for (let at = tails.length ? tails[tails.length - 1] : -1; at >= 0; at = prev[at]) keep.add(at);
  return keep;
}

/** Whether `element`'s children are a keyed list (`data-kit-keyed` on it: the stash's cells): each child's element
 *  is its own from one writing of the list to the next, so a child still in the list keeps its panel as the list
 *  changes (`followKeyed`), and a change of one child follows that child alone. The page says so only of a list
 *  whose rules read no child by its place among the others. */
function keyedList(element: Element): boolean {
  return (element as HTMLElement).dataset?.kitKeyed !== undefined;
}

/** Whether children followed with `was` are followed with the same as `now` (their text, key, pointer and blocks).
 *  Whether they're made in steps isn't part of it: that's read as they're followed (`stepsDepth`), and only a child
 *  not made yet waits on it. Counted, a pause page shown or hidden had all its 500 children followed again (the
 *  What's new tab's click, 63 ms of a frame in the installed Chrome, #1557). */
function sameKids(was: NonNullable<Node['kidsWith']>, now: NonNullable<Node['kidsWith']>): boolean {
  return was.key === now.key && was.hits === now.hits && was.blocks === now.blocks
    && sameValue(was.text, now.text);
}

/** Rule fields other than `at`, `when`, and `marks`: a rule with none of these only affects corner marks. */
const NON_MARKS_KEYS = new Set(['box', 'look', 'text', 'ring', 'outline', 'brackets', 'paint', 'picture',
  'hover', 'hits', 'shut', 'finger', 'scrolls', 'flex', 'blocks', 'inSteps', 'lift', 'ease', 'shift', 'pulse', 'enters',
  'animated', 'after', 'before', 'says', 'turn', 'apart']);
const marksOnlyCache = new WeakMap<Rule, boolean>();

function isMarksOnly(rule: Rule): boolean {
  let cached = marksOnlyCache.get(rule);
  if (cached !== undefined) return cached;
  cached = Boolean(rule.marks) && !Object.keys(rule).some((k) => NON_MARKS_KEYS.has(k));
  marksOnlyCache.set(rule, cached);
  return cached;
}

/** Whether every rule added or removed between `prev` and `next` affects only `marks`. */
function onlyMarksDiffer(prev: Rule[], next: Rule[]): boolean {
  for (let i = 0; i < prev.length; i++) {
    const r = prev[i];
    if (!next.includes(r) && !isMarksOnly(r)) return false;
  }
  for (let i = 0; i < next.length; i++) {
    const r = next[i];
    if (!prev.includes(r) && !isMarksOnly(r)) return false;
  }
  return true;
}

/** elements made whole and kept out of sight: nothing in them is followed on till they show (`restUnseen`) */
const resting = new WeakSet<Element>();
/** `element`, made whole and kept ready out of sight, left as it is while its tree follows on (`rests`), or followed
 *  as any other again: what reads its own box is followed on each frame its tree sends anything, and with six pages of
 *  the guide's kept ready those were 5 ms of each frame one of them was turned to. */
export function restUnseen(element: Element, rests: boolean): void {
  if (rests) resting.add(element);
  else resting.delete(element);
}

/** A screen of the page's drawn by the kit, following its element each frame. */
export class SheetTree implements Forwarded {
  readonly root: Node;

  /** A snapshot for lab failures. Only walk the tree when asked. */
  progress(): string {
    let total = 0, made = 0, settled = 0;
    const visit = (node: Node) => {
      total++;
      if (node.followed) made++;
      if (node.settled) settled++;
      node.kids.forEach(visit);
    };
    visit(this.root);
    return `${this.root.element.id} ${this.preparation} round ${this.paceRound}, ${made}/${total} made, `
      + `${settled} settled, ${this.firstFollows} new, ${this.paceNodes} followed, resizing ${sizeMoving()}`;
  }
  /** the panel over the whole screen a lifted node stands in, made after the root's so drawn over it */
  private readonly top: Panel;
  private readonly stop: () => void;
  /** whether a rule reads an inline style (`[style*=...]`): the elements' keys then hold their styles */
  private readonly styled: boolean;
  /** whether a rule matches an ancestor's inline style (`[style*=...] .child`) */
  private ancestorStyled: boolean;
  /** whether a rule matches an ancestor's attribute (`[attr] .child`): if not, root attribute changes wake root alone */
  private rootAttrAffectsKids: boolean;
  /** the rules each inline element in a line matched, for the key it matched by */
  private readonly inlineMatched = new WeakMap<Element, { key: string; rules: Rule[] }>();
  /** whether it follows its element this frame (`sheetDirty.ts`: told so as what it reads changes) */
  private dirty = true;
  /** whether it follows its element whole this frame (told so as what it reads changes), else only what isn't settled
   *  (`followSome`: it follows on alone, after a frame that sent anything) */
  private whole = true;
  /** whether this frame follows only what isn't settled (`followSome`) */
  private some = false;
  private readonly forget: () => void;
  /** its nodes with a box ticked or a slider, followed every frame (code sets `checked` and `value` unannounced) */
  private readonly controlled = new Set<Node>();
  /** its rules by what their selectors' last parts name: an element tested against those alone */
  private index: RuleIndex;
  /** how many times rules were planted or taken out (`plant`): part of every match's key, so each is matched afresh */
  private planted = 0;
  /** its rules that keep an element apart from its parent's boxes (`apart`), indexed by selector target */
  private readonly apart: RuleIndex | null;
  /** the nodes inside a panel made in steps followed for the first time this frame, and whether some were left for the
   *  next (`FIRST_A_FRAME`) */
  private firstFollows = 0;
  /** each element's node (none for a run of words), and how many nodes followed whole the node followed is inside */
  private readonly nodeOf = new WeakMap<Element, Node>();
  private wholeDepth = 0;
  /** when this frame's first follows inside a panel made in steps began (by the game's clock) */
  private stepsBegan = 0;
  private unfinished = false;
  /** A layout read now would mix children already followed with those left for the next frame. */
  get unfinishedLayout(): boolean { return this.unfinished; }
  /** this frame's first node left for a later frame's steps (`firstFollowed`), none while none was */
  private firstWaiting: Node | null = null;
  /** a rewrite held while its new nodes get ready (`sheetHold.ts`): none while nothing is */
  private hold: Hold | null = null;
  /** how many panels made in steps (`inSteps`), laid out as blocks (`blocks`), and unseen subtrees (`node.shut` or a
   *  hidden prepared sheet's root) the node followed is inside */
  private stepsDepth = 0;
  private blocksDepth = 0;
  private unseenDepth = 0;
  /** when this frame's paced re-follows inside an unseen subtree began, and how many ran */
  private paceBegan = 0;
  private paceNodes = 0;
  private stepMs = STEPS_MS;
  private skipped = 0;

  /** whether any rule in this sheet uses `:has(` (mutations must then also mark ancestors lively) */
  private hasHasRule: boolean;
  /** the classes of its own element its rules read by `under`, and the attributes its selectors name */
  private readonly switches: Switches;
  private named: Set<string>;

  /** `element` (kept out of sight) drawn by `sheet` in a panel inside `parent` (none: on the screen), its px those
   *  of `scaled`; `base` the text it starts from. */
  constructor(element: Element, private sheet: Sheet, private readonly scaled: Scaled,
    parent: Panel | null = null, private readonly base: TextStyle = BODY, private readonly noHold = false) {
    this.styled = sheet.some((rule) => rule.at.includes('[style'));
    this.ancestorStyled = sheet.some((rule) => /\[style[^\]]*\].*[\s>+~]/.test(rule.at));
    this.rootAttrAffectsKids = sheet.some((rule) => /\[[^\]]*\].*[\s>+~]/.test(rule.at));
    this.hasHasRule = sheet.some((rule) => rule.at.includes(':has('));
    this.switches = new Switches(element);
    this.sheet = this.switches.compiled(sheet);
    this.named = attributesNamed(sheet);
    this.index = new RuleIndex(this.sheet);
    const apart = sheet.filter((rule) => rule.apart);
    this.apart = apart.length ? new RuleIndex(apart) : null;
    const room = parent ?? new Panel(null, { position: 'absolute', inset: 0 }, {}, scaled);
    this.root = this.make(element, room);
    // (after the root in its room, so drawn over it)
    this.top = new Panel(room, { position: 'absolute', inset: 0 }, {}, scaled);
    standIn(element, this.root.panel);
    this.stop = onFrame(() => this.tick());
    this.forget = watchTree({
      element,
      again: () => this.refresh(),
      on: () => { this.dirty = true; },
      changed: (target, childrenChanged) => this.changed(target, childrenChanged),
      passesBy: (attribute) => undrawn(attribute, this.named),
    });
    forwards(this);
  }

  /** A setting read by this sheet's layout rules changed outside its markup. */
  refresh(): void {
    this.dirty = this.whole = true;
  }

  private preparation: 'building' | 'ready' | undefined;
  /** whether it was built whole once, ahead or shown: prepared again as it closes, it's followed on, not rebuilt */
  private builtOnce = false;
  /** whether a closed menu being built still has elements never followed: they're made first, what's made already
   *  passed by (`passedBy`). Followed again in every step for the boxes it read, it took most of each one, and the
   *  menu was still being built 25 s into the village. */
  private making = false;
  private madeAll = false;
  /** the round of paced follows of what's unseen under way: a round takes as many frames as it needs, and what it
   *  followed to its end isn't followed again till the next (`passedBy`). Begun from the top each frame, the rows that
   *  read their boxes took every step, and what stood below them was left for the frame the menu opened in. */
  private paceRound = 1;
  private paced = false;
  private changedDuringRound = false;

  /** Build a closed menu in steps, keeping its first page painted until opened. The root is laid out unseen
   *  (opacity 0, which takes no hits), so what its first page works out from its boxes is done before it opens: kept
   *  display:none, What's new marked its columns and fitted its pager on screen as the menu first opened on it, the
   *  pager taking 60 px from the list and its lines moving into other columns (#1557). Opening it interrupts the
   *  preparation. Called again as it closes, it's laid out unseen on from where it stands (a row hidden by a run
   *  while it was closed moved What's new's columns as it next opened). */
  prepareHidden(): void {
    if (!this.root.element.classList.contains('hidden')) return;
    // Nothing remains on screen to bridge a rewrite. A hold also disables the unseen work
    // budget, so retire one left by a page that was being replaced as the menu closed.
    if (this.hold) {
      release(this.hold);
      this.hold = null;
      HOLDING.delete(this);
    }
    this.panel.paintedUnshown(true);
    if (this.builtOnce) {
      this.preparation = 'ready';
      this.dirty = true;
      this.wake(this.root);
      return;
    }
    this.preparation = 'building';
    this.refresh();
  }

  /** `rules` laid over its own until the call it returns takes them out: a lab canary's fault, drawn by the engine
   *  (a style planted on the page reaches nothing it draws). */
  plant(rules: Sheet): () => void {
    const own = this.sheet;
    this.relist([...own, ...rules]);
    return () => this.relist(own);
  }

  /** Its rules from now on, every element matched afresh. */
  private relist(sheet: Sheet): void {
    this.sheet = this.switches.compiled(sheet);
    this.ancestorStyled = sheet.some((rule) => /\[style[^\]]*\].*[\s>+~]/.test(rule.at));
    this.rootAttrAffectsKids = sheet.some((rule) => /\[[^\]]*\].*[\s>+~]/.test(rule.at));
    this.hasHasRule = sheet.some((rule) => rule.at.includes(':has('));
    this.named = attributesNamed(sheet);
    this.index = new RuleIndex(this.sheet);
    this.planted += 1;
    this.dirty = this.whole = true;
  }

  /** Told a width read for `node` moved: that node followed again next frame (each round it unsettled, so a frame
   *  following only what isn't settled reaches it), or the whole tree where it was read for none. */
  private readonly againWhole = (node: object | null): void => {
    this.dirty = true;
    if (!node) {
      this.whole = true;
      return;
    }
    this.wake(node as Node);
  };

  /**
   * A mutation of `target` inside its element: the node round it (its parent's, so a rule reading its siblings
   * follows too) followed whole next frame, and every node round that followed again on its own; where none is found
   * still in the tree, the whole tree. Followed whole for each, the guide's page, 1,200 nodes, was 32 to 35 ms of the
   * frame each of its pictures was shown in.
   */
  private changed(target: globalThis.Node, kind: ChangeKind = 'children'): void {
    // (a mutation of its own element comes here for its class or an attribute, never its children: `sheetDirty.ts`)
    this.dirty = true;
    const element = target instanceof Element ? target : target.parentElement;
    if (this.whole && element !== this.root.element) return;
    if (element === this.root.element) {
      // (an attribute no rule reads for what's inside is told as its class is: the two written in one frame are one
      // change, told as the attribute's, and a class lost with it reached nothing under it: the village's map folding
      // away writes its root's style every frame, and its flat sheet stayed whole over the leaves folding under it)
      const told = kind === 'attr' && !this.rootAttrAffectsKids ? 'class' : kind;
      if (!this.rootSwitched(told)) this.whole = true;
      return;
    }
    // (a keyed list, or a child of one: followed again itself, the list's other children passed by, `followKeyed`)
    const inKeyed = element && (keyedList(element) || (element.parentElement && keyedList(element.parentElement)));
    const own = inKeyed ? this.nodeOf.get(element) : undefined;
    if (own && this.reaches(own)) {
      if (kind === 'children') {
        own.kidsDirty = true;
        own.classOnly = false;
        if (!keyedList(element!)) own.wholeAgain = true;
      } else if (kind === 'attr') {
        own.classOnly = false;
      } else {
        if (own.settled) own.classOnly = true;
        if (own.kids.some((k) => k.element instanceof SVGSVGElement
          && (!k.element.classList.contains('item-icon') || k.element.classList.contains('placeholder')))) {
          own.wholeAgain = true;
          own.classOnly = false;
        }
      }
      own.lively = true;
      own.settled = false;
      for (let at = own.followedWith?.round; at; at = at.followedWith?.round) {
        at.settled = false;
        if (this.hasHasRule) at.lively = true;
      }
      return;
    }
    let node: Node | undefined;
    let under = element;
    for (let at = element?.parentElement ?? element; at && !node; at = at.parentElement) {
      node = this.nodeOf.get(at);
      if (at === this.root.element) break;
      if (!node) under = at;
    }
    if (!node || !this.reaches(node)) {
      this.whole = true;
      return;
    }
    // (in a child of a keyed list not made yet: the list makes it, and its other children are passed by. Followed
    // whole for it, the guide's pages kept made were all followed again, 929 nodes, as one more was put in)
    const inNew = under !== null && under !== node.element && keyedList(node.element);
    if (kind === 'children' || inNew) node.kidsDirty = true;
    node.classOnly = false;
    if (!inNew) node.wholeAgain = true;
    node.lively = true;
    node.settled = false;
    for (let at = node.followedWith?.round; at; at = at.followedWith?.round) {
      at.settled = false;
      if (this.hasHasRule) at.lively = true;
    }
  }

  /**
   * Its own element's class changed: where only switches were toggled (`Rule.under`, `sheetReads.ts`), the root and
   * the nodes under them are followed again and true is returned; false where the tree must follow whole (another
   * class, which a selector may read, or an attribute).
   */
  private rootSwitched(kind: ChangeKind): boolean {
    const under = this.switches.toggled((node) => this.reaches(node));
    if (this.whole) return true;
    if (kind !== 'class' || !under) return false;
    this.wake(this.root);
    for (const node of under) this.wake(node);
    return true;
  }

  /** `node` followed again next frame, reached through every node round it. */
  private wake(node: Node): void {
    node.lively = true;
    for (let at: Node | null | undefined = node; at; at = at.followedWith?.round) at.settled = false;
  }

  /** Whether `node` is still in the tree: neither it nor any round above it was removed, reaching the root. */
  private reaches(node: Node): boolean {
    let at: Node = node;
    if (at.panel.gone) return false;
    for (let round = at.followedWith?.round; round; round = at.followedWith?.round) {
      if (round.panel.gone) return false;
      at = round;
    }
    return at === this.root;
  }

  /** Checkbox and slider values are DOM properties. Following only unsettled branches would skip a
   *  changed value or stop its animation while another part of the same screen is moving. */
  private followControls(): void {
    for (const node of this.controlled) node.control!.follow();
  }

  /** A frame: its element followed where something it reads may have changed, and again the frame after one that
   *  sent the engine anything (a layout read back, an easing), until one sends nothing; else its controls alone. */
  private tick(): void {
    takeMutations();
    const envChanged = environmentChanged();
    if (!this.dirty && !this.unfinished && !envChanged) {
      this.followControls();
      return;
    }
    const preparing = this.preparation === 'building' && this.root.element.classList.contains('hidden');
    this.making = PASSES_MADE.on && preparing && !this.madeAll && !this.hold;
    // (a whole follow waits till every element is made: followed again from the top each time, none got further)
    const wholeWaits = this.making && (this.whole || envChanged);
    const whole = !wholeWaits && (this.whole || envChanged);
    if (wholeWaits) this.whole = true;
    const classes = this.root.element.classList;
    const unseen = (!!this.preparation && classes.contains('hidden')) || classes.contains('stowed');
    const busy = !PIPELINES.booting && unseen && lastFrameMs() + STEPS_MS > 1000 / 144;
    this.stepMs = preparing && PIPELINES.booting ? COVERED_STEPS_MS : busy ? UNSEEN_MS : STEPS_MS;
    // Opening always wins. Only defer an already hidden tree, never the change that hides it.
    const spent = PIPELINES.booting ? sheetTicksRanNow() > 0 && frameElapsedMs() >= 12
      : unseen && this.unfinished && frameElapsedMs() >= this.stepMs;
    if (!this.hold && spent && this.skipped < SKIP_MOST) {
      this.skipped++;
      if (envChanged) this.dirty = true;
      if (whole) this.whole = true;
      markSheetDeferred();
      return;
    }
    this.skipped = 0;
    markSheetTickRan();
    // Continuing an unfinished pass is independent of invalidation. Remember an
    // actual change in case it affects a sibling already visited in this round.
    if (this.unfinished && (this.dirty || envChanged)) this.changedDuringRound = true;
    this.dirty = false;
    this.whole = wholeWaits;
    this.firstFollows = 0;
    this.paceNodes = 0;
    this.unfinished = false;
    this.firstWaiting = null;
    const before = kitSent();
    takeUnlaid();
    // (what waits for its box is this follow's own: another tree's is said to it)
    awaitedBoxes();
    this.some = !whole;
    // (as the tree a width it reads tells to follow whole as the width moves: `widthReads.ts`)
    if (whole) readingAs(this.againWhole, () => holdLayout(() => this.follow(this.root, this.base,
      aroundKey(this.root.element), false, null)));
    else readingAs(this.againWhole, () => holdLayout(() => this.followSome(this.root)));
    this.some = false;
    this.followControls();
    if (!this.unfinished) {
      this.paceRound++;
      // Repeating solely because the pass spanned frames kept the closed pause
      // menu visiting the same rows forever, even after a round that sent nothing.
      if (this.paced && this.changedDuringRound) this.dirty = true;
      this.paced = false;
      this.changedDuringRound = false;
    }
    if (this.making && !this.unfinished) this.madeAll = true;
    this.making = false;
    if (this.preparation === 'building' && !this.unfinished) {
      // (built: its children no longer made in steps, followed where they change while it's closed, and those passed
      // by as it was made)
      this.preparation = 'ready';
      this.builtOnce = true;
      // Only the root's inSteps flag changed. A whole pass visits every settled
      // control and news row again, at the expense of the first village frames.
      this.wake(this.root);
      this.dirty = true;
    }
    this.panel.buildingUnseen(this.unfinished && !!this.preparation && classes.contains('hidden'));
    const sent = takeUnlaid() || kitSent() !== before;
    if (sent) this.dirty = true;
    if (this.unfinished) UNFINISHED.add(this);
    else UNFINISHED.delete(this);
    // (ready a frame after its words are painted, their sizes laid out: waiting for a frame that sends nothing, a
    // screen with anything moving in it, a spinner, was held its whole HOLD_MOST, and a tab showed seconds late. A
    // page still made in steps is ready once what's made reaches past what's seen: held till it was made whole, a
    // hero's guide page showed 8 frames after its click, `lab ui --states guideSwitch`)
    // (and its painted pictures made: a picture sized by its box is made the follow after the box is laid out)
    const boxesAwaited = awaitedBoxes();
    // (and, of a page made in steps, the words written this very frame, asked of the screen from its root, so those out
    // of a scroll's view aren't waited for: the labels' own count is of the frame before. It wrote its last lines in
    // sight and was let go in the same frame, and on a phone a foe's page showed two frames without its words, 1% of
    // the frame, `lab ui --states guideSwitch --screen 844x390@3`. A page made whole says all it has at once, painted
    // the same frame: asked too, Play together's room opened a frame later, `coopOpenRoom`)
    if (this.hold) {
      const wordsAwaited = this.hold.most === HOLD_STEPPED && this.panel.waitsPaint;
      this.letGo((!this.unfinished || this.seenMade()) && !labelsWaiting() && !boxesAwaited && !wordsAwaited);
    }
    if (this.hold) HOLDING.add(this);
    else HOLDING.delete(this);
  }

  /** Whether all of a page made in steps that can be seen is made: the first element still waiting stands past the
   *  foot of the panel that scrolls it, or of the window (as last laid out: `inSteps` is only where what's above
   *  doesn't move as it fills). */
  private seenMade(): boolean {
    const waiting = this.firstWaiting?.panel.rect();
    if (!waiting) return false;
    let foot = innerHeight;
    for (let round = this.firstWaiting!.panel.parent; round; round = round.parent) {
      if (!isScrolling(round)) continue;
      const box = round.rect();
      if (box) foot = Math.min(foot, box.y + box.h);
      break;
    }
    return waiting.y >= foot;
  }

  /** The held rewrite let go once its new nodes are ready (`ready`) or it's been held its most frames: the panels
   *  replaced taken away and the new ones shown, in one frame. */
  private letGo(painted: boolean): void {
    const hold = this.hold!;
    hold.frames++;
    hold.painted = painted ? hold.painted + 1 : 0;
    if (hold.painted < LAID_AFTER && hold.frames < hold.most) {
      this.dirty = true;
      return;
    }
    release(hold);
    this.hold = null;
    this.dirty = true;
  }

  /** Whether `element`'s own part of it is made: everything in it followed, and its words and pictures painted, in
   *  sight or kept ready out of it. */
  made(element: Element): boolean {
    const node = this.nodeOf.get(element);
    return !!node && allMade(node) && !node.panel.waitsPaint;
  }

  /** The deepest element taking the pointer drawn under (`x`, `y`) css px (the last drawn of those that meet). */
  elementAt(x: number, y: number): Element | null {
    return elementUnder(this.root, x, y);
  }

  /** Each node shown as the pointer stands: over it or what's in it (CSS's `:hover`), pressing it (`:active`). */
  hovers(over: Element | null, pressed: Element | null): void {
    const changed: Node[] = [];
    showHovers(this.root, over, pressed, changed);
    // (each followed again: a frame that follows only what isn't settled passed a settled button by, and its
    // `:hover` never showed, `lab dev`'s hovered control)
    for (const node of changed) this.wake(node);
    if (changed.length) this.dirty = true;
    if (over && this.root.element.contains(over)) {
      // (a divider's resize cursor is the engine's split's: `press.ts`)
      const hand = over.closest('button:not(:disabled), [draggable="true"], a, label, select');
      wantCursor(hand ? CURSOR.hand : '');
    }
  }

  /** The panel standing for the screen's element. */
  get panel(): Panel {
    return this.root.panel;
  }

  /** Taken away, the page's element left as it is. */
  remove(): void {
    UNFINISHED.delete(this);
    HOLDING.delete(this);
    this.stop();
    this.forget();
    this.uncontrol(this.root);
    stopFields(this.root);
    unforward(this);
    this.root.panel.remove();
    this.top.remove();
  }

  private make(made: Element | Text, parent: Panel): Node {
    // (at the tree's scale, whatever its room's: a layer's own is the HUD's, which an upright tablet's lobby's is not)
    const panel = new Panel(parent, {}, {}, this.scaled);
    const words = made instanceof Text ? made : null;
    const element = words ? words.parentElement! : (made as Element);
    const node: Node = { element, panel, anchor: null, ring: null, outline: null, brackets: null, painted: null, marks: [], line: null,
      field: null, control: null, words, kept: null, picture: null, kids: [], state: 'none', hits: false, scrolling: false,
      moving: null, given: { box: [], look: [] }, matched: null };
    // (each element's box read where it's drawn: the lab's, the tutorial's ring's; a run of words stands for none)
    if (!words) standIn(element, panel);
    if (!words) this.nodeOf.set(element, node);
    return node;
  }

  /** A run of words beside boxes, in the text round it, its spaces at either end dropped as CSS's are there. */
  private sayWords(node: Node, around: TextStyle & SheetText, hitsRound: boolean): void {
    node.hits = hitsRound;
    node.panel.look({ hits: hitsRound || undefined });
    node.line ??= new RunLine(node.panel);
    const text = (node.words!.textContent ?? '').replace(/\s+/g, ' ').trim();
    node.line.set([{ text, style: around }]);
    // (no wider than the box round it, wrapping there as a text's line does: Play together's line before its link
    // ran past its column)
    node.panel.style({ maxWidth: '100%', minWidth: node.line.least });
  }

  /** The rules matching `node`'s element, found again only as its key (its and its ancestors') changes. */
  private rulesOf(node: Node, parentKey: string): Rule[] {
    const key = `${parentKey}|${this.planted}`;
    if (node.matched?.key === key) return node.matched.rules;
    countMatched();
    const rules = this.index.matching(node.element, parentKey);
    node.matched = { key, rules };
    return rules;
  }

  /** `node` brought up to its element's markup and classes, its text from `around` (its parent's), inside `round`. */
  private follow(node: Node, around: TextStyle & SheetText, parentKey: string, hitsRound: boolean,
    round: Node | null): void {
    const prev = node.followedWith;
    const prevRules = node.matched?.rules;
    const classOnly = !!node.classOnly;
    node.classOnly = false;
    const wasSettled = !!node.settled && !node.lively && !node.wholeAgain;
    node.followedWith = { around, parentKey, hitsRound, round };
    // (a settled node that received only a `class` mutation — such as `.sitem.up` toggling across 15–20 stash
    // weapons on a gear swap — updates its marks directly when only marks-only rules changed and no descendant-
    // relevant ancestor class changed, skipping `gather`, `style`, `look`, `decorate`, and child traversal)
    if (classOnly && !node.words && !node.kidsDirty && !node.wholeAgain && !this.hold && !this.wholeDepth
      && prev && prev.round === round && prev.parentKey === parentKey && prev.hitsRound === hitsRound
      && prevRules && node.panel.styled.display !== 'none' && sameValue(prev.around, around)) {
      const el = node.element;
      const hidden = (el as HTMLElement).hidden || el.classList.contains('hidden')
        || (el as HTMLElement).style?.display === 'none';
      if (!hidden) {
        const kidsKey = this.childKey(el, parentKey);
        if (!node.kidsWith || node.kidsWith.key === kidsKey) {
          const key = `${parentKey}>${ownKey(el, this.styled)}`;
          const rules = this.rulesOf(node, key);
          if (onlyMarksDiffer(prevRules, rules)) {
            const marks: Mark[] = [];
            for (let i = 0; i < rules.length; i++) {
              const rule = rules[i];
              if (rule.when && !rule.when()) continue;
              if (rule.marks) marks.push(...now(rule.marks, el, round?.panel ?? null));
            }
            markNode(node, marks);
            node.lively = false;
            node.settled = !node.kidsWith || node.kids.every((kid) => kid.settled);
            return;
          }
        }
      }
    }
    // (a settled child whose parent toggled a class like `.sitem.up` needs no re-gather/re-apply when its own
    // matched rules, inherited text, and hits didn't change: skip `.slot-glow` (display: none) and non-placeholder
    // `.item-icon` SVGs, whose width is already watched by `widthReads.ts`)
    if (wasSettled && !node.hiddenByElement && !node.words && prev && prev.round === round && prev.hitsRound === hitsRound
      && prevRules && !this.hold && !this.blocksDepth && sameValue(prev.around, around)) {
      const el = node.element;
      const isHiddenStatic = node.panel.styled.display === 'none'
        && !(el as HTMLElement).hidden && !el.classList.contains('hidden') && (el as HTMLElement).style?.display !== 'none';
      const isItemIcon = el instanceof SVGSVGElement && el.classList.contains('item-icon')
        && !el.classList.contains('placeholder');
      if (isHiddenStatic || isItemIcon) {
        const key = `${parentKey}>${ownKey(el, this.styled)}`;
        const rules = this.rulesOf(node, key);
        if (rules.length === prevRules.length && rules.every((r, i) => r === prevRules[i])
          && !rules.some((r) => r.when || typeof r.box === 'function' || typeof r.look === 'function')) {
          return;
        }
      }
    }
    const reads = layoutReads();
    node.readsFrom = reads;
    node.lively = false;
    node.settled = false;
    node.kidsWas = node.kidsWith;
    node.kidsWith = undefined;
    const outer = readingFor(node);
    const whole = !!node.wholeAgain;
    node.wholeAgain = false;
    if (whole) this.wholeDepth++;
    try {
      this.followOwn(node, around, parentKey, hitsRound, round);
    } finally {
      readingFor(outer);
      if (whole) this.wholeDepth--;
    }
    // (a node with children read its own before them: `followKidsOf`)
    if (!node.kidsWith) node.lively ||= layoutReads() !== reads;
    node.settled = !node.lively && (!node.kidsWith || node.kids.every((kid) => kid.settled));
  }

  /** `follow`'s own work: its rules gathered and sent, then its words, its picture, its control or its children. */
  private followOwn(node: Node, around: TextStyle & SheetText, parentKey: string, hitsRound: boolean,
    round: Node | null): void {
    countFollowed();
    if (this.unseenDepth > 0 && !this.paceNodes++) this.paceBegan = perfClock.now();
    if (node.words) {
      this.sayWords(node, around, hitsRound);
      return;
    }
    const element = node.element;
    const key = `${parentKey}>${ownKey(element, this.styled)}`;
    const rules = this.rulesOf(node, key);
    this.switches.matched(node, rules);
    const style = gather(rules, element, round?.panel ?? null, node.state, around);
    node.hits = style.hits ?? hitsRound;
    node.finger = style.finger;
    if (!!node.shut !== !!style.shut) {
      node.shut = !!style.shut;
      node.panel.shut(node.shut);
    }
    if (style.scrolls && node.scrolling !== style.scrolls) {
      node.scrolling = style.scrolls;
      scrolls(node.panel, style.scrolls === 'across');
      if (style.scrolls === 'bar') scrollBar(node.panel);
    }
    if (style.scrolls) style.box.overflow = style.scrolls === 'across' ? 'across' : 'scroll';
    // (said each frame, shown too: a style keeps the fields it isn't given, and a card hidden once stayed hidden)
    const hidden = (element as HTMLElement).hidden || element.classList.contains('hidden')
      || (element as HTMLElement).style?.display === 'none';
    node.hiddenByElement = !!hidden;
    // (a closed menu being prepared is laid out unseen, whatever a rule says of its `.hidden` (the controls' sheet
    // hides every one): `prepareHidden`)
    const preparing = !!hidden && !!this.preparation && node === this.root;
    if (preparing) {
      style.box.display = 'flex';
      style.look = { ...style.look, opacity: 0, keepsTexts: true };
    }
    else if (hidden) style.box.display = 'none';
    // (claimed again while it shows: an element moved to another tree and back, as the duel's ask into the rack's card
    // and out, kept the other's stand-in, and the lab read the card's page round it)
    else standIn(element, node.panel);
    style.box.display ??= 'flex';
    node.lively = this.move(node, style);
    if (style.lift) this.lift(node, round, style.box.display !== 'none');
    if (node.hits) style.look.hits = true;
    const textLine = !(style.flex && element.children.length) && isText(element);
    const fitsWords = textLine && fitText(node, style.box);
    if (this.blocksDepth > 0 || style.blocks) flowOf(node, style.box, !!style.scrolls);
    if (isField(element)) Object.assign(style.box, fieldBox(element, style.text));
    const sized = this.hold?.sized.get(node);
    if (sized) heldSize(sized, style.box);
    node.panel.style(whole(style.box, node.given.box));
    // (the look sent is the one recorded: a held look's opacity is taken back as the hold lets go)
    const held = this.hold?.fresh.has(node) ?? false;
    if (held) this.hold!.fresh.set(node, style.look);
    const look = held ? heldLook(style.look) : style.look;
    node.panel.look(whole(look, node.given.look));
    node.given = { box: Object.keys(style.box), look: Object.keys(look) };
    if (preparing) {
      // (built in steps; once built, its children still followed where they change, so it opens as it was laid out
      // unseen: left as built, a row a run hides kept What's new's list 20 px shorter than it opened, #1557)
      if (this.preparation === 'building') style.inSteps = true;
    } else if (style.box.display === 'none') {
      // (a whole pass stops here, so what's in it is followed whole once it shows: woken alone by its switch as the
      // menu opened, a tab hidden while the window was resized kept its rows at the size before's spacing)
      if (node.kids.length && (!this.some || this.wholeDepth)) node.wholeAgain = true;
      return;
    } else if (node === this.root) {
      this.builtOnce = true;
      if (this.preparation) {
        this.preparation = undefined;
        node.panel.paintedUnshown(false);
        // (keep `dirty = true` so any unsettled/mutated children finish next frame via `followSome` without forcing a
        // `whole = true` re-follow of all 800+ already-settled nodes across every tab)
        this.dirty = true;
      }
    }
    decorate(node, style);
    if (style.picture || element instanceof SVGSVGElement) drawPicture(node, style.picture, style.turn);
    else if (isField(element)) this.fieldOf(node, element, style.text);
    else if (isTicked(element) || isSlider(element)) {
      node.control ??= isTicked(element) ? tickBox(node.panel, element) : slider(node.panel, element);
      this.controlled.add(node);
    }
    else if (element.tagName === 'PRE') this.sayKept(node, style.text);
    else if (textLine) {
      this.sayText(node, style.text, style.after, style.before, style.says);
      // (a box held at its drawn size keeps it till the hold lets go)
      if (fitsWords && !sized) fitSaid(node, style.box);
    }
    else {
      // (its words gone, the line that said them silenced: a text emptied, `.sd-said` as the study's menu opens, kept
      // saying what it last said)
      if (node.line?.text) node.line.set([]);
      this.followKidsOf(node, style, this.childKey(element, parentKey));
    }
    markNode(node, style.marks);
  }

  private childKey(element: Element, parentKey: string): string {
    return `${parentKey}>${ownKey(element, this.ancestorStyled, this.index.ancestorClasses, this.named)}`;
  }

  /**
   * Only what isn't settled followed (a frame after one that sent anything, nothing it reads having changed): a node
   * that's lively or was never followed whole again, the rest passed through to what in them isn't settled. Followed
   * whole each such frame, a page made in steps (the guide's hero page, 1,900 elements, 50 a frame) followed every
   * node made so far again each frame, 40 to 50 ms a frame for 38 frames.
   */
  private followSome(node: Node): void {
    if (node.settled) return;
    const kids = node.kidsWith;
    const said = node.followedWith;
    if (node.lively || !kids || !said) {
      if (said) this.follow(node, said.around, said.parentKey, said.hitsRound, said.round);
      else this.follow(node, this.base, aroundKey(node.element), false, null);
      return;
    }
    const unseen = node.shut || (node === this.root && !!this.preparation) ? 1 : 0;
    this.stepsDepth += kids.steps ? 1 : 0;
    this.blocksDepth += kids.blocks ? 1 : 0;
    this.unseenDepth += unseen;
    try {
      this.followSomeKids(node, kids);
    } finally {
      this.stepsDepth -= kids.steps ? 1 : 0;
      this.blocksDepth -= kids.blocks ? 1 : 0;
      this.unseenDepth -= unseen;
    }
    if (node.flow) collapseFlow(node);
    node.settled = node.kids.every((kid) => kid.settled);
  }

  /** `node`'s children followed where they aren't settled, those never followed made (`kids`: what they're followed
   *  with, their parent's text, key and pointer). */
  private followSomeKids(node: Node, kids: NonNullable<Node['kidsWith']>): void {
    for (const kid of node.kids) {
      if (kid.settled || resting.has(kid.element) || this.passedBy(kid)) continue;
      if (!this.hold && this.unseenDepth > 0 && this.paceSpent()) {
        this.unfinished = true;
        break;
      }
      if (kid.followed) {
        this.followOn(kid, node, kids);
      } else if (this.firstFollowed(kid)) {
        this.follow(kid, kids.text, kids.key, kids.hits, node);
      }
    }
  }

  /** `kid`, followed before, followed again where it isn't settled, and marked where this round got to its end. */
  private followOn(kid: Node, node: Node, kids: { text: TextStyle & SheetText; key: string; hits: boolean }): void {
    const unfinished = this.unfinished;
    this.unfinished = false;
    if (kid.lively) this.follow(kid, kids.text, kids.key, kids.hits, node);
    else this.followSome(kid);
    if (this.unseenDepth > 0 && !this.unfinished) kid.pacedIn = this.paceRound;
    this.unfinished ||= unfinished;
  }

  /** Its children followed, made in steps where its rule says so, laid out as blocks where it or a panel round it
   *  says so (their margins collapsed once they're followed). */
  private followKidsOf(node: Node, style: Gathered, key: string): void {
    // (a page made in steps inside what's held already: a section's, its list and page both new)
    if (style.inSteps && this.hold) this.hold.most = HOLD_STEPPED;
    // (a panel made in steps begins the frame after its own first: the screen round it, made that frame, is the most
    // a frame takes; the guide's first opening held 100 to 160 ms with its page's first steps in it, `lab guide`)
    if (style.inSteps && node.firstAt === kitFrame()) {
      this.unfinished = true;
      // (its children not followed yet: never settled, or a frame following only what isn't would pass it by)
      node.lively = true;
      return;
    }
    // (a shut panel's or hidden prepared sheet's children wait while the window's size moves, followed whole once it
    // stands: a stowed lobby's inventory/stash or a closed pause menu, unseen, sent 36 to 90 changes a frame of a live
    // resize and filled the label atlas, #1236. Followed as whole: followed on, only its own children were, and what
    // had settled in them kept the size before's spacing, so the pause menu opened scrolled after a resize)
    if ((node.shut || (node === this.root && !!this.preparation)) && sizeMoving()) {
      this.unfinished = true;
      node.lively = true;
      node.wholeAgain = true;
      return;
    }
    const steps = style.inSteps ? 1 : 0;
    const blocks = style.blocks ? 1 : 0;
    const unseen = node.shut || (node === this.root && !!this.preparation) ? 1 : 0;
    node.lively ||= layoutReads() !== node.readsFrom;
    node.kidsWith = { text: style.text, key, hits: node.hits, steps: !!steps, blocks: !!blocks };
    this.stepsDepth += steps;
    this.blocksDepth += blocks;
    this.unseenDepth += unseen;
    try {
      // (a node followed again alone, in a frame that follows only what isn't settled, passes the same to its
      // children: they're followed on where they aren't settled, not whole, as lively boxes in a table were)
      const was = node.kidsWas;
      const kidsDirty = !!node.kidsDirty;
      node.kidsDirty = false;
      if (!kidsDirty && !this.hold && this.some && !this.wholeDepth && was && sameKids(was, node.kidsWith)) {
        this.followSomeKids(node, node.kidsWith);
      } else if (keyedList(node.element)) this.followKeyed(node, style.text, key, node.hits);
      else this.followKids(node, style.text, key, node.hits);
    } finally {
      this.stepsDepth -= steps;
      this.blocksDepth -= blocks;
      this.unseenDepth -= unseen;
    }
    if (node.flow) collapseFlow(node);
  }

  /** Its text field, made the first time it shows, its words in `text` (its placeholder dimmed) where its rules
   *  stand them (`text-align`). */
  private fieldOf(node: Node, input: FieldInput, text: TextStyle & SheetText): void {
    if (!node.field) {
      const placeholder = { ...text, color: dimmed(text.color) };
      node.field = textField(node.panel, input, text, placeholder, true);
    }
  }

  /** Its opacity and shift stepped in their transition, a pulse and its coming in laid over: written into its look
   *  and its layout. */
  private move(node: Node, style: Gathered): boolean {
    const coming = this.comingIn(node, style) ?? this.animated(node, style);
    const opacity = style.look.opacity ?? 1;
    if (!style.ease && !style.pulse && !node.moving && !style.shift[0] && !style.shift[1] && !coming) return false;
    node.moving ??= { opacity, shift: style.shift, at: 0 };
    const moved = step(node.moving, opacity, style.shift, style.ease, style.pulse);
    // (still on its way, pulsing or coming in: followed on each frame till it rests)
    const going = !!coming || (!!style.pulse && !reducedMotion()) || node.moving.opacity !== opacity
      || node.moving.shift[0] !== style.shift[0] || node.moving.shift[1] !== style.shift[1];
    // A transition starts from rest with dt=0. No change is sent on that
    // frame, so waiting for kitSent alone can strand a reopened bag at zero.
    if (going) this.dirty = true;
    style.look.opacity = moved.opacity * (coming?.opacity ?? 1);
    const [across, down] = [moved.shift[0] + (coming?.shift[0] ?? 0), moved.shift[1] + (coming?.shift[1] ?? 0)];
    if (!across && !down) return going;
    const box: PanelStyle = style.box;
    if (box.position === 'absolute') {
      const inset = Array.isArray(box.inset) && box.inset.length === 4 ? [...box.inset] : null;
      if (inset && typeof inset[0] === 'number') inset[0] += down;
      if (inset && typeof inset[3] === 'number') inset[3] += across;
      if (inset) box.inset = inset as PanelStyle['inset'];
      return going;
    }
    box.position = 'relative';
    box.inset = [down, 'auto', 'auto', across];
    return going;
  }

  /** Where its coming in stands (`Rule.enters`): begun as it takes the rule or shows again, as CSS begins an
   *  animation; none once it's done. The tree follows on while one plays. */
  private comingIn(node: Node, style: Gathered): ReturnType<typeof entering> {
    const enters = style.box.display === 'none' ? undefined : style.enters;
    if ((enters ?? null) !== (node.entered ?? null)) {
      node.entered = enters ?? null;
      node.enteredAt = clock();
    }
    if (!node.entered) return null;
    const coming = entering(node.entered, node.enteredAt ?? 0);
    if (coming) runsOnTheClock();
    return coming;
  }

  /** Where the page's Web Animations have its element (`Rule.animated`), while one runs: the tree follows on
   *  meanwhile, and once it's done the element stands as its rules say. */
  private animated(node: Node, style: Gathered): ReturnType<typeof animatedNow> {
    if (!style.animated || style.box.display === 'none') return null;
    const now = animatedNow(node.element);
    if (now) runsOnTheClock();
    return now;
  }

  /** A lifted node's anchor: over the whole screen, on its parent's box (css px as this screen's px). */
  private lift(node: Node, round: Node | null, shown: boolean): void {
    // (hidden lifted panels such as `#stash-filter` must not call `round.panel.rect()`, which calls `countLayoutRead()`
    // and keeps the node and every ancestor up to `#menu` unsettled forever)
    if (!shown) {
      node.anchor?.show(false);
      return;
    }
    if (!node.anchor) {
      node.anchor = new Panel(this.top, { position: 'absolute' });
      const panel = new Panel(node.anchor, {});
      node.panel.remove();
      node.panel = panel;
      standIn(node.element, panel);
      node.given = { box: [], look: [] };
    }
    const box = round?.panel.rect();
    const k = uiScales[this.scaled];
    node.anchor.show(shown && !!box && !!round?.panel.seen);
    if (!box) return;
    node.anchor.style({ inset: [box.y / k, 'auto', 'auto', box.x / k], width: box.w / k, height: box.h / k });
  }

  /** A `pre`'s words as they are, its line breaks kept and its lines wrapped at its width (`white-space: pre-wrap`). */
  private sayKept(node: Node, text: TextStyle & SheetText): void {
    const align = text.align === 'center' ? 'center' : text.align === 'end' ? 'right' : 'left';
    node.kept ??= new KeptText(node.panel);
    node.kept.set(node.element.textContent ?? '', text, align);
  }

  /** The rules giving `inline`'s text in `node`'s line, found again only as its key or its line's changes
   *  (matched every frame, each run's every rule was a tenth of the pause menu's frame). */
  private inlineRules(inline: Element, node: Node): Rule[] {
    const key = `${node.matched?.key ?? ''}>${ownKey(inline, this.styled)}`;
    const kept = this.inlineMatched.get(inline);
    if (kept?.key === key) return kept.rules;
    const rules = this.index.candidates(inline).filter((rule) => rule.text && inline.matches(rule.at));
    this.inlineMatched.set(inline, { key, rules });
    return rules;
  }

  /** Its words as styled runs, each inline element in it styled by its rules. */
  private sayText(node: Node, text: TextStyle & SheetText, after: Rule['after'], before?: Rule['before'],
    says?: string): void {
    // A container returning to a line no longer goes through followKids. Retire the panels it used
    // to draw, or its old children (and their controls) stay beside the new text indefinitely.
    if (node.kids.length) {
      for (const kid of node.kids) this.dropKid(kid);
      node.kids = [];
    }
    node.line ??= new RunLine(node.panel);
    const runs = says !== undefined ? [{ text: says, style: text }] : runsOf(node.element, text, (inline, outer) => {
      if (inline.classList.contains('hidden') || (inline as HTMLElement).hidden) return null;
      let style: RunStyle = { ...outer };
      for (const rule of this.inlineRules(inline, node)) {
        if (rule.when && !rule.when()) continue;
        style = { ...style, ...now(rule.text!, inline, node.panel) };
      }
      return style;
    });
    if (after) runs.push({ text: after.says, style: { ...text, ...after.text } });
    if (before) runs.unshift({ text: before.says, style: { ...text, ...before.text } });
    node.line.justify(text.align === 'center' ? 'center' : text.align === 'end' ? 'end' : 'start');
    node.line.set(runs);
  }

  /** Its controls and those inside it no longer followed (taken away). */
  private uncontrol(node: Node): void {
    this.controlled.delete(node);
    for (const kid of node.kids) this.uncontrol(kid);
  }

  /** A child taken out of its parent without a replacement to wait for. */
  private dropKid(kid: Node): void {
    this.uncontrol(kid);
    stopFields(kid);
    this.hold?.fresh.delete(kid);
    kid.panel.remove();
    for (const anchor of anchorsIn(kid)) anchor.remove();
  }

  /** Whether `node`'s children are `elements`: the same, or written again the same and taken by its children's
   *  nodes, their panels drawn on (`sheetAdopt.ts`: a screen rendered again with nothing new, made afresh, flickered). */
  private sameKids(node: Node, elements: (Element | Text)[]): boolean {
    const same = elements.length === node.kids.length
      && elements.every((child, at) => (node.kids[at].words ?? node.kids[at].element) === child);
    return same || takeWrittenSame(node.kids, elements, (element) => this.boxesOf(element), (taken) => {
      this.nodeOf.set(taken.element, taken);
      standIn(taken.element, taken.panel);
    });
  }

  /** `node`'s elements, and any words of its own beside them, each a box. */
  private boxesOf(element: Element): (Element | Text)[] {
    const out: (Element | Text)[] = [];
    for (let child = element.firstChild; child; child = child.nextSibling) {
      if (child instanceof Text) {
        if (child.textContent?.trim()) out.push(child);
      } else if (child instanceof Element && !SKIPPED.has(child.tagName.toUpperCase())) {
        if (this.apart && this.apart.matching(child).length > 0) continue;
        out.push(child);
      }
    }
    return out;
  }

  /**
   * A keyed list's children (`keyedList`): where its list changed, the panel of each element still in it is kept
   * and moved to its new place, those gone taken away and the new ones made; then, in a frame that follows only
   * what isn't settled, each child followed where it isn't, the rest passed by. `followKids` makes every panel
   * again as a list changes (a panel had no place among its siblings to move to), which for the stash's 60 cells
   * was 13 to 17 ms of the frame after every item put on or taken off (from play: "adding and removing weapons via
   * right click eventually brings FPS down to around 70, from 144").
   */
  private followKeyed(node: Node, text: TextStyle, key: string, hits: boolean): void {
    const elements = this.boxesOf(node.element);
    const same = this.sameKids(node, elements);
    if (!same) {
      const kept = new Map(node.kids.map((kid) => [kid.words ?? kid.element, kid] as const));
      const next = elements.map((child) => {
        const had = kept.get(child);
        if (had) return had;
        const made = this.make(child, node.panel);
        // (hidden as made while the sheet holds what's shown, as any new child is: shown with the rest as the hold
        // lets go. The hold is the sheet's, begun by children replaced anywhere in it: the equipment's slots are
        // written again with every change of gear, and left to `followKids` while it held, the stash's cells were
        // all made again in the very frames this is for)
        if (this.hold) {
          this.hold.fresh.set(made, null);
          made.panel.look(heldLook({}));
        }
        return made;
      });
      const nextSet = new Set(next);
      for (const kid of node.kids) if (!nextSet.has(kid)) this.dropKid(kid);
      // (its marks taken away before ordering, then made again after the children to stay over them)
      for (const mark of node.marks.splice(0)) mark.remove();
      // (only panels outside the longest already-ordered run move, from the last: 0–1 engine moves for one item
      // taken off or put on instead of moving all 60)
      const order = new Map(node.panel.inside.map((panel, index) => [panel, index] as const));
      const stay = keepInOrder(next.map((kid) => order.get(kid.panel) ?? -1));
      let after: Panel | null = null;
      for (let at = next.length - 1; at >= 0; at--) {
        if (!stay.has(at)) next[at].panel.moveBefore(after);
        after = next[at].panel;
      }
      node.kids = next;
    }
    const passing = this.some && !this.wholeDepth;
    for (let i = 0; i < node.kids.length; i++) {
      const kid = node.kids[i];
      if (kid.followed && passing) {
        if (kid.settled || this.passedBy(kid)) continue;
        if (!this.hold && this.unseenDepth > 0 && this.paceSpent()) {
          this.unfinished = true;
          break;
        }
        this.followOn(kid, node, { text, key, hits });
      } else {
        if (!this.hold && this.unseenDepth > 0 && this.paceSpent()) {
          this.deferRest(node, i);
          break;
        }
        if (this.firstFollowed(kid)) this.follow(kid, text, key, hits, node);
      }
    }
  }

  /** `node` and every node round it, out to the tree's root. */
  private roundsOf(node: Node): Node[] {
    const rounds: Node[] = [];
    for (let at: Element | null = node.element; at; at = at.parentElement) {
      const round = at === node.element ? node : this.nodeOf.get(at);
      if (round) rounds.push(round);
      if (round === this.root) break;
    }
    return rounds;
  }

  /** Its elements' panels, made again where the markup changed. */
  private followKids(node: Node, text: TextStyle, key: string, hits: boolean): void {
    const elements = this.boxesOf(node.element);
    const same = this.sameKids(node, elements);
    if (!same) {
      // (children shown replaced: held where they stand till the new ones are ready; new ones not shown yet, gone)
      const held = this.hold;
      const shown = node.kids.filter((kid) => !held?.fresh.has(kid));
      // A prepared, closed menu still has layout boxes. Holding its invisible old controls
      // forced all of the new hero's key diagrams through a single follow pass.
      const holding = !this.preparation && !this.noHold && shown.length > 0 && canHold(node);
      for (const kid of node.kids) {
        this.uncontrol(kid);
        stopFields(kid);
        held?.fresh.delete(kid);
        if (holding && shown.includes(kid)) continue;
        kid.panel.remove();
        for (const anchor of anchorsIn(kid)) anchor.remove();
      }
      const old = holding ? standStill(node, shown, uiScales[this.scaled]) : [];
      node.kids = elements.map((child) => this.make(child, node.panel));
      if (holding || held) {
        this.hold ??= emptyHold();
        if (this.stepsDepth > 0) this.hold.most = HOLD_STEPPED;
        this.hold.old.push(...old);
        if (holding && HOLD_SIZES.on) holdSizes(this.hold, this.roundsOf(node), uiScales[this.scaled]);
        // (hidden as made: one in a panel made in steps waits frames to be followed, and drew its words unmeasured)
        for (const kid of node.kids) {
          this.hold.fresh.set(kid, null);
          kid.panel.look(heldLook({}));
        }
      }
      // (its marks made again after them, to stay over them)
      for (const mark of node.marks.splice(0)) mark.remove();
    }
    for (let i = 0; i < node.kids.length; i++) {
      const kid = node.kids[i];
      if (!this.hold && this.unseenDepth > 0 && this.paceSpent()) {
        this.deferRest(node, i);
        break;
      }
      if (!this.firstFollowed(kid)) continue;
      this.follow(kid, text, key, hits, node);
    }
  }

  /** Whether `kid`, unseen, waits: made already while a closed menu still has elements to make (`making`), or followed
   *  in this round already (`paceRound`). */
  private passedBy(kid: Node): boolean {
    if (!PASSES_MADE.on) return false;
    if (this.making) return allMade(kid);
    if (this.hold || this.unseenDepth === 0 || kid.pacedIn !== this.paceRound || kid.wholeAgain) return false;
    this.paced = true;
    return true;
  }

  /** Whether this frame's paced re-follows inside an unseen subtree (`node.shut` or a hidden prepared sheet) have
   *  spent their budget (`STEPS_MS` after `FIRST_LEAST` nodes). Under a frozen lab clock `perfClock.now()` does not
   *  advance, so harnesses finish in a single frame. A closed menu still being built makes its next `FIRST_LEAST`
   *  nodes whatever else they take. */
  private paceSpent(): boolean {
    // First builds already yield three frames out of four when busy. Keep
    // their minimum progress even under load, unlike a later refresh.
    if (this.making && this.firstFollows < FIRST_LEAST) return false;
    const least = this.stepMs < STEPS_MS ? 2 : FIRST_LEAST;
    return this.paceNodes >= least && perfClock.now() - this.paceBegan > this.stepMs;
  }

  /** Defers `node.kids[from..]` to following frames via `followSome`, marking already-followed siblings to re-follow
   *  whole once reached so a resize or background rewrite spreads across ~1.5 ms frames instead of freezing 40 ms. */
  private deferRest(node: Node, from: number): void {
    for (let i = from; i < node.kids.length; i++) {
      const rest = node.kids[i];
      if (rest.followed) {
        rest.lively = true;
        rest.settled = false;
        rest.wholeAgain = true;
      }
    }
    this.unfinished = true;
  }

  /** Whether `kid` is followed this frame: one inside a panel made in steps followed for the first time waits for the
   *  next frame past `FIRST_A_FRAME` of them, the page made from its top a few frames' worth at a time. */
  /** Whether this frame's first follows inside a panel made in steps are done (`FIRST_A_FRAME`, `STEPS_MS`). */
  private stepsSpent(): boolean {
    const pace = aheadPace() ?? { least: FIRST_LEAST, ms: this.stepMs, most: FIRST_A_FRAME };
    if (this.firstFollows >= pace.most) return true;
    return this.firstFollows >= pace.least && perfClock.now() - this.stepsBegan > pace.ms;
  }

  private firstFollowed(kid: Node): boolean {
    if (kid.followed) return true;
    if (this.stepsDepth > 0 && this.stepsSpent()) {
      this.unfinished = true;
      this.firstWaiting ??= kid;
      return false;
    }
    if (this.stepsDepth > 0 && !this.firstFollows++) this.stepsBegan = perfClock.now();
    kid.followed = true;
    kid.firstAt = kitFrame();
    return true;
  }
}
