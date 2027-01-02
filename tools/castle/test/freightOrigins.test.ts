import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import { caravanRound } from '../../../src/world/castle/bayQueue.ts';
import { FIRST, ROUND, RUNS } from '../../../src/world/castle/dayBook.ts';
import { merchantFor, MERCHANTS } from '../../../src/world/castle/freightOrigins.ts';
import { DELIVERY } from '../../../src/world/castle/freightRoute.ts';

test('the approaching cart keeps its merchant, town and contract past the bell', () => {
  const towns = ['North farm', 'West mill', 'Green hill', 'Ironbridge'];
  for (let i = 0; i < RUNS; i++) {
    const hour = FIRST + i * ROUND / 3600;
    const coming = caravanRound(hour + (DELIVERY.begins + 1) / 3600);
    const unloaded = caravanRound(hour + (DELIVERY.gone - 1) / 3600);
    const merchant = merchantFor(coming.index);
    assert.equal(merchant, merchantFor(unloaded.index));
    assert.equal(merchant.town, towns[i % 4]);
    assert.equal(merchant.armoury, i % 4 === 3);
  }
  assert.equal(merchantFor(-1), merchantFor(RUNS - 1));
});

test('neighbouring towns send different merchants, coats and animals', () => {
  for (const key of ['name', 'town', 'role', 'tunic', 'hood', 'hide'] as const) {
    assert.equal(new Set(MERCHANTS.map(m => m[key])).size, 4, key);
  }
});

test('the escort has his own face, with a distinct jaw and hair at ward detail', async () => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  try {
    const load = (name: string) => vite.ssrLoadModule('/src/' + name + '.ts');
    const { LOOKS } = await load('world/castle/looks');
    const { FACES, WARD_HEAD_DETAIL, headSDF } = await load('world/castle/folkFace');
    const { headShapes } = await load('world/castle/folkHead');
    const { setHeroDetail } = await load('entities/models/detail');
    const head = LOOKS[merchantFor(0).role].head;
    assert.equal(head.who, 'rowan');
    assert.notEqual(head.hair, LOOKS.stablehand.head.hair);
    assert.notDeepEqual(FACES.rowan.iris, FACES.stablehand.iris);
    // Measure the face itself. A mask can obscure a change to the jaw beneath it.
    const width = (who: string) => {
      let x = 80;
      while (x > 0 && headSDF(x, 39, 37, FACES[who]) > 0) x -= 0.25;
      return 2 * x;
    };
    assert.ok(width(head.who) > width('stablehand') + 4);
    setHeroDetail(WARD_HEAD_DETAIL);
    const { skin, locks, cap } = headShapes(head.who, head);
    for (const part of [skin, locks, cap]) {
      assert.ok(part.attributes.position.count > 100);
      assert.ok(part.attributes.position.array.every(Number.isFinite));
    }
  } finally {
    await vite.close();
  }
});
