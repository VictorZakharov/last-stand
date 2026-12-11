// `lab ui`'s states each held to a limit of their own (node/commands/ui.mjs, side.mjs `commandLimitOf`, #386): a state
// whose page never answers fails at it, naming the state and the last step its page said, its page closed, the
// states before it answered as ever. The limits are set short for the test before the lab's modules are read: every
// command's 2 s (a state let past its own fails at that one, never holding the test), a state's 50 ms.
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.LAB_COMMAND_TIMEOUT_MS = '2000';
process.env.LAB_UI_STATE_TIMEOUT_MS = '50';
const { Side, commandLimitOf } = await import('../node/side.mjs');
const { default: ui } = await import('../node/commands/ui.mjs');

/** A report as a state's page function returns one. */
function reportOf(state) {
  return { text: `${state}: shown`, problems: [], moments: [] };
}

/**
 * A side whose page answers every state but `hangs`, which it never answers, saying `step` of it first as the page's
 * `__labProgress` does; `closed` says whether its page was closed.
 */
function sideHangingAt(hangs, step) {
  const side = Object.create(Side.prototype);
  const page = {
    closed: false,
    evaluate(work, [fn, options]) {
      assert.equal(fn, 'ui');
      if (options.state !== hangs) return Promise.resolve(reportOf(options.state));
      setTimeout(() => {
        side.commandProgress = { message: `${hangs}: ${step}`, started: Date.now() };
      }, 0);
      return new Promise(() => {});
    },
    async close() {
      page.closed = true;
    },
    isClosed: () => page.closed,
  };
  Object.assign(side, {
    page,
    afresh: false,
    errors: [],
    lastLines: ['the lobby shown', 'help opened'],
    commandProgress: null,
    production: { answersHealth: true, take: () => [] },
  });
  return { side, page };
}

test('a state whose page never answers fails at its limit, naming the state and its last step', async () => {
  const { side, page } = sideHangingAt('help', 'checking');
  const started = Date.now();
  await assert.rejects(ui.each(side, { states: ['lobby', 'help'] }), (error) => {
    assert.match(error.message, /^lab: ui \(the state help\): its work on the page hadn't returned after 0\.1 s/);
    assert.match(error.message, /LAB_UI_STATE_TIMEOUT_MS sets a state's limit/);
    assert.match(error.message, /its last step said: help: checking \(\d+ s before\)/);
    assert.match(error.message, /its last lines: the lobby shown \| help opened/);
    assert.doesNotMatch(error.message, /the state lobby/);
    return true;
  });
  assert.ok(Date.now() - started < 1500, 'cut off at the state\'s limit, not every command\'s');
  assert.equal(page.closed, true);
  assert.equal(side.page, null);
  assert.equal(side.production.answersHealth, true);
});

test('states that answer within the limit are reported as ever', async () => {
  const { side, page } = sideHangingAt('none', 'checking');
  const result = await ui.each(side, { states: ['lobby', 'help'] });
  assert.match(result.text, /lobby: shown/);
  assert.match(result.text, /help: shown/);
  assert.deepEqual(result.problems, []);
  assert.equal(page.closed, false);
});

test('a call\'s limit is a shorter one than every command\'s alone', () => {
  const short = commandLimitOf({ ms: 1000, at: 'the state help', setBy: 'a state\'s limit' });
  assert.deepEqual(short, { ms: 1000, at: 'the state help', setBy: 'a state\'s limit' });
  const longer = commandLimitOf({ ms: 5000, at: 'the state help', setBy: 'a state\'s limit' });
  assert.equal(longer.ms, 2000);
  assert.equal(longer.setBy, 'LAB_COMMAND_TIMEOUT_MS sets the limit');
  assert.equal(commandLimitOf().ms, 2000);
  assert.equal(commandLimitOf({ ms: 1000 }).setBy, 'the command sets this call\'s limit');
});
