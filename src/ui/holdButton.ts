// A button that acts only once held down for a while (the pause menu's Abandon run): pressed, a fill runs across it
// as long as the hold takes; let go before it's full, it says to hold instead, so a stray click or tap never ends a
// run. By the mouse, a finger or the keyboard (Enter or Space held while it has the focus).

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
/** what lets each button's hold go unsaid (`resetHold`) */
const lets = new WeakMap<HTMLElement, () => void>();

/** `button` made to act only once held for `ms` (`.hold-btn`, `styles/_modals.scss`); a click alone does nothing. */
export function holdToConfirm(button: HTMLElement, { ms, hint, done }: HoldOptions): void {
  let held = 0;
  let hinted = 0;
  /** when it was pressed and how long it must be held, by the events' own times (ms) */
  let since = 0;
  let holdMs = ms;
  /** whether a key holds it, not the pointer */
  let byKey = false;
  button.classList.add('hold-btn');
  button.dataset.hint = hint;
  button.dataset.holdMs = String(ms);

  const start = (at: number, key: boolean) => {
    if (held) return;
    clearTimeout(hinted);
    button.classList.remove('hinting');
    // (read at each press: `lab ui --states pauseAbandon --canary` sets it to 0, and a click must be caught acting)
    holdMs = Number(button.dataset.holdMs);
    since = at;
    byKey = key;
    button.style.setProperty('--hold-ms', `${holdMs}ms`);
    button.classList.add('holding');
    held = window.setTimeout(finish, holdMs);
  };
  const stop = () => {
    clearTimeout(held);
    held = 0;
    button.classList.remove('holding');
  };
  const finish = () => {
    stop();
    done();
  };
  const letGo = () => {
    if (!held) return;
    stop();
    button.classList.add('hinting');
    hinted = window.setTimeout(() => button.classList.remove('hinting'), HINT_MS);
  };
  // (held its whole time by the events' own clock it acts, its timer fired or not: with the game's frames long, the
  // browser hands the page the lift before the timer due ahead of it, and a full hold let go as its fill ended only
  // said to hold; from play, "abandoning a run sometimes does not work")
  const lifted = (at: number) => {
    if (held && at - since >= holdMs - NEARLY_MS) finish();
    else letGo();
  };
  lets.set(button, stop);

  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    // (held on its own pointer: a finger drifting a little off it doesn't let go)
    button.setPointerCapture(e.pointerId);
    start(e.timeStamp, false);
  });
  button.addEventListener('pointerup', (e) => lifted(e.timeStamp));
  button.addEventListener('pointercancel', letGo);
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
  button.addEventListener('blur', () => { if (byKey) letGo(); });
  window.addEventListener('blur', letGo);
}

/** `button`'s hold let go and its hint taken away, unsaid (the menu it's on closed: held on, it acted after it). */
export function resetHold(button: HTMLElement): void {
  lets.get(button)?.();
  button.classList.remove('hinting');
}
