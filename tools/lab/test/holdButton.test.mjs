// A button held to confirm (src/ui/holdButton.ts, the pause menu's Abandon run): a whole hold acts however late its
// timer fires, a short one never does, one let go runs back and a press
// soon after goes on from there, and a menu closed
// lets it go.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { HOLD_CLOCK, holdShare, holdToConfirm, resetHold } from '../../../src/ui/holdButton.ts';

const HOLD_MS = 1500;

/** The timers set and not cleared, run by hand: a busy page fires them late. */
let timers = new Map();
let lastTimer = 0;
/** the moment it is on the events' clock (ms) */
let clock = 0;

/** A button as far as a hold reads one. */
class FakeButton extends EventTarget {
  dataset = {};
  classes = new Set();
  classList = { add: (...names) => names.forEach((name) => this.classes.add(name)),
    remove: (...names) => names.forEach((name) => this.classes.delete(name)) };
  style = { setProperty() {} };
  setPointerCapture() {}

  /** Tells the button `type` as it happened at `at` ms, heard `late` ms after. */
  tell(type, at, fields = {}, late = 0) {
    clock = at + late;
    const event = Object.assign(new Event(type), { button: 0, pointerId: 1, ...fields });
    Object.defineProperty(event, 'timeStamp', { value: at });
    this.dispatchEvent(event);
  }
}

/** The timers due by `at` fired, that late. */
function passTo(at) {
  clock = at;
  for (const [id, { run, due }] of [...timers]) {
    if (due <= at && timers.delete(id)) run();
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
  clock = 0;
  HOLD_CLOCK.now = () => clock;
  globalThis.window = Object.assign(new EventTarget(), {
    setTimeout: (run, ms) => {
      timers.set(++lastTimer, { run, due: clock + ms });
      return lastTimer;
    },
  });
  globalThis.clearTimeout = (id) => { timers.delete(id); };
});

test('held through, it acts once', () => {
  const { button, acted } = held();
  button.tell('pointerdown', 0);
  passTo(HOLD_MS);
  button.tell('pointerup', 1600);
  passTo(4000);
  assert.equal(acted.times, 1);
});

test('held through and let go before its late timer fired, it acts once', () => {
  const { button, acted } = held();
  button.tell('pointerdown', 0);
  button.tell('pointerup', 1520);
  passTo(1800);
  assert.equal(acted.times, 1);
});

test('a press heard late, behind a long frame, is held from when it was made', () => {
  const { button, acted } = held();
  button.tell('pointerdown', 0, {}, 300);
  assert.equal(holdShare(button), 0.2);
  passTo(HOLD_MS);
  assert.equal(acted.times, 1);
});

test('let go early, it says to hold and never acts', () => {
  const { button, acted } = held();
  button.tell('pointerdown', 0);
  button.tell('pointerup', 1200);
  assert.ok(button.classes.has('hinting'));
  passTo(4000);
  assert.equal(acted.times, 0);
});

test('let go early, its fill runs back at the pace it came, to none', () => {
  const { button } = held();
  button.tell('pointerdown', 0);
  clock = 600;
  assert.equal(holdShare(button), 0.4);
  button.tell('pointerup', 900);
  assert.equal(holdShare(button), 0.6);
  clock = 1200;
  assert.equal(holdShare(button), 0.4);
  clock = 5000;
  assert.equal(holdShare(button), 0);
});

test('pressed again while its fill runs back, it goes on from there', () => {
  const { button, acted } = held();
  button.tell('pointerdown', 0);
  button.tell('pointerup', 900);
  button.tell('pointerdown', 1200);
  passTo(2090);
  assert.equal(acted.times, 0);
  passTo(2100);
  assert.equal(acted.times, 1);
});

test('clicks one after another never act', () => {
  const { button, acted } = held();
  for (let at = 0; at < 10_000; at += 250) {
    passTo(at);
    button.tell('pointerdown', at);
    passTo(at + 100);
    button.tell('pointerup', at + 100);
  }
  assert.equal(acted.times, 0);
});

test('once it has acted, a press begins again from empty', () => {
  const { button, acted } = held();
  button.tell('pointerdown', 0);
  passTo(HOLD_MS);
  button.tell('pointerup', 1600);
  button.tell('pointerdown', 1700);
  assert.equal(holdShare(button), 0);
  passTo(3100);
  assert.equal(acted.times, 1);
});

test('the press taking the focus away lets no pointer hold go, but a key\'s', () => {
  const pointer = held();
  pointer.button.tell('pointerdown', 0);
  pointer.button.tell('blur', 1);
  passTo(HOLD_MS);
  assert.equal(pointer.acted.times, 1);
  const key = held();
  key.button.tell('keydown', 2000, { code: 'Enter' });
  key.button.tell('blur', 2001);
  passTo(5000);
  assert.equal(key.acted.times, 0);
});

test('its menu closed mid-hold, it never acts and keeps none of the hold', () => {
  const { button, acted } = held();
  button.tell('pointerdown', 0);
  clock = 1000;
  resetHold(button);
  assert.equal(holdShare(button), 0);
  passTo(4000);
  button.tell('pointerup', 4100);
  assert.equal(acted.times, 0);
});
