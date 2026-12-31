import assert from 'node:assert/strict';
import test from 'node:test';
import { jobs } from '../../../src/data/neighbourJobs.ts';
import type { CastleSpeaker, Livery } from '../../../src/data/castle.ts';

const household: Record<CastleSpeaker | Livery, boolean> = {
  carrier: true, castellan: true, chronicler: true, cook: true, falconer: true,
  gardener: true, gateSergeant: true, guard: true, housekeeper: true, page: true,
  quartermaster: true, recruit: true, smith: true, stablehand: true,
};

test('castle staff, road neighbours and village residents can answer all four questions', () => {
  const roles = [...Object.keys(household), 'archer', 'elder', 'hallKeeper', 'inspector', 'planter', 'porter', 'rowan',
    'traveller', 'villager', 'woodcutter'];
  for (const role of roles) {
    assert.ok(jobs[role]?.title.trim(), role);
    for (const prompt of ['work', 'advice', 'reply', 'thanks'] as const) {
      assert.ok(jobs[role][prompt].length >= 5, role + ' ' + prompt);
    }
  }
});

test('each answer fits one short spoken line in its own voice', () => {
  const used = new Set<string>();
  for (const job of Object.values(jobs)) {
    for (const line of [...job.work, ...job.advice, ...job.reply, ...job.thanks]) {
      assert.equal(line, line.trim());
      assert.ok(line.length < 100, line);
      assert.doesNotMatch(line, /[\r\n]/);
      assert.match(line, /\b(I|my|me|myself|we|us|our)\b/i);
      assert.ok(!used.has(line), 'Repeated answer ' + line);
      used.add(line);
    }
  }
});
