// The boot ledger as injected into the page, tested with stand-ins for the WebGPU objects.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { gpuHeld } from '../node/gpuScripts.mjs';
import boot from '../node/commands/bootgpu.mjs';
import { parseCommandLine } from '../node/options.mjs';
import { classify } from '../page/mapPixels.ts';
import { sumOf } from '../page/gpuHeld.ts';
import { BOOT_LIMIT, bootProblem } from '../page/bootBudget.ts';

test('the whole ledger passes at its ceiling and fails on the next byte of either kind', () => {
  const exact = { textures: BOOT_LIMIT - 4, buffers: 4, count: 2 };
  assert.equal(bootProblem(exact), null);
  assert.match(bootProblem({ ...exact, buffers: 5 }), /over/);
  assert.match(bootProblem({ ...exact, textures: exact.textures + 1 }), /over/);
  assert.match(bootProblem({ ...exact, buffers: 0 }), /needs/);
  assert.match(bootProblem({ ...exact, textures: 0 }), /needs/);
});

function ledger() {
  class GPUTexture {
    destroy() {}
  }
  class GPUBuffer {
    destroy() {}
  }
  class GPUDevice {
    createTexture() { return new GPUTexture(); }
    createBuffer() { return new GPUBuffer(); }
  }
  const window = {};
  runInNewContext(`(${gpuHeld.toString()})()`, { window, GPUDevice, GPUTexture, GPUBuffer, performance });
  const read = () => sumOf([...window.__labGpuHeld.values()]);
  return { device: new GPUDevice(), read };
}

test('180 lamp faces in 16-bit depth use 22.5 MiB, and destruction removes them from the ledger', () => {
  const { device, read } = ledger();
  const lamps = device.createTexture({ size: [256, 256, 180], format: 'depth16unorm' });
  const mesh = device.createBuffer({ size: 1234 });
  assert.deepEqual(read(), { count: 2, textures: 23592960, buffers: 1234 });
  lamps.destroy();
  assert.deepEqual(read(), { count: 1, textures: 0, buffers: 1234 });
  mesh.destroy();
  assert.deepEqual(read(), { count: 0, textures: 0, buffers: 0 });
});

test('the ledger counts every sample, array layer and mip at the format of its own allocation', () => {
  const { device, read } = ledger();
  device.createTexture({ size: { width: 40, height: 20 }, format: 'depth32float', sampleCount: 4 });
  device.createTexture({ size: [4, 4, 2], format: 'rgba8unorm-srgb', mipLevelCount: 3 });
  assert.equal(read().textures, 40 * 20 * 4 * 4 + (16 + 4 + 1) * 2 * 4);
});

test('bootgpu uses a saved cold warrior and refuses fixtures that would move the budget', () => {
  const { options } = parseCommandLine(['bootgpu']);
  boot.check(options);
  assert.equal(options.class, 'warrior');
  assert.equal(options.cold, true);
  for (const flag of ['--first', '--hdr', '--class=ranger', '--boot=low', '--screen=1280x720@1']) {
    const other = parseCommandLine(['bootgpu', flag]).options;
    assert.throws(() => boot.check(other), /bootgpu needs/);
  }
});

test('only an explicit content audit can use Low or the dense display', () => {
  for (const flag of ['--boot=low', '--screen=1920x1080@2']) {
    const { options } = parseCommandLine(['bootgpu', '--audit', flag]);
    boot.check(options);
    assert.equal(options.cold, true);
  }
  assert.throws(() => parseCommandLine(['bootgpu', '--audit', '--webgl2']), /takes no --webgl2/);
  for (const flag of ['--first', '--class=ranger', '--screen=1280x720@2', '--boot=auto']) {
    assert.throws(() => boot.check(parseCommandLine(['bootgpu', '--audit', flag]).options), /bootgpu needs/);
  }
});

test('map content checks all pixels, opacity and the upload interpretation', () => {
  const groups = new Map();
  const pixels = new Uint32Array([0xffababab, 0xffefefef, 0xff373737, 0xffababab]);
  assert.equal(classify(pixels, 'linear', groups), 'grayscale');
  assert.equal(classify(pixels.slice(), 'linear', groups), 'duplicate');
  assert.equal(classify(pixels.slice(), 'srgb', groups), 'grayscale');
  const diff = pixels.slice();
  diff[1]--;
  assert.equal(classify(diff, 'linear', groups), null);
  const alpha = pixels.slice();
  alpha[1] = 0x22efefef;
  assert.equal(classify(alpha, 'linear', groups), null);
  assert.equal(classify(pixels.slice().fill(0xff0000ff), 'linear', groups), 'constant');
});
