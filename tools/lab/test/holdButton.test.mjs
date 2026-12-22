// A button held to confirm (src/ui/holdButton.ts, the pause menu's Abandon run): a whole hold acts however late its
// timer fires, a short one never does, and a menu closed lets it go.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { holdToConfirm, resetHold } from '../../../src/ui/holdButton.ts';

const HOLD_MS = 2000;

/** The timers set and not cleared, run by hand: a busy page fires them late. */
let timers = new Map();
let lastTimer = 0;

/** A button as far as a hold reads one. */
class FakeButton extends EventTarget {
  dataset = {};
  classes = new Set();
  classList = { add: (...names) => names.forEach((name) => this.classes.add(name)),
    remove: (...names) => names.forEach((name) => this.classes.delete(name)) };
  style = { setProperty() {} };
  setPointerCapture() {}

  /** Tells the button `type` as it happened at `at` ms. */
  tell(type, at, fields = {}) {
    const event = Object.assign(new Event(type), { button: 0, pointerId: 1, ...fields });
    Object.defineProperty(event, 'timeStamp', { value: at });
    this.dispatchEvent(event);
  }
}

/** The timers due by a hold's whole length fired. */
function fireHold() {
  for (const [id, { run, ms }] of [...timers]) {
    if (ms !== HOLD_MS || !timers.delete(id)) continue;
    run();
  }
}

/** A button made to act once held, and how many times it did. */
function held() {
  const button = new FakeButton();
  const acted = { times: 0 };
  holdToConfirm(button, { ms: HOLD_MS, hint: 'Hold', done: () => { acted.times++; } });
  return { button, acted };
}

beforeEach(() => {
  timers = new Map();
  globalThis.window = Object.assign(new EventTarget(), {
    setTimeout: (run, ms) => { timers.set(++lastTimer, { run, ms }); return lastTimer; },
  });
  globalThis.clearTimeout = (id) => { timers.delete(id); };
});

test('held through, it acts once', () => {
  const { button, acted } = held();
  button.tell('pointerdown', 0);
  fireHold();
  button.tell('pointerup', 2100);
  assert.equal(acted.times, 1);
});

test('held through and let go before its late timer fired, it acts once', () => {
  const { button, acted } = held();
  button.tell('pointerdown', 0);
  button.tell('pointerup', 2020);
  fireHold();
  assert.equal(acted.times, 1);
});

test('let go early, it says to hold and never acts', () => {
  const { button, acted } = held();
  button.tell('pointerdown', 0);
  button.tell('pointerup', 1500);
  fireHold();
  assert.equal(acted.times, 0);
  assert.ok(button.classes.has('hinting'));
});

test('the press taking the focus away lets no pointer hold go, but a key\'s', () => {
  const pointer = held();
  pointer.button.tell('pointerdown', 0);
  pointer.button.tell('blur', 1);
  fireHold();
  assert.equal(pointer.acted.times, 1);
  const key = held();
  key.button.tell('keydown', 0, { code: 'Enter' });
  key.button.tell('blur', 1);
  fireHold();
  assert.equal(key.acted.times, 0);
});

test('its menu closed mid-hold, it never acts', () => {
  const { button, acted } = held();
  button.tell('pointerdown', 0);
  resetHold(button);
  fireHold();
  button.tell('pointerup', 2500);
  assert.equal(acted.times, 0);
});
