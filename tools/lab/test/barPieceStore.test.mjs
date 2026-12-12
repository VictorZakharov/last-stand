// The bottom bar's sculpted pieces as the page keeps them (src/ui/barPieceStore.ts): what's wanted is always asked for
// in the end, so whoever waits for every piece (the lab's `picturesLoaded`) goes on (VictorZakharov/last-stand#1268).
// Its page's modules are stood in for: the kit's wait, the size's moving and the maker (no worker in Node: the pieces
// are made on the page, one a task).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const state = { moving: false, waits: [] };
globalThis.barStoreTest = state;
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => null }) };

/** each module the store imports, by its specifier, as a module of its own here */
const STAND_INS = {
  './kit/svgArt': 'export function waitsFor(made, what) { globalThis.barStoreTest.waits.push({ made, what }); }',
  './scale': 'export const sizeMoving = () => globalThis.barStoreTest.moving;',
  './barPieces.ts': 'export function sculptPiece() { return { w: 2, h: 2, pixels: new Uint8ClampedArray(16) }; }',
};
registerHooks({
  resolve(specifier, context, next) {
    const standIn = context.parentURL?.endsWith('/src/ui/barPieceStore.ts') ? STAND_INS[specifier] : undefined;
    if (standIn === undefined) return next(specifier, context);
    return { url: `data:text/javascript,${encodeURIComponent(standIn)}`, shortCircuit: true };
  },
});
const store = await import('../../../src/ui/barPieceStore.ts');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('a piece held back while the size moves is asked for once the scale has stood, and the wait ends', async () => {
  store.drawnAt(2, 0);
  // (none of any scale yet: asked for at once; another scale's, painted, after the scale drawn's, one at a time)
  store.want('metalL', 2);
  store.wantPainted('metalR', 3);
  assert.equal(state.waits.length, 1, 'one wait for every piece');
  const { made, what } = state.waits[0];
  let ended = false;
  void made.then(() => (ended = true));
  // the scale drawn's piece comes while the size moves: the next is held back
  state.moving = true;
  await sleep(50);
  assert.equal(ended, false);
  assert.match(what(), /wanted metalR@3\.0000; being made none; a wait to ask set; the size moving/);
  // once the scale has stood its moment (`SETTLE_MS`), the size still moving, it's asked for and comes
  await sleep(400);
  assert.equal(ended, true, `the wait still waits: ${what()}`);
  assert.equal(store.SCULPTED_MOVING.count, 0, 'none handed to the maker before its scale stood');
  state.moving = false;
});
