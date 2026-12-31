import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JOBS } from '../../../src/world/castle/jobs.ts';
import { WATCH } from '../../../src/world/castle/watch.ts';

test('no indoor worker or keep drill shields their eyes from the sun', () => {
  const jobs = [JOBS.baker, JOBS.chronicler, JOBS.housekeeper, JOBS.page, JOBS.quartermaster, JOBS.valet];
  const indoor = [...jobs.flat(2), ...WATCH.slice(5).flat()];
  assert.equal(indoor.length, 91);
  assert.ok(JOBS.quartermaster.flat().some(([name, action]) => name === 'Sign the stores order' && action === 'write'));
  for (const [name, action] of indoor) assert.notEqual(action, 'shade', name);
  assert.ok(JOBS.falconer.flat().some(([, action]) => action === 'shade'));
});
