// Check the recordings against the words on every library card, including branches of the same question.
import assert from 'node:assert/strict';
import { basename, dirname } from 'node:path';
import { test } from 'node:test';
import { createServer } from 'vite';
import { wordsOf as caption } from '../../../src/data/moods.ts';
import { scriptOf, SPEAKERS, wordsOf } from '../../lips/script.ts';

const words = line => line.words.map(({ word }) => word);
const script = new Map(scriptOf('hollis').map(line => [line.id, line]));

test('every Hollis reply has a recording of the displayed words', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const { HOLLIS, said } = await vite.ssrLoadModule('/src/data/talk.ts');
    const { reply } = await vite.ssrLoadModule('/src/audio/hollis.ts');
    const { SCENES } = await vite.ssrLoadModule('/tools/talk/scenes.ts');
    const states = [
      SCENES.hollis.hero, SCENES.hunt.hero, SCENES.medallion.hero,
      { challengeDone: true, challengeCount: 1, challengeNeed: 10 },
      { challengeDone: true, challengeCount: 10, challengeNeed: 10 },
      { ruinsSeen: true }, { ruinsOpen: true }, { ruinsOpen: true, trialsFound: true },
    ];
    for (const [node, card] of Object.entries(HOLLIS.nodes)) {
      for (const state of states) {
        const hero = { ...SCENES.hollis.hero, ...state };
        const line = reply(node, hero);
        const text = caption(card.says.map(s => said(s, hero)).join(' '));
        const spoken = text.replace(/\b15\b/g, 'fifteen').replace(/\b2%/g, 'two percent');
        const take = script.get(line);
        assert.ok(take, node + ' has no Hollis recording');
        assert.deepEqual(words(take), words(wordsOf(spoken)), node + ' playing ' + line);
      }
    }
    for (const who of SPEAKERS) {
      const path = who === 'hollis' || who === 'castle' ? who : who + '/poses';
      const audio = await vite.ssrLoadModule('/src/audio/' + path + '.ts');
      const recording = who === 'castle' ? audio.castleRecording : audio.recording;
      for (const { id, path: source } of scriptOf(who)) {
        const { url, fallback } = recording(id);
        const stem = `/${basename(dirname(source))}/${basename(source, '.webm')}`;
        assert.ok(url?.split('?')[0].endsWith(stem + '.webm'), stem);
        assert.ok(fallback?.split('?')[0].endsWith(stem + '.mp3'), stem);
      }
    }
  } finally {
    await vite.close();
  }
});
