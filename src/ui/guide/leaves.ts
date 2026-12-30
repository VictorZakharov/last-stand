// The guide's pages kept made (`index.ts`): every section, page and card once made stays where it is, drawn at nothing
// with its words painted, so opening it again turns two boxes over and makes nothing (from the owner: "our goal is
// <20ms", "page swap cannot cost more than 0.1ms"). One made on its click took 60 to 400 ms: its panels followed, its
// texts and paintings painted and sent to the GPU, a few a frame. A box of them lists its leaves by key
// (`data-kit-keyed`: a leaf put in or turned over is followed alone), all in one place, `off` on every one but one.
import { kitFrame } from '../kit/panel';
import { restUnseen } from '../kit/sheet';
import { pageMade } from './guideSheet';

/** the frames in a row a leaf is found whole before it counts as made: a picture sized by its box is painted a follow
 *  after its box is laid out */
const WHOLE_FRAMES = 2;

/** the frames a leaf put out of sight is followed on for before it's left alone (`settle`) */
const HIDDEN_FRAMES = 2;

/** A leaf: what it shows (`key`), its element, the part of it that says it's whole (`judged`: it alone, where it holds
 *  leaves of its own), how many frames in a row it was found whole and the last it was looked at in, when it was last
 *  asked for (the one longest unasked is let go first), whether it's the one of its box shown, and the frame it was put
 *  out of sight in, none once it's left alone. */
interface Leaf {
  key: string; element: HTMLElement; judged: HTMLElement; whole: number; lookedAt: number; asked: number;
  shows: boolean; hiddenAt: number | null;
}

const leafOf = new WeakMap<Element, Leaf>();

/** `leaf` followed again by the kit, wherever it was left alone. */
function follow(leaf: Leaf): void {
  if (leaf.hiddenAt !== null) return;
  restUnseen(leaf.element, false);
  leaf.hiddenAt = kitFrame();
}

/** Something in a leaf changed since it was made (`inside`: a picture come): out of sight, it's followed and found
 *  whole anew. Left alone as it was, the spinner it was painted with stood for a frame of its click. */
export function leafChanged(inside: Element): void {
  const round: Leaf[] = [];
  for (let at: Element | null = inside; at; at = at.parentElement) {
    const leaf = leafOf.get(at);
    if (leaf) round.push(leaf);
  }
  if (round.every((leaf) => leaf.shows)) return;
  for (const leaf of round) {
    leaf.whole = 0;
    if (leaf.shows) continue;
    follow(leaf);
    leaf.hiddenAt = kitFrame();
  }
}

/** counts the asks, over every box of leaves */
let asks = 0;

/** The leaves of one box of the guide's, one of them shown. */
export class Leaves {
  private readonly leaves = new Map<string, Leaf>();
  private shownKey = '';

  constructor(readonly box: HTMLElement) {
    box.dataset.kitKeyed = '';
    box.replaceChildren();
  }

  /** The key of the leaf shown ('' while none is). */
  get shown(): string {
    return this.shownKey;
  }

  /** The element of the leaf `key`, none where it isn't held. */
  element(key: string): HTMLElement | null {
    return this.leaves.get(key)?.element ?? null;
  }

  /** The leaf `key`, made by `make` where it isn't held, out of sight; whole once `judged` of it is (all of it). */
  ask(key: string, make: () => HTMLElement, judged?: HTMLElement): HTMLElement {
    let leaf = this.leaves.get(key);
    if (!leaf) {
      const element = make();
      element.classList.add('off');
      leaf = { key, element, judged: judged ?? element, whole: 0, lookedAt: -1, asked: 0, shows: false,
        hiddenAt: kitFrame() };
      this.leaves.set(key, leaf);
      leafOf.set(element, leaf);
      this.box.append(element);
    }
    leaf.asked = ++asks;
    follow(leaf);
    return leaf.element;
  }

  /** Whether the leaf `key` is made whole, its words and pictures painted: asked each frame while it's waited for. */
  ready(key: string): boolean {
    const leaf = this.leaves.get(key);
    if (!leaf) return false;
    if (leaf.whole < WHOLE_FRAMES && leaf.lookedAt !== kitFrame()) {
      leaf.lookedAt = kitFrame();
      leaf.whole = pageMade(leaf.judged) ? leaf.whole + 1 : 0;
    }
    return leaf.whole >= WHOLE_FRAMES;
  }

  /** Whether the leaf `key` was found made whole. */
  made(key: string): boolean {
    return (this.leaves.get(key)?.whole ?? 0) >= WHOLE_FRAMES;
  }

  /** The leaves made and out of sight left alone by the kit (`restUnseen`), but where a picture is still on its way (its
   *  place changes as it comes) or `busy` says the leaf's own leaves aren't done; those not found whole yet looked at
   *  again. Once a frame. */
  settle(busy?: (key: string) => boolean): void {
    for (const leaf of this.leaves.values()) {
      if (!this.ready(leaf.key) || leaf.shows || leaf.hiddenAt === null || busy?.(leaf.key)) continue;
      if (kitFrame() - leaf.hiddenAt < HIDDEN_FRAMES || leaf.element.querySelector('.waiting')) continue;
      restUnseen(leaf.element, true);
      leaf.hiddenAt = null;
    }
  }

  /** The leaves out of sight, the longest unasked first. */
  others(): string[] {
    const others = [...this.leaves.values()].filter((leaf) => leaf.key !== this.shownKey);
    return others.sort((one, other) => one.asked - other.asked).map((leaf) => leaf.key);
  }

  /** When the leaf `key` was last asked for, a count over every box of leaves. */
  askedAt(key: string): number {
    return this.leaves.get(key)?.asked ?? 0;
  }

  /** The leaf `key` shown in the place of the one that is. */
  show(key: string): void {
    if (key === this.shownKey) return;
    const [last, next] = [this.leaves.get(this.shownKey), this.leaves.get(key)];
    if (last) {
      last.shows = false;
      last.element.classList.add('off');
      last.hiddenAt = kitFrame();
    }
    if (next) {
      next.shows = true;
      follow(next);
      next.element.classList.remove('off');
    }
    this.shownKey = key;
  }

  /** The leaf `key` let go. */
  drop(key: string): void {
    this.leaves.get(key)?.element.remove();
    this.leaves.delete(key);
    if (key === this.shownKey) this.shownKey = '';
  }
}
