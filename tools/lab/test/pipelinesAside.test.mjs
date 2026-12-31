// Exercise the shipped Wasm on Dawn's null device. A synchronous pipeline blocks Chrome's
// compositor even when the game keeps producing animation frames (the map in #1904).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createServer } from 'vite';
import { nullGpu } from '../headless/engine.mjs';
import { paintingCanvas, standInPage } from '../headless/page.mjs';

test('WebGPU startup, temporal resolve and map preparation compile render pipelines asynchronously',
  { timeout: 10000 }, async (t) => {
    const vite = await createServer({
      configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
      optimizeDeps: { noDiscovery: true }, appType: 'custom',
    });
    t.after(() => vite.close());
    standInPage();
    nullGpu();
    const { initSync, Engine, shapes_ready } = await vite.ssrLoadModule('/src/engine/pkg/bulwark.js');
    const { pipelinesAside } = await vite.ssrLoadModule('/src/engine/pipelinesAside.ts');
    initSync({ module: readFileSync(new URL('../../../src/engine/pkg/bulwark_bg.wasm', import.meta.url)) });

    const sync = t.mock.method(GPUDevice.prototype, 'createRenderPipeline');
    const asyncRender = t.mock.method(GPUDevice.prototype, 'createRenderPipelineAsync');
    const engine = await pipelinesAside(() => Engine.create(paintingCanvas(64, 64), true));
    t.after(() => engine.free());
    engine.prepare_temporal_aa();
    engine.prepare_wind();
    shapes_ready(engine);
    const labels = (method) => method.mock.calls.map(({ arguments: [descriptor] }) => descriptor.label);
    assert.deepEqual(labels(sync), [], 'Synchronous render pipelines at boot');
    const compiled = labels(asyncRender);
    for (const [label, count] of [['temporal resolve', 2], ['shapes painted', 2], ['shapes', 1]]) {
      assert.equal(compiled.filter((name) => name === label).length, count, label);
    }
    await Promise.all(asyncRender.mock.calls.map((call) => call.result));
  });
