import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPlanted } from '../page/perfTask.ts';

test('the long-frame check times the planted task independently of the enclosing frame', () => {
  const busy = '  158 ms at -0.0s: before its render 152 | scripts 148, the longest 124: '
    + 'MessagePort.onmessage perfReport.ts';
  assert.ok(isPlanted(busy, 120));
  assert.ok(!isPlanted(busy, 30));
  assert.ok(!isPlanted(busy.replace('MessagePort.onmessage', 'requestAnimationFrame'), 120));
  assert.ok(!isPlanted(busy.replace('158', '120').replace('124', '32'), 120));
  assert.ok(!isPlanted('120 ms MessagePort.onmessage', 120));
});
