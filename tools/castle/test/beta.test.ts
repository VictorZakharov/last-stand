// The castle as a beta (src/core/betaFeatures.ts): in Node, as in production, off till a player's choice turns it on.
// Each case loads the module afresh, as a page starts it. What the village does by it is played on a production build
// by `lab pwa --part castle`.
import assert from 'node:assert/strict';
import { test } from 'node:test';

type Betas = typeof import('../../../src/core/betaFeatures.ts');

const ENTRY = 'last-stand.beta.castle.v1';
const TOLD = 'last-stand.beta.castle.told.v1';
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

/** Whether the castle was on each time `betas` told of a change, as whoever asked to be told sees it. */
function toldBy(betas: Betas): boolean[] {
  const told: boolean[] = [];
  betas.onBetaChange(() => told.push(betas.offered(ARCH)));
  return told;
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

test('a choice takes effect at once, any number of times, and is kept', async () => {
  const { betas, storage } = await startedWith({});
  const told = toldBy(betas);
  for (const on of [true, false, true, false, true]) {
    betas.chooseBeta('castle', on);
    assert.equal(betas.offered(ARCH), on);
    assert.equal(storage.get(ENTRY), on ? 'on' : 'off');
  }
  assert.deepEqual(told, [true, false, true, false, true]);
  const next = await startedWith(Object.fromEntries(storage));
  assert.equal(next.betas.offered(ARCH), true);
});

test('a choice written by the account or another tab holds once it is read again', async () => {
  const { betas, storage } = await startedWith({ [ENTRY]: 'on' });
  const told = toldBy(betas);
  storage.set(ENTRY, 'off');
  assert.equal(betas.offered(ARCH), true);
  betas.readBetasAgain();
  assert.equal(betas.offered(ARCH), false);
  assert.deepEqual(told, [false]);
});

test('a choice storage would not take holds, whatever is read there after', async () => {
  const { betas } = await startedWith({ [ENTRY]: 'off' });
  const setItem = localStorage.setItem;
  localStorage.setItem = () => { throw new Error('full'); };
  betas.chooseBeta('castle', true);
  localStorage.setItem = setItem;
  betas.readBetasAgain();
  assert.equal(betas.betaOn('castle'), true);
  betas.chooseBeta('castle', false);
  betas.readBetasAgain();
  assert.equal(betas.betaOn('castle'), false);
});

test('with no storage a choice holds for the visit, and where none was made every feature is off', async () => {
  Object.assign(globalThis, { localStorage: undefined });
  loaded += 1;
  const betas = await import(`../../../src/core/betaFeatures.ts?start=${loaded}`) as Betas;
  assert.equal(betas.betaOn('castle'), false);
  betas.chooseBeta('castle', true);
  assert.equal(betas.betaOn('castle'), true);
  assert.equal(betas.betaUntold('castle'), false);
});

test('a party plays by its host\'s choice, which nobody in it can change', async () => {
  const host = await startedWith({ [ENTRY]: 'on' });
  const said: unknown = JSON.parse(JSON.stringify(host.betas.betasOn()));
  // a guest without it, in a room that has it
  const guest = await startedWith({ [ENTRY]: 'off' });
  guest.betas.holdBetas(guest.betas.readBetas(said));
  assert.equal(guest.betas.offered(ARCH), true);
  assert.equal(guest.betas.betasHeld(), true);
  guest.betas.chooseBeta('castle', true);
  assert.equal(guest.storage.get(ENTRY), 'off');
  // (his account's copy come down meanwhile changes his own choice, never the room's)
  guest.betas.readBetasAgain();
  assert.equal(guest.betas.offered(ARCH), true);
  // what he'd tell a guest of his own, the room handed on to him
  assert.deepEqual(guest.betas.betasOn(), ['castle']);
  guest.betas.holdBetas(null);
  assert.equal(guest.betas.offered(ARCH), false);
  // and one with it, in a room that hasn't
  const other = await startedWith({ [ENTRY]: 'on' });
  other.betas.holdBetas(other.betas.readBetas([]));
  assert.equal(other.betas.offered(ARCH), false);
  other.betas.holdBetas(null);
  assert.equal(other.betas.offered(ARCH), true);
});

test('what a host\'s welcome says is read whatever it is', async () => {
  const { betas } = await startedWith({});
  for (const said of [undefined, null, 'castle', 7, {}, ['moat']]) assert.deepEqual(betas.readBetas(said), []);
  assert.deepEqual(betas.readBetas(['moat', 'castle', 'castle']), ['castle']);
});

test('a player is told of the castle once, and never where he has switched it off', async () => {
  const fresh = await startedWith({});
  assert.equal(fresh.betas.betaUntold('castle'), true);
  fresh.betas.toldOfBeta('castle');
  assert.equal(fresh.betas.betaUntold('castle'), false);
  assert.equal(fresh.storage.get(TOLD), '1');
  assert.equal(fresh.storage.has(ENTRY), false);
  // (on from before there was anything to be told: told once too)
  assert.equal((await startedWith({ [ENTRY]: 'on' })).betas.betaUntold('castle'), true);
  assert.equal((await startedWith({ [ENTRY]: 'off' })).betas.betaUntold('castle'), false);
  assert.equal((await startedWith({ [ENTRY]: 'on', [TOLD]: '1' })).betas.betaUntold('castle'), false);
  // (chosen in the menu, he knows of it)
  const chose = await startedWith({});
  chose.betas.chooseBeta('castle', true);
  assert.equal(chose.betas.betaUntold('castle'), false);
});

test('village notice checks read storage once and refresh after a tab or account change', async () => {
  const { betas, storage } = await startedWith({ [TOLD]: '1' });
  const read = localStorage.getItem;
  let reads = 0;
  localStorage.getItem = (key) => {
    if (key === TOLD) reads++;
    return read(key);
  };
  for (let i = 0; i < 6; i++) assert.equal(betas.betaUntold('castle'), false);
  assert.equal(reads, 1);
  storage.delete(TOLD);
  betas.readBetasAgain();
  assert.equal(betas.betaUntold('castle'), true);
  assert.equal(betas.betaUntold('castle'), true);
  assert.equal(reads, 2);
  storage.set(TOLD, '1');
  betas.readBetasAgain();
  assert.equal(betas.betaUntold('castle'), false);
  assert.equal(reads, 3);
});
