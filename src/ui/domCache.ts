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
