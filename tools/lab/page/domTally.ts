// The page's own DOM calls counted as the game makes them (tools/lab `domcalls`): every call into the DOM a frame of
// play costs a crossing from V8 into Blink, and a trace of a player's village (0ME2-Z1G5) showed thousands a second
// of `getElementById`, `querySelector` and `classList.contains` from the UI's followers polling hidden markup (#1568).
// The methods and getters below are wrapped on their prototypes while a tally runs, each call put down to the game's
// module that made it (the first frame of its stack outside this file), and the lab's own calls left out.

/** what a call does: a query finds elements, a read reads the page's state or layout, a write changes the markup */
export type DomKind = 'query' | 'read' | 'write';

/** One kind of call: its kind and the name it's said by (`getElementById`, `classList.contains`). */
interface Wrapped {
  kind: DomKind;
  name: string;
}

/** A tally under way: its counts so far, `lap` for a frame's, and `stop` to put every method back. */
export interface DomTally {
  /** the calls since the last lap, by kind, and the page's mutations seen (records of a `MutationObserver`) */
  lap(): DomLap;
  /** every call since the tally began, by `kind name ← module:function` */
  readonly byCaller: Map<string, number>;
  /** every mutation since the tally began, by `what ← element` (an attribute's name, `children`, `words`) */
  readonly byTarget: Map<string, number>;
  stop(): void;
}

/** What `record` changed: an attribute by its name, an element's children, or a text's words. */
function whatChanged(record: MutationRecord): string {
  if (record.type === 'attributes') return `[${record.attributeName}]`;
  return record.type === 'childList' ? 'children' : 'words';
}

/** A node named as a selector would name it, with its parent's name where it has no id of its own. */
function elementName(node: Node): string {
  const element = node instanceof Element ? node : node.parentElement;
  if (!element) return '(detached)';
  if (element.id) return `#${element.id}`;
  const classes = [...element.classList].slice(0, 2).map((name) => `.${name}`).join('');
  const own = `${element.tagName.toLowerCase()}${classes}`;
  const parent = element.parentElement;
  return parent?.id ? `#${parent.id} > ${own}` : own;
}

/** A frame's calls, by kind, and the mutations they made. */
export interface DomLap {
  query: number;
  read: number;
  write: number;
  mutations: number;
}

/** an own property of a prototype, its descriptor as found, put back as the tally stops */
interface Patched {
  owner: object;
  key: string;
  descriptor: PropertyDescriptor;
}

/** methods that find elements */
const QUERIES: Array<[object, string]> = [
  [Document.prototype, 'getElementById'],
  [Document.prototype, 'querySelector'],
  [Document.prototype, 'querySelectorAll'],
  [Document.prototype, 'getElementsByClassName'],
  [Document.prototype, 'getElementsByTagName'],
  [Element.prototype, 'querySelector'],
  [Element.prototype, 'querySelectorAll'],
  [Element.prototype, 'closest'],
  [Element.prototype, 'getElementsByClassName'],
  [DocumentFragment.prototype, 'querySelector'],
  [DocumentFragment.prototype, 'querySelectorAll'],
];

/** methods that read the page's state or its layout */
const READS: Array<[object, string, string?]> = [
  [DOMTokenList.prototype, 'contains', 'classList.contains'],
  [Element.prototype, 'matches'],
  [Element.prototype, 'getAttribute'],
  [Element.prototype, 'hasAttribute'],
  [Element.prototype, 'getBoundingClientRect'],
  [Element.prototype, 'getClientRects'],
  [Element.prototype, 'checkVisibility'],
  [window, 'getComputedStyle'],
];

/** getters that read the page's state or its layout (a class list or words read as a string are reads as
 *  `classList.contains` is: moved to them, a read must still be counted) */
const READ_GETTERS: Array<[object, string]> = [
  [Node.prototype, 'isConnected'],
  [Node.prototype, 'textContent'],
  [Element.prototype, 'className'],
  [Element.prototype, 'children'],
  [Element.prototype, 'firstElementChild'],
  [HTMLElement.prototype, 'dataset'],
  [HTMLElement.prototype, 'offsetWidth'],
  [HTMLElement.prototype, 'offsetHeight'],
  [HTMLElement.prototype, 'offsetTop'],
  [HTMLElement.prototype, 'offsetLeft'],
  [HTMLElement.prototype, 'offsetParent'],
  [Element.prototype, 'clientWidth'],
  [Element.prototype, 'clientHeight'],
  [Element.prototype, 'scrollTop'],
  [Element.prototype, 'scrollHeight'],
  [Element.prototype, 'scrollWidth'],
];

/** methods that change the markup */
const WRITES: Array<[object, string, string?]> = [
  [DOMTokenList.prototype, 'add', 'classList.add'],
  [DOMTokenList.prototype, 'remove', 'classList.remove'],
  [DOMTokenList.prototype, 'toggle', 'classList.toggle'],
  [DOMTokenList.prototype, 'replace', 'classList.replace'],
  [Element.prototype, 'setAttribute'],
  [Element.prototype, 'removeAttribute'],
  [Element.prototype, 'toggleAttribute'],
  [Element.prototype, 'append'],
  [Element.prototype, 'replaceChildren'],
  [Node.prototype, 'appendChild'],
  [Node.prototype, 'insertBefore'],
  [Node.prototype, 'removeChild'],
  [CSSStyleDeclaration.prototype, 'setProperty', 'style.setProperty'],
];

/** setters that change the markup */
const WRITE_SETTERS: Array<[object, string]> = [
  [Node.prototype, 'textContent'],
  [Element.prototype, 'innerHTML'],
  [HTMLElement.prototype, 'hidden'],
];

/** Set while a canary's planted call runs: its calls are the game's, though the lab's code makes them. */
export const PLANTED = { on: false };

/** a stack line's place: `at fn (http://host/src/ui/hud.ts?t=1:12:5)` or `at http://host/src/ui/hud.ts:12:5` */
const STACK_PLACE = /at (?:(\S+) \()?(?:[a-z]+:\/\/[^/]+)?\/?([^?:)]+)(?:\?[^:)]*)?:\d+:\d+\)?$/;

/** the module path this file is served at, so its own frames are passed over */
const SELF = 'tools/lab/page/domTally.ts';

/** The game's module and function that called into the DOM, or null where the lab did. */
export function callerOf(stack: string | undefined): string | null {
  for (const line of (stack ?? '').split('\n').slice(1)) {
    const place = STACK_PLACE.exec(line.trim());
    if (!place) continue;
    const file = place[2].replace(/^\/+/, '');
    if (file.endsWith(SELF)) continue;
    if (file.includes('tools/lab/')) return null;
    const name = (place[1] ?? '(anonymous)').replace(/^Object\./, '');
    return `${file.replace(/^.*?(src\/)/, '$1')}:${name}`;
  }
  return '(unknown)';
}

/** Starts a tally of the game's DOM calls: every method and accessor above wrapped until `stop`. */
export function tallyDom(): DomTally {
  const patched: Patched[] = [];
  const byCaller = new Map<string, number>();
  const lapped: DomLap = { query: 0, read: 0, write: 0, mutations: 0 };
  let inside = 0;
  const count = (wrapped: Wrapped): void => {
    if (inside > 0) return;
    inside++;
    try {
      const caller = PLANTED.on ? '(the canary\'s plant)' : callerOf(new Error().stack);
      if (caller === null) return;
      lapped[wrapped.kind]++;
      const key = `${wrapped.kind} ${wrapped.name} <- ${caller}`;
      byCaller.set(key, (byCaller.get(key) ?? 0) + 1);
    } finally {
      inside--;
    }
  };
  const remember = (owner: object, key: string): PropertyDescriptor | null => {
    const descriptor = Object.getOwnPropertyDescriptor(owner, key);
    if (!descriptor) return null;
    patched.push({ owner, key, descriptor });
    return descriptor;
  };
  const wrapMethod = (owner: object, key: string, wrapped: Wrapped): void => {
    const descriptor = remember(owner, key);
    const original = descriptor?.value as ((...args: unknown[]) => unknown) | undefined;
    if (typeof original !== 'function') return;
    const counted = function (this: unknown, ...args: unknown[]): unknown {
      count(wrapped);
      return original.apply(this, args);
    };
    Object.defineProperty(owner, key, { ...descriptor, value: counted });
  };
  const wrapAccessor = (owner: object, key: string, wrapped: Wrapped, side: 'get' | 'set'): void => {
    const descriptor = remember(owner, key);
    const original = descriptor?.[side];
    if (!descriptor || !original) return;
    const counted = side === 'get'
      ? function (this: unknown): unknown {
        count(wrapped);
        return (original as () => unknown).call(this);
      }
      : function (this: unknown, value: unknown): void {
        count(wrapped);
        (original as (value: unknown) => void).call(this, value);
      };
    Object.defineProperty(owner, key, { ...descriptor, [side]: counted });
  };
  for (const [owner, key] of QUERIES) wrapMethod(owner, key, { kind: 'query', name: key });
  for (const [owner, key, name] of READS) wrapMethod(owner, key, { kind: 'read', name: name ?? key });
  for (const [owner, key] of READ_GETTERS) wrapAccessor(owner, key, { kind: 'read', name: key }, 'get');
  for (const [owner, key, name] of WRITES) wrapMethod(owner, key, { kind: 'write', name: name ?? key });
  for (const [owner, key] of WRITE_SETTERS) wrapAccessor(owner, key, { kind: 'write', name: key }, 'set');
  const byTarget = new Map<string, number>();
  const seen = (records: MutationRecord[]): void => {
    lapped.mutations += records.length;
    for (const record of records) {
      const key = `${whatChanged(record)} <- ${elementName(record.target)}`;
      byTarget.set(key, (byTarget.get(key) ?? 0) + 1);
    }
  };
  const observer = new MutationObserver(seen);
  const options = { subtree: true, childList: true, attributes: true, characterData: true };
  observer.observe(document.documentElement, options);
  return {
    byCaller,
    byTarget,
    lap(): DomLap {
      seen(observer.takeRecords());
      const lap = { ...lapped };
      lapped.query = 0;
      lapped.read = 0;
      lapped.write = 0;
      lapped.mutations = 0;
      return lap;
    },
    stop(): void {
      observer.disconnect();
      for (const { owner, key, descriptor } of patched.reverse()) Object.defineProperty(owner, key, descriptor);
    },
  };
}
