// What's built in a room is no rim to whoever walks short of it. Read out from the room's middle as an arena's wall is,
// the foot of the tavern's stair turned the hero left and right a hand short of the long bench before it, until he gave
// the bench up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gameHost } from '../headless/host.mjs';

/** where the hero stood short of the bench, and the spot he was sent to (m, the room's frame) */
const STOOD = { x: -1.21, z: 1.33 };
const SPOT = { x: -1.36, z: 1.5 };
const HERO_RADIUS = 0.45;

/** A channel that carries nothing: `core/frameLoop.ts` opens one as it loads, and a real port left open would keep the
 *  test's process from ending. */
class QuietChannel {
  port1 = { onmessage: null, postMessage() {} };
  port2 = { onmessage: null, postMessage() {} };
}

/** A wall of `place` with one thing standing in it, across the way out to the spot, that a body alone is kept off. */
async function wallWithKeepOff(load, place) {
  const { Wall } = await load('/src/world/wall.ts');
  const { LitMaterial, Mesh } = await load('/src/engine/api/index.ts');
  const { box } = await load('/src/engine/api/shapes/index.ts');
  const keepOff = new Mesh(box(2, 2, 0.08), new LitMaterial());
  keepOff.position.set(SPOT.x, 1, SPOT.z);
  keepOff.rotation.y = -Math.PI / 4;
  keepOff.updateMatrixWorld(true);
  const wall = new Wall(place);
  wall.add(keepOff, false, 'keep', true);
  wall.seal();
  return wall;
}

/** The way a walk from `STOOD` to `SPOT` is steered with `wall` round it: how much of it still goes to the spot. */
async function shareTowardsSpot(load, wall) {
  const { G } = await load('/src/state.ts');
  const { steerClear } = await load('/src/world/navigation.ts');
  G.arena = { wall, obstacles: [] };
  const dx = SPOT.x - STOOD.x, dz = SPOT.z - STOOD.z;
  const far = Math.hypot(dx, dz);
  const way = { x: 0, z: 0 };
  steerClear(STOOD.x, STOOD.z, HERO_RADIUS, dx / far, dz / far, far, way);
  return (way.x * dx + way.z * dz) / far;
}

test('a walk in a room goes straight on short of what stands in it, and an arena\'s rim still turns one', async () => {
  const host = await gameHost({ width: 640, height: 360 });
  globalThis.MessageChannel = QuietChannel;
  try {
    const room = await wallWithKeepOff(host.load, 'village');
    const reach = room.reachAt(STOOD.x, STOOD.z), out = Math.hypot(STOOD.x, STOOD.z);
    assert.ok(reach > out && reach < out + HERO_RADIUS, `the keep-off stands ${(reach - out).toFixed(2)} m past him`);
    assert.ok(room.rimAt(STOOD.x, STOOD.z) > reach + 1, 'the keep-off is read as the room\'s rim');
    assert.ok(await shareTowardsSpot(host.load, room) > 0.999, 'the walk was turned aside');

    // At the same distance on the opposite side the wall still needs testing, but one pass settles it.
    const clear = { x: -STOOD.x, z: -STOOD.z };
    const past = room.past.bind(room);
    let passes = 0;
    room.past = p => {
      passes++;
      return past(p);
    };
    room.keepIn(clear, HERO_RADIUS);
    assert.deepEqual(clear, { x: -STOOD.x, z: -STOOD.z });
    assert.equal(passes, 1);
    // Even a subpixel correction must prompt another pass. A moving body keeps the four-pass bound.
    passes = 0;
    room.past = p => {
      passes++;
      p.x += 1e-10;
      return past(p);
    };
    room.keepIn(clear, HERO_RADIUS);
    assert.equal(passes, 4);

    const arena = await wallWithKeepOff(host.load, 'crypt');
    assert.equal(arena.rimAt(STOOD.x, STOOD.z), arena.reachAt(STOOD.x, STOOD.z));
    assert.ok(await shareTowardsSpot(host.load, arena) < 0.5, 'an arena\'s rim no longer turns a walk');
  } finally {
    await host.close();
  }
});
