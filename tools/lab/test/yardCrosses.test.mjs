// What an arrow meets in the training yard (the sack, the posts, the barrels, the shields and poles by its fence)
// stands
// where it was built once it has crossed from the boot's worker to the page (world/yardCore.ts `standing`). Each
// was kept
// by the matrix it had in the world alone, which doesn't cross: on the page they all lay at the village's middle, and
// arrows flew through every one of them.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { gameHost } from '../headless/host.mjs';

/** how far a part may stand from where it was built (m) */
const OFF_MOST = 0.001;

let host;
let built;
let crossed;

/** The parts of `yard` kept for an arrow alone: its obstacles' and its fence's. */
const keptOf = (yard) => [...yard.obstacles.flatMap((obstacle) => obstacle.drawn ?? []), ...(yard.fence ?? [])];

/** `value` packed as the worker packs it, cloned as the browser carries it, and unpacked as the page does. */
async function carried(value) {
  const { pack } = await host.load('/src/world/roomPack/pack.ts');
  const { picturesOf, unpackSteps } = await host.load('/src/world/roomPack/unpack.ts');
  const crossing = structuredClone((await pack(value, () => null)).value);
  const steps = unpackSteps(crossing, await picturesOf(crossing), () => null);
  for (;;) {
    const { done, value: page } = steps.next();
    if (done) return page;
  }
}

before(async () => {
  host = await gameHost({ width: 640, height: 360 });
  const { LitMaterial } = await host.load('/src/engine/api/index.ts');
  const { buildYardCoreSteps } = await host.load('/src/world/yardCore.ts');
  const steps = buildYardCoreSteps({ wood: new LitMaterial(), painted: new LitMaterial(), flag: new LitMaterial() });
  for (let step = steps.next(); ; step = steps.next()) {
    if (!step.done) continue;
    built = step.value;
    break;
  }
  const { obstacles, fence } = built;
  crossed = await carried({ obstacles, fence });
});

after(() => host.close());

test('the yard has parts for an arrow to meet, none of them at the village\'s middle', () => {
  const parts = keptOf(built);
  assert.ok(parts.length > 20, `${parts.length} parts kept`);
  for (const part of parts) assert.ok(Math.hypot(part.matrixWorld.elements[12], part.matrixWorld.elements[14]) > 1);
});

test('every one stands on the page where it was built', () => {
  const page = keptOf(crossed);
  keptOf(built).forEach((part, k) => {
    const [is, was] = [page[k].matrixWorld.elements, part.matrixWorld.elements];
    const off = Math.hypot(is[12] - was[12], is[13] - was[13], is[14] - was[14]);
    assert.ok(off < OFF_MOST, `part ${k} of ${page.length} is ${off.toFixed(2)} m from where it was built`);
  });
});
