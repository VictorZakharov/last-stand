// Which way the engine's joined shaders pick a look (src/engine/looksPicked.ts): Apple's GPUs by ifs, others by a
// switch, a GPU the browser names no maker of by the device it runs on, and the address's own ask over both.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isApples, looksBySwitch } from '../../../src/engine/looksPicked.ts';

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const PHONE = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile';
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0';

test('an Apple GPU is told by its maker, and picks looks by ifs', () => {
  assert.equal(isApples({ vendor: 'apple', architecture: 'metal-3' }, MAC), true);
  assert.equal(looksBySwitch({ vendor: 'apple' }, MAC, ''), false);
});

test('every other maker\'s picks them by a switch, in a Mac too', () => {
  assert.equal(looksBySwitch({ vendor: 'qualcomm', architecture: 'adreno-8xx' }, PHONE, ''), true);
  assert.equal(looksBySwitch({ vendor: 'nvidia' }, PC, ''), true);
  assert.equal(looksBySwitch({ vendor: 'amd' }, MAC, ''), true);
});

test('where the browser names no maker, the device says', () => {
  for (const said of [undefined, {}, { vendor: '' }]) {
    assert.equal(looksBySwitch(said, MAC, ''), false);
    assert.equal(looksBySwitch(said, IPHONE, ''), false);
    assert.equal(looksBySwitch(said, PHONE, ''), true);
    assert.equal(looksBySwitch(said, PC, ''), true);
  }
});

test('the address asks for either, and anything else is not an ask', () => {
  assert.equal(looksBySwitch({ vendor: 'qualcomm' }, PHONE, '?looks=ifs'), false);
  assert.equal(looksBySwitch({ vendor: 'apple' }, MAC, '?renderer=webgpu&looks=switch'), true);
  assert.equal(looksBySwitch({ vendor: 'qualcomm' }, PHONE, '?looks=fast'), true);
});
