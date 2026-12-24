// WebGL2's programs linked aside (src/engine/webglAside.ts), on a made-up driver whose links finish when told to: the
// engine is answered at once and never waits, what it set meanwhile is on the program once it has linked, a draw with
// one still linking is left out, and one refused is said with the driver's own words.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { WebglAside, linksAsideOn } from '../../../src/engine/webglAside.ts';

const COMPILE_STATUS = 1;
const LINK_STATUS = 2;
const COMPLETION_STATUS = 3;
const INVALID_INDEX = 0xffffffff;
/** longer than the turn the links are looked at on */
const TURN = 40;
/** the most a link is waited for: a busy PC takes the turns late, and two programs may take a turn each */
const SETTLE_MOST = 5000;

/** Waits till `aside` has only `left` programs linking, for as long as a busy PC may take. */
async function linkedDownTo(aside, left) {
  const until = performance.now() + SETTLE_MOST;
  while (aside.left > left && performance.now() < until) await wait(TURN / 4);
  assert.equal(aside.left, left);
}

/** A driver with parallel links: a program is linked once `finish` is called on it, or as its status is asked. */
class Driver {
  COMPILE_STATUS = COMPILE_STATUS;
  LINK_STATUS = LINK_STATUS;
  INVALID_INDEX = INVALID_INDEX;
  said = [];
  waits = 0;
  current = null;
  parallel = true;

  getExtension(name) {
    return this.parallel && name === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR: COMPLETION_STATUS } : null;
  }

  isContextLost() { return false; }
  getShaderParameter() { throw new Error('a shader asked for its status waits for its compile'); }
  getShaderInfoLog(shader) { return shader.log ?? ''; }
  attachShader(program, shader) { program.shaders.push(shader); }
  deleteShader(shader) { shader.deleted = true; }
  linkProgram(program) { program.asked = true; }
  getProgramInfoLog(program) { return program.log ?? ''; }
  deleteProgram(program) { program.deleted = true; }

  getProgramParameter(program, name) {
    if (name === COMPLETION_STATUS) return program.finished;
    if (!program.finished) this.waits++;
    program.finished = true;
    return !program.log;
  }

  needsLinked(program, call) {
    if (!program.finished) throw new Error(`${call} of a program still linking`);
  }

  getUniformBlockIndex(program, name) {
    this.needsLinked(program, 'getUniformBlockIndex');
    return program.blocks.includes(name) ? program.blocks.indexOf(name) : INVALID_INDEX;
  }

  uniformBlockBinding(program, index, slot) {
    this.needsLinked(program, 'uniformBlockBinding');
    program.slots[program.blocks[index]] = slot;
  }

  getUniformLocation(program, name) {
    this.needsLinked(program, 'getUniformLocation');
    return program.uniforms.includes(name) ? { program, name } : null;
  }

  useProgram(program) {
    if (program) this.needsLinked(program, 'useProgram');
    this.current = program;
  }

  setUniform(place, value) {
    if (!place) return;
    assert.equal(place.program, this.current, 'a uniform set with another program in use');
    place.program.values[place.name] = value;
  }

  uniform1i(place, value) { this.setUniform(place, value); }
  uniform4fv(place, value) { this.setUniform(place, [...value]); }
  uniformMatrix4fv(place, _transpose, value) { this.setUniform(place, [...value]); }

  drawn(call) { this.said.push(`${call} ${this.current?.name}`); }
  drawArrays() { this.drawn('drawArrays'); }
  drawElements() { this.drawn('drawElements'); }
  drawArraysInstanced() { this.drawn('drawArraysInstanced'); }
  drawElementsInstanced() { this.drawn('drawElementsInstanced'); }
}

/** (a class's methods aren't listed by `for in`, as a context's are) */
for (const name of Object.getOwnPropertyNames(Driver.prototype)) {
  if (name !== 'constructor') Object.defineProperty(Driver.prototype, name, { enumerable: true });
}

const programOf = (name, more = {}) => ({
  name, shaders: [], finished: false, blocks: ['Unused', 'Globals', 'Lamps'], slots: {}, uniforms: ['map', 'tint'],
  values: {}, ...more,
});

/** A driver with its programs linked aside, and what was counted of each. */
function setUp(keeps = false, driver = new Driver()) {
  const counts = [];
  const aside = new WebglAside(driver, (kept) => {
    const count = { kept, left: 0, done: false, why: undefined };
    counts.push(count);
    return {
      leftOut: () => { count.left++; },
      done: (why) => {
        count.done = true;
        count.why = why;
      },
    };
  });
  aside.keeps = keeps;
  return { gl: driver, aside, counts };
}

/** A program made as the engine makes one: compiled, linked, asked whether it did, its slots and maps set. */
function makeAsTheEngine(gl, program) {
  const shader = { log: program.shaderLog };
  assert.equal(gl.getShaderParameter(shader, COMPILE_STATUS), true);
  gl.attachShader(program, shader);
  gl.linkProgram(program);
  gl.deleteShader(shader);
  assert.equal(gl.getProgramParameter(program, LINK_STATUS), true);
  assert.equal(gl.getProgramInfoLog(program), '');
  gl.uniformBlockBinding(program, gl.getUniformBlockIndex(program, 'Lamps'), 4);
  gl.uniformBlockBinding(program, gl.getUniformBlockIndex(program, 'Globals'), 2);
  gl.uniformBlockBinding(program, gl.getUniformBlockIndex(program, 'Gone'), 7);
  gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program, 'map'), 5);
  gl.useProgram(null);
  return shader;
}

test('the engine is answered at once and what it set is on the program once it has linked', async () => {
  const { gl, aside, counts } = setUp();
  const program = programOf('lit');
  const shader = makeAsTheEngine(gl, program);
  assert.equal(gl.waits, 0, 'nothing waited for the link');
  await wait(TURN);
  assert.equal(aside.left, 1, 'still linking: nothing settled');
  assert.equal(shader.deleted, undefined, 'its shader is kept, for what a failure would say');
  program.finished = true;
  await linkedDownTo(aside, 0);
  assert.equal(gl.waits, 0);
  assert.deepEqual(program.slots, { Lamps: 4, Globals: 2 });
  assert.deepEqual(program.values, { map: 5 });
  assert.equal(shader.deleted, true);
  assert.deepEqual(counts, [{ kept: false, left: 0, done: true, why: undefined }]);
});

test('a draw with a program still linking is left out, the others drawn', async () => {
  const { gl, aside, counts } = setUp();
  const [slow, ready] = [programOf('slow'), programOf('ready')];
  makeAsTheEngine(gl, slow);
  makeAsTheEngine(gl, ready);
  ready.finished = true;
  await linkedDownTo(aside, 1);
  gl.useProgram(ready);
  gl.drawElementsInstanced();
  gl.useProgram(slow);
  gl.drawElementsInstanced();
  gl.drawArrays();
  gl.useProgram(ready);
  gl.drawArrays();
  assert.deepEqual(gl.said, ['drawElementsInstanced ready', 'drawArrays ready']);
  assert.equal(counts[0].left, 2);
  gl.useProgram(slow);
  slow.finished = true;
  await linkedDownTo(aside, 0);
  // (the engine set it before it linked and sets it no more: it's the one in use now)
  gl.drawArrays();
  assert.equal(gl.said.at(-1), 'drawArrays slow');
});

test('a place handed out before the link sets the uniform after it, and the last value set before it is kept', async () => {
  const { gl, aside } = setUp();
  const program = programOf('lit');
  gl.linkProgram(program);
  const tint = gl.getUniformLocation(program, 'tint');
  const none = gl.getUniformLocation(program, 'gone');
  gl.useProgram(program);
  const memory = new Float32Array([1, 2, 3, 4]);
  gl.uniform4fv(tint, new Float32Array(4));
  gl.uniform4fv(tint, memory);
  gl.uniform4fv(none, memory);
  // (the engine's memory is written again before the program links)
  memory.fill(9);
  program.finished = true;
  await linkedDownTo(aside, 0);
  assert.deepEqual(program.values, { tint: [1, 2, 3, 4] });
  gl.uniform4fv(tint, memory);
  assert.deepEqual(program.values, { tint: [9, 9, 9, 9] });
});

test('a program whose result is kept is waited for as it is drawn with', () => {
  const { gl, aside, counts } = setUp(true);
  const mips = programOf('mips');
  makeAsTheEngine(gl, mips);
  assert.equal(gl.waits, 0);
  gl.useProgram(mips);
  gl.drawArrays();
  assert.equal(gl.waits, 1);
  assert.deepEqual(gl.said, ['drawArrays mips']);
  assert.deepEqual(mips.slots, { Lamps: 4, Globals: 2 });
  assert.equal(aside.left, 0);
  assert.deepEqual(counts, [{ kept: true, left: 0, done: true, why: undefined }]);
});

test('a program the driver refuses is said with its words and never drawn with', async () => {
  const { gl, aside, counts } = setUp();
  const broken = programOf('broken', { log: 'Fragment shader is not compiled.', shaderLog: "ERROR: 0:3: 'x' : syntax" });
  const shader = makeAsTheEngine(gl, broken);
  broken.finished = true;
  await linkedDownTo(aside, 0);
  assert.equal(counts[0].why, "Fragment shader is not compiled. | ERROR: 0:3: 'x' : syntax");
  assert.equal(shader.deleted, true);
  gl.useProgram(broken);
  gl.drawArrays();
  assert.deepEqual(gl.said, []);
});

test('a program deleted while it links is let go', async () => {
  const { gl, aside, counts } = setUp();
  const program = programOf('gone');
  const shader = makeAsTheEngine(gl, program);
  gl.deleteProgram(program);
  assert.equal(aside.left, 0);
  assert.equal(program.deleted, true);
  assert.equal(shader.deleted, true);
  assert.equal(counts[0].done, true);
});

test('a driver with no parallel links is waited for on a turn of its own, a few milliseconds at a time', async () => {
  const driver = new Driver();
  driver.parallel = false;
  const { gl, aside } = setUp(false, driver);
  makeAsTheEngine(gl, programOf('one'));
  makeAsTheEngine(gl, programOf('two'));
  assert.equal(gl.waits, 0);
  await linkedDownTo(aside, 0);
  assert.equal(gl.waits, 2);
});

test("only a canvas's WebGL2 context is taken, and once", () => {
  const driver = new Driver();
  const canvas = { getContext: (kind) => (kind === 'webgl2' ? driver : null) };
  const taken = linksAsideOn(canvas, () => ({ leftOut() {}, done() {} }));
  assert.equal(canvas.getContext('2d'), null);
  assert.equal(taken(), null);
  assert.equal(canvas.getContext('webgl2'), driver);
  const aside = taken();
  assert.ok(aside instanceof WebglAside);
  canvas.getContext('webgl2');
  assert.equal(taken(), aside);
});
