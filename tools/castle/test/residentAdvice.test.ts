import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import type { TalkContext } from '../../../src/data/talk.ts';
import { captionPose } from '../../../src/game/neighbourSpeech.ts';
import { dilemmas } from '../../../src/data/neighbourDilemmas.ts';

test('each named resident keeps both choices open until the visitor really offers one', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  t.after(() => server.close());
  const { CASTLE_SPEAKERS } = await server.ssrLoadModule('/src/data/castleTalk.ts') as
    typeof import('../../../src/data/castleTalk.ts');
  assert.equal(Object.keys(CASTLE_SPEAKERS).length, 9);
  for (const [who, speaker] of Object.entries(CASTLE_SPEAKERS)) for (const index of [0, 1]) {
    let seen: string[] = ['hello', 'a1'];
    const context = { heard: (key: string) => seen.includes(key) } as TalkContext;
    const visit = (id: string) => {
      const node = speaker.nodes[id];
      const choices = node.replies.filter(r => !r.when || r.when(context));
      const to = choices.map(r => r.to);
      assert.equal(new Set(to).size, to.length);
      const words = node.says.map(s => typeof s === 'string' ? s : s(context)).join(' ');
      if (!seen.includes(id)) seen.push(id);
      return { to, words, choices };
    };
    const offer = visit(speaker.start(context));
    if (who === 'quartermaster') assert.equal(offer.choices[0].act, 'ledger');
    assert.ok(offer.to.includes('concern'));
    const asking = visit('concern');
    assert.equal(asking.words, dilemmas[who].ask);
    assert.equal(asking.choices[2].text, 'Something else…');
    assert.deepEqual(visit(asking.to[2]!).to, offer.to);
    const question = visit('concern');
    const choice = dilemmas[who].answers[index];
    assert.equal(question.choices[index].text, choice.label);
    const result = visit(question.to[index]!);
    assert.equal(result.words, choice.reply);
    assert.ok(!result.to.includes('concern') && !result.to.includes('outcome'));
    assert.ok(!visit('a0').to.includes('outcome'));
    seen = JSON.parse(JSON.stringify(seen));
    const later = visit(speaker.start(context));
    assert.ok(later.to.includes('outcome') && !later.to.includes('concern'));
    assert.deepEqual(visit('a0').to, later.to);
    const outcome = visit('outcome');
    assert.equal(outcome.words, choice.recall);
    assert.deepEqual(outcome.to, later.to);
    for (const words of [asking.words, result.words, outcome.words]) {
      const sample = captionPose(words);
      let peak = 0;
      for (let k = 0; k < 400; k++) peak = Math.max(peak, sample(1 / 30).open);
      assert.ok(peak > 0.5);
      assert.deepEqual(sample(1 / 30), { open: 0, round: 0, smile: 0, brow: 0 });
    }
  }
});
