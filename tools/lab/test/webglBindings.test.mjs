// The engine owns one context. State kept on a texture must follow it between units,
// and a VAO's attributes must never be assumed on the next VAO.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { webglBindings } from '../../../src/engine/pkg/runtime/webglBindings.ts';

/** A driver recording every operation it actually receives. */
function driver() {
  const gl = {
    canvas: new EventTarget(),
    TEXTURE0: 100, TEXTURE_2D: 200, TEXTURE_BASE_LEVEL: 10, TEXTURE_MAX_LEVEL: 11, ARRAY_BUFFER: 300,
  };
  const calls = [];
  for (const name of [
    'activeTexture', 'bindTexture', 'bindSampler', 'texParameteri', 'texParameterf', 'deleteTexture', 'deleteSampler',
    'bindBuffer', 'deleteBuffer', 'bindVertexArray', 'deleteVertexArray', 'enableVertexAttribArray',
    'disableVertexAttribArray', 'vertexAttribDivisor',
  ]) {
    gl[name] = (...args) => calls.push([name, ...args]);
  }
  webglBindings(gl, true);
  return { gl, sent: name => calls.filter(row => row[0] === name).map(row => row.slice(1)) };
}

test('two units share mip settings only for the same texture, and samplers stay on their units', () => {
  const { gl, sent } = driver();
  const a = {}, b = {}, sampler = {};
  function bind(slot, texture, base) {
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.bindSampler(slot, sampler);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, base);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 5);
  }
  bind(0, a, 0);
  bind(0, a, 0);
  bind(1, a, 1);
  bind(0, a, 0);
  bind(1, b, 0);
  assert.deepEqual(sent('bindTexture'), [[200, a], [200, a], [200, b]]);
  assert.deepEqual(sent('bindSampler'), [[0, sampler], [1, sampler]]);
  assert.deepEqual(sent('texParameteri'), [
    [200, 10, 0], [200, 11, 5], [200, 10, 1], [200, 10, 0], [200, 10, 0], [200, 11, 5],
  ]);
  gl.texParameterf(200, 10, 1);
  gl.texParameteri(200, 10, 0);
  assert.equal(sent('texParameteri').length, 7);
  gl.deleteTexture(a);
  gl.deleteSampler(sampler);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(200, null);
  gl.bindSampler(0, null);
  assert.deepEqual(sent('bindTexture').at(-1), [200, null]);
  assert.deepEqual(sent('bindSampler').at(-1), [0, null]);
});

test('attribute state belongs to the VAO but the array buffer does not', () => {
  const { gl, sent } = driver();
  const buffer = {};
  for (const vao of [{}, null]) {
    gl.bindVertexArray(vao);
    for (let i = 0; i < 2; i++) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribDivisor(2, 0);
    }
  }
  gl.disableVertexAttribArray(2);
  gl.disableVertexAttribArray(2);
  gl.deleteVertexArray({});
  gl.disableVertexAttribArray(2);
  gl.vertexAttribDivisor(2, 1);
  gl.deleteBuffer(buffer);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  assert.deepEqual(sent('bindBuffer'), [[300, buffer], [300, null]]);
  assert.deepEqual(sent('enableVertexAttribArray'), [[2], [2]]);
  assert.deepEqual(sent('disableVertexAttribArray'), [[2], [2]]);
  assert.deepEqual(sent('vertexAttribDivisor'), [[2, 0], [2, 0], [2, 1]]);
});

test('restoration starts with unknown state and the lab can recover the unwrapped driver', () => {
  const { gl, sent } = driver();
  const sampler = {};
  webglBindings(gl, true);
  gl.bindSampler(1, sampler);
  gl.bindSampler(1, sampler);
  gl.canvas.dispatchEvent(new Event('webglcontextrestored'));
  gl.bindSampler(1, sampler);
  assert.equal(sent('bindSampler').length, 2);
  webglBindings(gl, false);
  gl.bindSampler(1, sampler);
  gl.bindSampler(1, sampler);
  assert.equal(sent('bindSampler').length, 4);
});
