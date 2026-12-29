// Tunable values set for one film and put back after it (page/tunes.ts `tunesNow`): left set, every film from the next
// start on was of the values it was to be seen beside, and a pair of them the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const game = { 'plant.on': [1], 'plant.way': [1, 2, 3] };
globalThis.window = {
  __tune: (path, value) => { game[path] = value; },
  __tuned: (path) => game[path],
};
// (the game's own tuning is stood in for: it registers nothing outside a dev build)
registerHooks({
  resolve(specifier, context, next) {
    if (!specifier.endsWith('core/tuning')) return next(specifier, context);
    return { url: 'data:text/javascript,', shortCircuit: true };
  },
});
const { setTunes, tunesNow } = await import('../page/tunes.ts');

test('a value set for one film is as it was for the next', () => {
  const asWas = tunesNow(['plant.on', 'plant.way[0,2]']);
  setTunes({ 'plant.on': [0], 'plant.way[0,2]': [9] });
  assert.deepEqual(game, { 'plant.on': [0], 'plant.way': [9, 2, 9] }, 'both are set');
  setTunes({});
  assert.deepEqual(game['plant.on'], [0], 'setting nothing puts nothing back');
  setTunes(asWas);
  assert.deepEqual(game, { 'plant.on': [1], 'plant.way': [1, 2, 3] }, 'both are put back');
});
