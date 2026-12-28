// What makes a screen drawn as a style sheet follow its page element again (#973). Followed every frame, the pause
// menu's 1,400 nodes cost 3 to 6 ms of the main thread on this PC standing still (`lab ui --cost`), a phone's frame
// several times over. A tree now follows only when something it reads may have changed:
// - a mutation inside its element (a class, an attribute, its words, its children), or of any screen's own element
//   or what holds one (`body.touch`, a screen shown or hidden that another's rule reads);
// - the window's size, the UI's scales, the ratio or the class's accent;
// - the focus, a field's input or change, a picture loaded, the pointer's hover over it (`hovers`);
// - and the frame after one that sent the engine anything, until one sends nothing: a rule reading a box laid out
//   (the keyboard's column, the report's picture under its field) settles, an easing or a pulse runs to its end.
// A box ticked and a slider follow their inputs each frame apart from this (`SheetTree`), as code sets `checked`
// and `value` without an event.
import { uiScales } from '../scale';
import { accent } from '../diagFrame';
import { kitFrame } from './panel';
import { countLayoutRead } from './kitCounts';
import { sheetBody } from './sheetBody';

export type ChangeKind = 'class' | 'attr' | 'children';

/** A tree that can be told to follow again: its page element, and how it's told to follow it whole (`again`) or on
 *  where it isn't settled (`on`). */
export interface Followed {
  element: Element;
  again: () => void;
  on: () => void;
  /** told what inside it changed (a mutation's target, and whether class-only, other attr, or children/text changed) */
  changed?: (target: Node, kind: ChangeKind) => void;
  /** whether a write to `attribute` changes nothing it draws (`sheetReads.ts`: said to a screen reader alone and
   *  named by none of its selectors) */
  passesBy?: (attribute: string) => boolean;
}

/** What a batch of mutations changed of one target: its children or words, its class, and its other attributes. */
interface Change { children: boolean; classes: boolean; attributes: Set<string> | null }

/** a change of anything: an event's (the focus, an input, a load), which names no attribute */
const ANY: Change = { children: true, classes: false, attributes: null };

/** What `change` is to `tree`, the strongest kind it has, or null where the tree reads none of it (its attributes
 *  all passed by, `Followed.passesBy`, and nothing else changed). */
function kindFor(tree: Followed, change: Change): ChangeKind | null {
  if (change.children) return 'children';
  const passes = tree.passesBy;
  const read = change.attributes && (!passes || [...change.attributes].some((name) => !passes(name)));
  return read ? 'attr' : change.classes ? 'class' : null;
}

/** `tree` told to follow whole, unless it reads nothing of `change`. */
function againFor(tree: Followed, change: Change): void {
  if (kindFor(tree, change)) tree.again();
}

/** `tree` told `change` of `target` inside it (followed whole where it can't be told), unless it reads none of it. */
function changedFor(tree: Followed, target: Node, change: Change): void {
  const kind = kindFor(tree, change);
  if (!kind) return;
  if (tree.changed) tree.changed(target, kind);
  else tree.again();
}

const followed = new Set<Followed>();
/** Fast lookup from a tree's root element to its `Followed` entry (O(depth) parent walk in `concerned`). */
const treeByEl = new Map<Element, Followed>();
let observer: MutationObserver | null = null;
/** the frame the mutations were last taken in */
let takenAt = -1;
/** the window, the scales and the accent as the last frame read them, and whether they changed this frame */
let lastEnvironment = '';
let readAt = -1;
let changedNow = false;

/** whether a rule read a box not yet laid out, in the tree being followed now */
let unsettled = false;

/** A rule read a box not laid out yet (made this frame): the tree it's in follows again next frame, sent anything or
 *  not. The engine lays a new panel out as it draws, so its width is there a frame after it's made; read as none
 *  on a page's first opening, the guide's tiles' widths made from it sent nothing new, and the tree at rest kept
 *  them 0 px wide. */
export function readUnlaid(): void {
  countLayoutRead();
  unsettled = true;
}

/** A rule's look runs on the clock (a held button's fill): the tree it's in follows again next frame, whether this
 *  frame sent anything or not. A fill painted in steps sends nothing on the frames between two of them, and the tree
 *  at rest after the first such frame left Abandon run's fill where its hold began (from play: "hold to Abandon run
 *  button does not animate when held"). */
export function runsOnTheClock(): void {
  countLayoutRead();
  unsettled = true;
}

/** Whether a rule read a box not laid out, or runs on the clock, since this was last asked (`readUnlaid`). */
export function takeUnlaid(): boolean {
  const was = unsettled;
  unsettled = false;
  return was;
}

/** Every tree told to follow again. */
export function followAll(): void {
  for (const tree of followed) tree.again();
}

/** Every tree told to follow on where it isn't settled: what waited for a picture or a font is followed again (it
 *  was lively as it waited), the rest passed by. Followed whole as each of the guide's pictures loaded, every screen's
 *  sheet, 29 of them, was followed whole every few frames while its page was made. */
export function followOnAll(): void {
  for (const tree of followed) tree.on();
}

/** The trees a mutation of `target` concerns: every tree inside `target`, else the tree `target` is inside.
 *  A tree's own element written (its class, an attribute) is told to
 *  the tree, which knows what of it its rules read (`SheetTree.changed`: a switch follows a few nodes, the rest
 *  the whole tree). */
function concerned(target: Node, change: Change = ANY): void {
  if (target instanceof Element && (target.classList.contains('modal') || target.id === 'saves')) {
    // Only these sheets read another modal's visibility. Refreshing the entire lobby on Escape
    // also made unrelated sheets read their layout while the browser was still styling the menu.
    for (const tree of followed) {
      const root = tree.element;
      // (its own tree told what changed, so a switch of its class wakes only the nodes it matched, `rootSwitched`:
      // followed whole, the pause menu's `news` made choosing What's new follow all 357 of its nodes, #1557)
      if (root === target) changedFor(tree, target, change);
      else if (target.contains(root) || root.contains(target) || root.id === 'readying'
        || (target.id === 'bug-report' && root.id === 'pause')
        || (target.id === 'inspect' && root.id === 'befriend-ask')) againFor(tree, change);
    }
    return;
  }
  // (fast O(depth) parent walk for mutations inside a registered tree: avoids O(trees) `.contains()` scans per cell)
  const el = target instanceof Element ? target : target.parentElement;
  if (el && el !== document.documentElement && el !== document.body) {
    let found: Followed | undefined;
    for (let at: Element | null = el; at; at = at.parentElement) {
      const tree = treeByEl.get(at);
      if (tree) {
        // (its own element's children changed: whole; an outer tree round a nested one is told too)
        if (at === target && change.children) tree.again();
        else changedFor(tree, target, change);
        found = tree;
      }
    }
    if (found) return;
  }
  let matched = false;
  for (const tree of followed) {
    if (target === tree.element || target.contains(tree.element)) {
      againFor(tree, change);
      matched = true;
    }
  }
  if (matched) return;
  for (const tree of followed) {
    if (tree.element.contains(target)) changedFor(tree, target, change);
  }
}

/** Whether `record` wrote an attribute the value it had (`dataset.tab` set again as a panel opens, a title said
 *  again): nothing any rule reads changed, and told all the same, each such write followed its parent's whole
 *  subtree again. */
function wroteTheSame(record: MutationRecord): boolean {
  if (record.target === document.body && record.attributeName === 'class') {
    return sheetBody(record.oldValue ?? '') === sheetBody(document.body.className);
  }
  return record.type === 'attributes'
    && (record.target as Element).getAttribute(record.attributeName!) === record.oldValue;
}

/** `records` told to the trees they concern, once a target: several writes to one element in a render (six
 *  attributes of an `.eslot`) are one change of it, its children's, its class's and each attribute's together. */
function notifyRecords(records: MutationRecord[]): void {
  const seen = new Map<Node, Change>();
  let rescaled = false;
  for (const record of records) {
    if (wroteTheSame(record)) continue;
    // (`<html>`'s own style holds the UI's scales alone, which the sheets take from `uiScales`, followed whole as
    // those change: what the page's stylesheet moves by them later is only what a node reads a box of)
    if (record.target === document.documentElement && record.attributeName === 'style') {
      rescaled = true;
      continue;
    }
    const change = seen.get(record.target) ?? { children: false, classes: false, attributes: null };
    if (record.type !== 'attributes') change.children = true;
    else if (record.attributeName === 'class') change.classes = true;
    else (change.attributes ??= new Set()).add(record.attributeName!);
    seen.set(record.target, change);
  }
  for (const [target, change] of seen) concerned(target, change);
  if (rescaled) followOnAll();
}

/** Whether an event at `target` can change nothing a tree reads: the focus given to the page itself (the body, the
 *  document), as a press on the canvas gives it back (`ui/focus.ts`). Told as a change of the body, which holds
 *  every tree, it followed all of them whole, the pause menu's 661 nodes among them, at each press of a fight (`lab
 *  domcalls`, #1568); no rule reads the body's focus. */
function outsideEveryTree(target: EventTarget | null): boolean {
  return target === document || target === document.body || target === document.documentElement;
}

/** The page watched for what makes a tree follow again, once the first tree is made. */
function watch(): void {
  if (observer || typeof MutationObserver === 'undefined') return;
  observer = new MutationObserver(notifyRecords);
  observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true,
    characterData: true, attributeOldValue: true });
  for (const type of ['focusin', 'focusout', 'input', 'change', 'load', 'toggle']) {
    window.addEventListener(type, (event) => {
      if (outsideEveryTree(event.target)) return;
      if (event.target instanceof Node) concerned(event.target);
      else followAll();
    }, { capture: true, passive: true });
  }
  addEventListener('resize', followAll);
}

/** `tree` followed again as what it reads changes, until `forget`. */
export function watchTree(tree: Followed): () => void {
  watch();
  followed.add(tree);
  treeByEl.set(tree.element, tree);
  return () => {
    followed.delete(tree);
    if (treeByEl.get(tree.element) === tree) treeByEl.delete(tree.element);
  };
}

/** The mutations made since they were last told, told now, once a frame: their records come in a microtask, and a
 *  frame run before one (the lab's frames, stepped without yielding) left a card opened in it untold, never drawn. */
export function takeMutations(): void {
  if (!observer || takenAt === kitFrame()) return;
  takenAt = kitFrame();
  notifyRecords(observer.takeRecords());
}

/** Whether the window, the scales or the accent changed since the frame before (every tree follows again then). */
export function environmentChanged(): boolean {
  if (readAt === kitFrame()) return changedNow;
  readAt = kitFrame();
  const now = `${innerWidth}x${innerHeight} ${devicePixelRatio} ${uiScales.ui} ${uiScales.hud} ${uiScales.touch} `
    + accent();
  changedNow = now !== lastEnvironment;
  lastEnvironment = now;
  return changedNow;
}
