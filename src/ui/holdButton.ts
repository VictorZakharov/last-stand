// A button that acts only once held down for a while (the pause menu's Abandon run): pressed, a fill runs across it
// as long as the hold takes; let go before it's full, it says to hold instead, so a stray click or tap never ends a
// run, and the fill runs back at the pace it came, so a press soon after goes on from where it had got (from the
// owner: "it should start counting back when I release the button... not disappear... so second click after hold will
// not lose much timer"). By the mouse, a finger or the keyboard (Enter or Space held while it has the focus).
//
// How far it has got is reckoned here alone, from the events' own times, for the fill (`holdShare`) and the act alike.
// The fill once kept a clock of its own, begun at the first frame that drew the button held and never forgotten once
// it was let go: from the second press on it stood full, or went on from the press before, for the whole hold.

/** what a hold-to-confirm button does */
export interface HoldOptions {
  /** how long it's held (ms) before it acts */
  ms: number;
  /** what it says, over its label, when let go too soon */
  hint: string;
  /** what it does once held long enough */
  done: () => void;
}

/** how long the hint stays over the label (ms) */
const HINT_MS = 1800;
/** the keys that hold a focused button, as a click of it */
const HOLD_KEYS = ['Enter', 'Space', 'NumpadEnter'];

/** how much short of the whole hold still counts (ms): its fill is painted full a step before its end */
const NEARLY_MS = 40;
/** each button's hold: how far it has got (0 to 1), and what lets it go unsaid */
const holds = new WeakMap<Element, { share: () => number; reset: () => void }>();

/** The moment it is on the events' clock (ms): a harness holds `performance.now` still, and stamps no event by it. */
export const HOLD_CLOCK = { now: (): number => new Event('hold').timeStamp };

/** `button` made to act only once held for `ms` (`.hold-btn`, `styles/_modals.scss`); a click alone does nothing. */
export function holdToConfirm(button: HTMLElement, { ms, hint, done }: HoldOptions): void {
  let held = 0;
  let hinted = 0;
  /** how much of the hold (ms) was behind it at `since`, by the events' own times: more from there on while it's
   *  held, less once it's let go */
  let behind = 0;
  let since = 0;
  /** how long it must be held (ms) */
  let holdMs = ms;
  /** whether a key holds it, not the pointer */
  let byKey = false;
  button.classList.add('hold-btn');
  button.dataset.hint = hint;
  button.dataset.holdMs = String(ms);

  const behindAt = (at: number): number => {
    const passed = Math.max(0, at - since);
    return held ? Math.min(holdMs, behind + passed) : Math.max(0, behind - passed);
  };
  const start = (at: number, key: boolean) => {
    if (held) return;
    clearTimeout(hinted);
    button.classList.remove('hinting');
    // (read at each press: `lab ui --states pauseAbandon --canary` sets it to 0, and a click must be caught acting)
    holdMs = Number(button.dataset.holdMs);
    behind = behindAt(at);
    since = at;
    byKey = key;
    button.style.setProperty('--hold-ms', `${holdMs}ms`);
    button.classList.add('holding');
    // (from the press itself, which a long frame hands over late)
    held = window.setTimeout(finish, Math.max(0, holdMs - behind - (HOLD_CLOCK.now() - at)));
  };
  /** The hold over at `at`, `left` ms of it still behind the button. */
  const stop = (at: number, left: number) => {
    clearTimeout(held);
    held = 0;
    behind = left;
    since = at;
    button.classList.remove('holding');
  };
  const finish = () => {
    stop(0, 0);
    done();
  };
  const letGo = (at: number) => {
    if (!held) return;
    stop(at, behindAt(at));
    button.classList.add('hinting');
    hinted = window.setTimeout(() => button.classList.remove('hinting'), HINT_MS);
  };
  // (held its whole time by the events' own clock it acts, its timer fired or not: with the game's frames long, the
  // browser hands the page the lift before the timer due ahead of it, and a full hold let go as its fill ended only
  // said to hold; from play, "abandoning a run sometimes does not work")
  const lifted = (at: number) => {
    if (held && behindAt(at) >= holdMs - NEARLY_MS) finish();
    else letGo(at);
  };
  holds.set(button, { share: () => behindAt(HOLD_CLOCK.now()) / (holdMs || 1), reset: () => stop(0, 0) });

  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    // (held on its own pointer: a finger drifting a little off it doesn't let go)
    button.setPointerCapture(e.pointerId);
    start(e.timeStamp, false);
  });
  button.addEventListener('pointerup', (e) => lifted(e.timeStamp));
  button.addEventListener('pointercancel', (e) => letGo(e.timeStamp));
  // a long press on a phone opens no menu over it
  button.addEventListener('contextmenu', (e) => e.preventDefault());
  button.addEventListener('keydown', (e) => {
    if (!HOLD_KEYS.includes(e.code)) return;
    e.preventDefault();
    if (!e.repeat) start(e.timeStamp, true);
  });
  button.addEventListener('keyup', (e) => {
    if (HOLD_KEYS.includes(e.code)) lifted(e.timeStamp);
  });
  // (a key's hold alone: the pointer's press is on the engine's canvas, so pressing a button that had the focus takes
  // it away, and the hold was let go as it began)
  button.addEventListener('blur', (e) => { if (byKey) letGo(e.timeStamp); });
  window.addEventListener('blur', (e) => letGo(e.timeStamp));
}

/** How much of its hold `button` has behind it now (0 to 1): what its fill shows. */
export function holdShare(button: Element): number {
  return holds.get(button)?.share() ?? 0;
}

/** `button`'s hold let go, none of it left, and its hint taken away, unsaid (the menu it's on closed: held on, it
 *  acted after it). */
export function resetHold(button: HTMLElement): void {
  holds.get(button)?.reset();
  button.classList.remove('hinting');
}
