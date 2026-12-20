// The page's elements in Node, which no one ever sees: the game's UI modules are loaded with what a check imports (a
// room's build reaches the HUD through its folk and its labels), and they read and wire their elements as they load.
// An unseen element keeps what's written to it and answers anything else with `UNSEEN`, a thing that can be called,
// read, written and added to and stays itself, so a module's wiring runs and draws nothing. A check reads the
// engine's frame, never the page.

/** Anything an unseen element doesn't keep: called, read or made, it is itself; as text '', as a number 0. */
export const UNSEEN = new Proxy(function unseen() {}, {
  get(_target, key) {
    if (key === Symbol.toPrimitive) return () => '';
    if (key === Symbol.iterator) return function* nothing() {};
    // (never a promise's: an awaited element must not wait)
    if (key === 'then') return undefined;
    if (key === 'length') return 0;
    return UNSEEN;
  },
  apply: () => UNSEEN,
  construct: () => UNSEEN,
  set: () => true,
});

/** A style that takes any property and its setters. */
function styleOf() {
  const values = { setProperty: () => undefined, removeProperty: () => '', getPropertyValue: () => '' };
  return new Proxy(values, {
    get: (target, key) => (key in target ? target[key] : ''),
    set: (target, key, value) => {
      target[key] = value;
      return true;
    },
  });
}

/** A class list kept as a set. */
function classListOf() {
  const names = new Set();
  return {
    add: (...added) => added.forEach((name) => names.add(name)),
    remove: (...removed) => removed.forEach((name) => names.delete(name)),
    toggle: (name, on = !names.has(name)) => {
      if (on) names.add(name);
      else names.delete(name);
      return on;
    },
    contains: (name) => names.has(name),
    replace: (from, to) => names.delete(from) && Boolean(names.add(to)),
  };
}

/** An element of the page no one sees: its children, style, classes, attributes and text kept, its box empty. */
export class UnseenElement {
  constructor(tag = 'div') {
    this.tagName = String(tag).toUpperCase();
    this.style = styleOf();
    this.dataset = {};
    this.classList = classListOf();
    this.children = [];
    this.childNodes = this.children;
    this.attributes = new Map();
    this.textContent = '';
    this.innerHTML = '';
    this.hidden = false;
    this.parentElement = null;
    this.parentNode = null;
    this.value = '';
    this.checked = false;
    this.disabled = false;
    this.src = '';
    this.offsetWidth = 0;
    this.offsetHeight = 0;
    this.clientWidth = 0;
    this.clientHeight = 0;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  hasAttribute(name) {
    return this.attributes.has(name);
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  toggleAttribute(name, on = !this.attributes.has(name)) {
    if (on) this.attributes.set(name, '');
    else this.attributes.delete(name);
    return on;
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  append(...children) {
    this.children.push(...children);
  }

  prepend(...children) {
    this.children.unshift(...children);
  }

  removeChild(child) {
    const at = this.children.indexOf(child);
    if (at >= 0) this.children.splice(at, 1);
    return child;
  }

  replaceChildren(...children) {
    this.children.splice(0, this.children.length, ...children);
  }

  querySelector() {
    return unseenElement();
  }

  querySelectorAll() {
    return [];
  }

  getElementsByClassName() {
    return [];
  }

  getElementsByTagName() {
    return [];
  }

  closest() {
    return null;
  }

  matches() {
    return false;
  }

  contains() {
    return false;
  }

  getBoundingClientRect() {
    return { x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  }

  getClientRects() {
    return [];
  }

  addEventListener() {}

  removeEventListener() {}

  dispatchEvent() {
    return true;
  }
}

/** An unseen element that answers what it doesn't keep with `UNSEEN`. */
export function unseenElement(tag = 'div') {
  return new Proxy(new UnseenElement(tag), {
    get: (target, key) => (key in target || typeof key === 'symbol' ? target[key] : UNSEEN),
  });
}
