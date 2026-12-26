import assert from 'node:assert/strict';
import { test } from 'node:test';
import ui from '../node/commands/ui.mjs';
import { parseCommandLine } from '../node/options.mjs';

const sizes = '1920x1080@1,628x545@1.25';
const selected = parseCommandLine(['ui', '--resize', sizes, '--states', 'scoresParty,help']).options;

test('resizing keeps all lobby visits before combat, with separate pictures and problems', async () => {
  let size;
  const order = [];
  const side = {
    page: { evaluate: () => [size.width, size.height, size.ratio] },
    showOn(screen) { size = screen; },
    production: { take: () => [] },
    picturedCommand(_, { state }) {
      order.push([state, size.width]);
      const problems = state === 'help' && size.width === 628 ? ['help: clipped'] : [];
      return { text: state, problems, moments: [{ label: state }] };
    },
  };
  const result = await ui.each(side, selected);
  assert.deepEqual(order, [['help', 1920], ['help', 628], ['scoresParty', 1920], ['scoresParty', 628]]);
  assert.deepEqual(result.problems, ['628x545@1.25 help: clipped']);
  assert.deepEqual(result.moments.map(moment => moment.label), [
    '1920x1080@1 help', '628x545@1.25 help', '1920x1080@1 scoresParty', '628x545@1.25 scoresParty',
  ]);
  side.page.evaluate = () => [1920, 1080, 1];
  await assert.rejects(ui.each(side, selected), /expected 628x545@1.25/);
});

test('resizing requires named states and unambiguous sizes', async () => {
  await assert.rejects(ui.each({}, { ...selected, states: undefined }), /needs --states/);
  await assert.rejects(ui.each({}, { ...selected, screens: selected.resize }), /takes the place/);
});
