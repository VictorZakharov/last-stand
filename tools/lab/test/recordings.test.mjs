// Load the game's real URL maps. A pair on disk is no help if a caller still plays only the MP3.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { createServer } from 'vite';

function checkPairs(folder, clips) {
  const dir = new URL('../../../src/audio/' + folder + '/', import.meta.url);
  const expected = readdirSync(dir).filter(name => name.endsWith('.webm')).sort();
  const found = clips.map(({ url, fallback }) => {
    const path = url.split('?')[0];
    assert.ok(path.includes('/audio/' + folder + '/'), path);
    assert.equal(fallback.split('?')[0], path.replace(/\.webm$/, '.mp3'));
    return path.split('/').at(-1);
  });
  assert.deepEqual(found.sort(), expected);
}

test('every effect and scene stem plays its WebM first with the matching fallback', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const load = name => vite.ssrLoadModule('/src/core/' + name + '.ts');
    const { DOVE_CLIPS } = await load('sounds/dove');
    const { CHEERS, CLAPS, GREETINGS, HUMS, NODS, SHAKES } = await load('sounds/emotes');
    const { MOON_CLIPS } = await load('sounds/moonleap');
    const { cards } = await load('sounds/wordwatch');
    checkPairs('sfx', [
      ...Object.values(DOVE_CLIPS), ...Object.values(MOON_CLIPS), ...Object.values(cards),
      ...CHEERS, ...CLAPS, ...GREETINGS, ...HUMS, ...NODS, ...SHAKES,
    ]);
    const { HOLLIS_STEMS } = await load('hollisScore');
    const { STAR_SOUND } = await load('sounds/hollowStar');
    const { WAY_SOUNDS } = await load('sounds/trialWay');
    checkPairs('sounds', [...HOLLIS_STEMS, STAR_SOUND, ...Object.values(WAY_SOUNDS)]);
  } finally {
    await vite.close();
  }
});
