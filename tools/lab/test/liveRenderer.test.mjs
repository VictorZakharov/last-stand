// Protocol regression tests. Deliberately hold the first bitmap while the page replaces a frame
// and recycles one mesh id. Its old draw must never see the new mesh, even with an upload barrier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resources } from '../../../src/engine/pkg/runtime/resources.ts';
import { threaded } from '../../../src/engine/pkg/runtime/client.ts';
import { delivery } from '../../../src/engine/pkg/runtime/delivery.ts';

test('persistent uploads assign reusable ids before the device receives uploads', () => {
  const messages = [];
  const ids = resources((op, args, expected) => messages.push({ op, args, expected }));
  const make = () => ids.add_mesh(new Float32Array(9));
  assert.equal(make(), 1);
  assert.equal(make(), 2);
  ids.drop_mesh(1);
  assert.equal(ids.add_mesh_sharing(1, [0]), 0);
  assert.equal(ids.add_mesh_sharing(2, [0]), 1);
  assert.equal(ids.set_mesh_vertices(1, new Float32Array(12)), false);
  assert.equal(make(), 3);
  assert.deepEqual(messages.map(m => m.expected), [1, 2, undefined, 1, 3]);
  assert.equal(ids.add_shader('fn place_hook() {}'), 1);
  assert.equal(ids.add_shader('first'), 2);
  assert.equal(ids.join_shaders([1, 2]), 0);
  assert.equal(ids.add_shader('second'), 3);
  assert.equal(ids.join_shaders([2, 3]), 4);
  assert.equal(ids.join_shaders([2, 3]), 0);
});

test('latest waiting image wins, uploads and the last barrier stay ordered', async t => {
  const work = [], shown = [];
  let worker;
  class Renderer {
    constructor() { worker = this; }
    postMessage(job) {
      if (job.init) this.onmessage({ data: { ready: true } });
      else work.push(job);
    }
    terminate() {}
    finish(serial) {
      this.onmessage({ data: { serial, picture: serial, clock: [] } });
    }
  }
  const page = globalThis.window, thread = globalThis.Worker;
  globalThis.window = { setTimeout, addEventListener() {} };
  globalThis.Worker = Renderer;
  t.after(() => {
    if (page) globalThis.window = page;
    else delete globalThis.window;
    if (thread) globalThis.Worker = thread;
    else delete globalThis.Worker;
  });
  const viewer = { transferFromImageBitmap: image => shown.push(image) };
  const canvas = { width: 64, height: 64, getContext: () => viewer };
  const front = { prepare: () => 0, prepared_len: () => 4, take_panels() {}, free() {} };
  const device = await threaded(canvas, front, new WebAssembly.Memory({ initial: 1 }));
  t.after(() => device.free());
  const render = () => device.render(0, 0, 0, 0, 0);
  const positions = new Float32Array([1, 2, 3]);
  render();
  device.add_mesh(positions);
  positions.fill(0);
  render();
  render();
  device.drop_mesh(1);
  const ready = delivery.drain();
  assert.equal(work.length, 1);
  worker.finish(1);
  assert.equal(work[1].frame.serial, 3);
  assert.deepEqual(work[1].changes.map(c => c.op), ['add_mesh']);
  assert.deepEqual([...work[1].changes[0].args[0]], [1, 2, 3]);
  assert.equal(work[2].changes[0].op, 'drop_mesh');
  worker.finish(3);
  worker.onmessage({ data: { barrier: work.at(-1).barrier } });
  await ready;
  assert.deepEqual(shown, [1, 3]);
  assert.equal(delivery.replaced, 1);
});
