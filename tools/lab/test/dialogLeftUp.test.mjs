// A `lab ui` state that closes with a dialog still up, named as its own problem (page/dialogLeftUp.ts, #1632).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dialogLeftUp } from '../page/dialogLeftUp.ts';

/** The game's dialogs, one of them up or none, and how often they were put away. */
const dialogs = (up) => {
  const state = { up, closed: 0 };
  return {
    state,
    open: () => state.up,
    close: () => {
      state.up = false;
      state.closed++;
    },
  };
};

test('a state that closes with a dialog up is named, and the dialog put away for the next', () => {
  const left = dialogs(true);
  const problems = dialogLeftUp('skillTipsTouch', left);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^skillTipsTouch: closed with a dialog still up/);
  assert.equal(left.state.up, false);
  assert.deepEqual(dialogLeftUp('sheetTouch', left), [], 'the state after it is clear');
});

test('a state that leaves nothing up has no problem, and nothing is put away', () => {
  const none = dialogs(false);
  assert.deepEqual(dialogLeftUp('sheetTouch', none), []);
  assert.equal(none.state.closed, 0);
});
