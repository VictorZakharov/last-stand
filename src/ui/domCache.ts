// The page's static HUD and screen roots, found once (`cachedId`), and the classes of theirs asked every frame kept
// in JavaScript (`idHas`, `setIdClass`; whether one is shown, `idOpen`, `showId`): `dialogOpen()`, the screens' own
// `...Open()` and the lobby's menu are asked several times a frame, and each asked the page (`isConnected`,
// `classList.contains('hidden')`), 40 ms of a 360-frame village profile in crossings into Blink alone (#1568). A
// class is written here, where its root's owner shows, hides or stows it, so it's read with no call into the page at
// all. One written to such a root that doesn't come through here is kept in step by one observer of the roots'
// classes, as its records come at the end of the task: a dev build says which, as a console error the lab fails on,
// so every write of a class asked here comes through here.

const byId = new Map<string, HTMLElement>();
/** each root's classes asked about, by its id: on or off, as `setIdClass` last wrote it or the observer last read it */
const classes = new Map<string, Map<string, boolean>>();
/** the root each element observed is, by the element */
const idOf = new WeakMap<Node, string>();
let observer: MutationObserver | null = null;

/** Returns the static element with `id`, found once: the page's roots stay for the page's life. */
export function cachedId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  const hit = byId.get(id);
  if (hit) return hit as T;
  const el = document.getElementById(id);
  if (el) byId.set(id, el);
  return el as T | null;
}

const bySelector = new Map<string, Element>();
/** Returns the static element `selector` finds, found once (as `cachedId`: one the page has for its life, never
 *  made again); none found is asked again next time. */
export function cachedQuery<T extends Element = HTMLElement>(selector: string): T | null {
  const hit = bySelector.get(selector);
  if (hit) return hit as T;
  const el = document.querySelector(selector);
  if (el) bySelector.set(selector, el);
  return el as T | null;
}

/** The roots whose classes changed outside `setIdClass`, read again and put in step (said in a dev build). */
function inStep(records: MutationRecord[]): void {
  for (const record of records) {
    const id = idOf.get(record.target);
    const kept = id === undefined ? undefined : classes.get(id);
    if (!kept) continue;
    const list = (record.target as Element).classList;
    for (const [name, was] of kept) {
      const now = list.contains(name);
      if (now === was) continue;
      kept.set(name, now);
      if (import.meta.env.DEV) console.error(`domCache: #${id}'s .${name} ${now ? 'set' : 'taken off'} outside setIdClass`);
    }
  }
}

/** `el`'s class watched for writes that don't come through `setIdClass`, and its kept classes made. */
function keptOf(id: string, el: HTMLElement): Map<string, boolean> {
  let kept = classes.get(id);
  if (kept) return kept;
  kept = new Map();
  classes.set(id, kept);
  if (typeof MutationObserver !== 'undefined') {
    observer ??= new MutationObserver(inStep);
    idOf.set(el, id);
    observer.observe(el, { attributes: true, attributeFilter: ['class'] });
  }
  return kept;
}

/** Whether the static root `#id` has the class `name`, read off the page the first time alone. */
export function idHas(id: string, name: string): boolean {
  const known = classes.get(id)?.get(name);
  if (known !== undefined) return known;
  const el = cachedId(id);
  if (!el) return false;
  const now = el.classList.contains(name);
  keptOf(id, el).set(name, now);
  return now;
}

/** The static root `#id`'s class `name` set or taken off, and kept so: what `idHas` reads from then on. Written
 *  only as it changes: an owner that says each frame what it is (the trade's shown) writes nothing. */
export function setIdClass(id: string, name: string, on: boolean): HTMLElement | null {
  const el = cachedId(id);
  if (!el) return null;
  const kept = keptOf(id, el);
  // (any write before it from outside put in step first: compared with a stale value, a root hidden outside and
  // shown here again was left hidden)
  if (observer) inStep(observer.takeRecords());
  if (kept.get(name) === on) return el;
  el.classList.toggle(name, on);
  kept.set(name, on);
  // (this write's own record is no news)
  if (observer) observer.takeRecords();
  return el;
}

/** Whether the static root `#id` is shown (without the `.hidden` class). */
export const idOpen = (id: string): boolean => !idHas(id, 'hidden');

/** The static root `#id` shown or hidden (its `.hidden` class), and kept so: what `idOpen` reads from then on. */
export const showId = (id: string, on: boolean): HTMLElement | null => setIdClass(id, 'hidden', !on);

/** What a write under an element may change: its descendants' classes, children and words, by default. */
export interface WrittenWatch {
  /** the attributes a write of may change the answer (all of them where none are named) */
  attributes?: string[];
  /** whether a change of words changes it */
  words?: boolean;
}

/** A reader of `read(element)` that works it out again only after a write under the element (`element` found once by
 *  `find`, `empty` while it isn't on the page): the page is written as the game's state changes, and its followers
 *  asked it each frame, some 60 reads of the page a frame of a fight (#1568). The records of a write are taken as it's
 *  asked, so a write earlier in the same task is seen. */
export function readWhenWritten<T>(
  find: () => Element | null, read: (element: Element) => T, empty: T, watch: WrittenWatch = {},
): () => T {
  let element: Element | null = null;
  let observer: MutationObserver | null = null;
  let value = empty;
  let stale = true;
  return () => {
    if (!element) {
      element = find();
      if (!element) return empty;
      observer = new MutationObserver(() => { stale = true; });
      const attributes = watch.attributes ? { attributeFilter: watch.attributes } : {};
      observer.observe(element, { subtree: true, childList: true, attributes: true, ...attributes,
        characterData: watch.words ?? true });
    }
    if (observer!.takeRecords().length > 0) stale = true;
    if (stale) {
      value = read(element);
      stale = false;
    }
    return value;
  };
}

/** what's been read of an element, by what was asked: kept till a write in it */
type Answers = Map<string, unknown>;

/** One observer for the elements read whole (a write anywhere in one forgets its answers), one for those read for
 *  their own attributes and children alone (a class, data, the list of them), with each element's answers. */
interface Watch {
  observer: MutationObserver | null;
  answers: WeakMap<Node, Answers>;
  options: MutationObserverInit;
  /** whether a write's target may be inside the element read, its answers then its ancestor's */
  inside: boolean;
}
const whole: Watch = {
  observer: null, answers: new WeakMap(), inside: true,
  options: { subtree: true, childList: true, attributes: true, characterData: true },
};
const own: Watch = { observer: null, answers: new WeakMap(), inside: false, options: { childList: true, attributes: true } };

/** The answers each write in `records` makes stale forgotten. */
function forget(watch: Watch, records: MutationRecord[]): void {
  for (const record of records) {
    for (let at: Node | null = record.target; at; at = watch.inside ? at.parentNode : null) {
      watch.answers.get(at)?.clear();
    }
  }
}

/** Every write so far seen, its answers forgotten: called as the kit's frame begins (`beginFrame`), so its
 *  followers read what the game wrote earlier in the frame; the records are delivered between tasks too. */
export function takeKeptWrites(): void {
  for (const watch of [whole, own]) if (watch.observer) forget(watch, watch.observer.takeRecords());
}

/** `read()` of `element`, asked as `question`, worked out again only after a write in the element (an attribute,
 *  a child, a word; with `ownOnly`, a write of its own attributes or children alone: its class, its data, its
 *  list): a follower read its own element's class, words or data every frame, though they change only as the game
 *  writes them (#1568). Asked with no call into the page: what was written since the kit's frame began, or since
 *  the last task, is seen only where it's asked `fresh` (game code that writes and reads its own element). */
export function readKept<T>(element: Element, question: string, read: () => T, ownOnly = false, fresh = false): T {
  const watch = ownOnly ? own : whole;
  if (fresh) takeKeptWrites();
  let answers = watch.answers.get(element);
  if (!answers) {
    answers = new Map();
    watch.answers.set(element, answers);
    watch.observer ??= new MutationObserver((records) => forget(watch, records));
    watch.observer.observe(element, watch.options);
  }
  if (answers.has(question)) return answers.get(question) as T;
  const answer = read();
  answers.set(question, answer);
  return answer;
}

/** Whether `element` has the class `name`, kept till a write of its own (`readKept`). */
export const hasKept = (element: Element, name: string, fresh = false): boolean =>
  readKept(element, `class ${name}`, () => element.classList.contains(name), true, fresh);

/** `element`'s words, kept till a write in it (`readKept`). */
export const wordsKept = (element: Element, fresh = false): string =>
  readKept(element, 'words', () => element.textContent ?? '', false, fresh);

/** `element`'s data attribute `key` (camel-cased, as `dataset` names it), kept till a write of its own. */
export const dataKept = (element: HTMLElement, key: string, fresh = false): string | undefined =>
  readKept(element, `data ${key}`, () => element.dataset[key], true, fresh);

/** `element`'s class names, kept till a write of its own (`readKept`). */
export const classNameKept = (element: Element, fresh = false): string =>
  readKept(element, 'className', () => element.className, true, fresh);

/** `element`'s children, kept till a write of its own (`readKept`). */
export const childrenKept = (element: Element): readonly Element[] =>
  readKept(element, 'children', () => [...element.children], true);

/** each element's classes a follower says each frame, as last written (`followClass`) */
const followed = new WeakMap<Element, Map<string, boolean>>();
let followObserver: MutationObserver | null = null;

/** The followed classes written outside `followClass` read again and kept in step: the follower writes its own again
 *  at its next frame, as it did when it wrote every frame (the lab's states hold a class shown for their pictures). */
function followInStep(records: MutationRecord[]): void {
  for (const record of records) {
    const kept = followed.get(record.target as Element);
    if (!kept) continue;
    const list = (record.target as Element).classList;
    for (const [name, was] of kept) {
      const now = list.contains(name);
      if (now !== was) kept.set(name, now);
    }
  }
}

/** `el`'s class `name` set or taken off, written only as it changes: for a follower that says each frame what it is
 *  (a toggle that changes nothing still crosses into the page, some 36 a frame of a party's fight, #1568). A write
 *  of it from outside is seen as its task ends, and the follower's own is written again at its next frame: an owner
 *  that writes once, as an event comes, uses `classList` or `setIdClass`. */
export function followClass(el: Element, name: string, on: boolean): void {
  let kept = followed.get(el);
  if (!kept) {
    kept = new Map();
    followed.set(el, kept);
    if (typeof MutationObserver !== 'undefined') {
      followObserver ??= new MutationObserver(followInStep);
      followObserver.observe(el, { attributes: true, attributeFilter: ['class'] });
    }
  }
  if (kept.get(name) === on) return;
  el.classList.toggle(name, on);
  kept.set(name, on);
}
