// The castle as a beta (src/core/betaFeatures.ts): in Node, as in production, off till a player's choice turns it on.
// A choice is read once, as the module loads, so each case loads it afresh. What the village shows by it is played on a
// production build by `lab pwa --part castle`.
import assert from 'node:assert/strict';
import { test } from 'node:test';

type Betas = typeof import('../../../src/core/betaFeatures.ts');

const ENTRY = 'last-stand.beta.castle.v1';
const ARCH = { beta: 'castle' } as const;
let loaded = 0;

/** The module as a page starts it where storage holds `kept`, and that storage. */
async function startedWith(kept: Record<string, string>): Promise<{ betas: Betas; storage: Map<string, string> }> {
  const storage = new Map(Object.entries(kept));
  Object.assign(globalThis, {
    localStorage: {
      getItem: (name: string) => storage.get(name) ?? null,
      setItem: (name: string, value: string) => { storage.set(name, value); },
    },
  });
  loaded += 1;
  const betas = await import(`../../../src/core/betaFeatures.ts?start=${loaded}`) as Betas;
  return { betas, storage };
}

test('the castle is offered to nobody who has not switched it on', async () => {
  const starts: Record<string, string>[] = [{}, { [ENTRY]: 'off' }, { [ENTRY]: 'nonsense' }];
  for (const kept of starts) {
    const { betas } = await startedWith(kept);
    assert.equal(betas.offered(ARCH), false);
    assert.equal(betas.offered({}), true);
    assert.deepEqual(betas.betasOn(), []);
  }
});

test('a choice is kept, holds from the next load and says so till then', async () => {
  const { betas, storage } = await startedWith({});
  betas.chooseBeta('castle', true);
  assert.equal(storage.get(ENTRY), 'on');
  assert.equal(betas.offered(ARCH), false);
  assert.equal(betas.betaPending('castle'), true);
  const next = await startedWith(Object.fromEntries(storage));
  assert.equal(next.betas.offered(ARCH), true);
  assert.equal(next.betas.betaPending('castle'), false);
});

test('a worker, with no storage, builds by the features its page has on', async () => {
  const page = await startedWith({ [ENTRY]: 'on' });
  Object.assign(globalThis, { localStorage: undefined });
  loaded += 1;
  const worker = await import(`../../../src/core/betaFeatures.ts?start=${loaded}`) as Betas;
  assert.equal(worker.betaOn('castle'), false);
  worker.setBetas(page.betas.betasOn());
  assert.equal(worker.betaOn('castle'), true);
});
