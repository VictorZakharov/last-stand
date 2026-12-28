// Dual-package Bulwark build stamp checks (scripts/engine-pkg.mjs): both WebGPU (`pkg/`) and WebGL2 (`pkg-webgl/`)
// must carry a full 40-char Bulwark commit id and update their stamp whenever their generated files change, and the
// WebGL2 one must have every call the WebGPU one has.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  callsOf, callsProblems, changeProblems, contentsProblems, GROWTH_ALLOWED, PACKAGES, packageFiles, PKG, PKG_WEBGL,
  rendererStampProblems, sizeOf, sizeProblems, STAMP, STAMP_RUNTIME, STAMP_WEBGL, stampProblems, typesOf, wasmOf,
  WEBGL_GLUE, webglPackageProblems,
} from '../engine-pkg.mjs';

const VALID_ID = '0123456789abcdef0123456789abcdef01234567';

test('valid 40-hex commit ids pass for both pkg and pkg-webgl stamps', () => {
  assert.deepEqual(stampProblems(`${VALID_ID}\n`, STAMP), []);
  assert.deepEqual(stampProblems(`${VALID_ID}\n`, STAMP_WEBGL), []);
  assert.equal(stampProblems('short', STAMP_WEBGL).length, 1);
});

test('changing pkg-webgl artifacts without updating pkg-webgl/BUILT_FROM fails', () => {
  const problems = changeProblems([`${PKG_WEBGL}bulwark-webgl_bg.wasm`]);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /src\/engine\/pkg-webgl\/BUILT_FROM/);
});

test('changing both pkg and pkg-webgl with both stamps updated passes', () => {
  const problems = changeProblems([
    `${PKG}bulwark_bg.wasm`,
    STAMP,
    `${PKG_WEBGL}bulwark-webgl_bg.wasm`,
    STAMP_WEBGL,
  ]);
  assert.deepEqual(problems, []);
});

test('webgl glue containing WebGPU requestAdapter fails', () => {
  assert.deepEqual(webglPackageProblems('export function init() { return gl.createBuffer(); }'), []);
  const problems = webglPackageProblems('navigator.gpu.requestAdapter()');
  assert.equal(problems.length, 1);
  assert.match(problems[0], new RegExp(WEBGL_GLUE.replaceAll('/', '\\/')));
});

/** a build's types in wasm-bindgen's form, its Engine with `methods` */
const typesWith = (methods) => `/* tslint:disable */

export class Engine {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Asks for nothing (see \`Gpu::set_lit_mode\`).
     */
    static create(canvas: HTMLCanvasElement, clock: boolean): Promise<Engine>;
${methods.map((method) => `    ${method}(samples: number): void;\n`).join('')}    readonly rows: number;
}

export function legs_ground(levels: Float64Array): void;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
}
`;

test('a build\'s calls are its functions and its classes\' members, not its wasm\'s own', () => {
  assert.deepEqual([...callsOf(typesWith(['set_quality']))], [
    'Engine', 'Engine.free', 'Engine.create', 'Engine.set_quality', 'Engine.rows', 'legs_ground',
  ]);
});

test('a WebGL2 build without a call the WebGPU build has fails, naming it', () => {
  const webgpu = typesWith(['set_quality', 'warm_quality_pipelines']);
  assert.deepEqual(callsProblems(webgpu, webgpu), []);
  const problems = callsProblems(webgpu, typesWith(['set_quality']));
  assert.equal(problems.length, 1);
  assert.match(problems[0], /pkg-webgl\/bulwark-webgl\.d\.ts lacks 1 of .*: Engine\.warm_quality_pipelines\./);
  // (the game is typed against the WebGPU build, so it can't call what the WebGL2 one alone has)
  assert.deepEqual(callsProblems(typesWith(['set_quality']), webgpu), []);
  assert.match(callsProblems('', webgpu)[0], /exports no Engine/);
});

test('the builds as the repository holds them have the same calls, each class read', () => {
  const [webgpu, webgl] = PACKAGES.map((pkg) => readFileSync(typesOf(pkg), 'utf8'));
  assert.deepEqual(callsProblems(webgpu, webgl), []);
  for (const call of ['Engine.set_quality', 'Legs.feet', 'legs_ground']) assert.ok(callsOf(webgpu).has(call), call);
});

test('the builds as wasm-bindgen names them pass', () => {
  assert.deepEqual(contentsProblems(PACKAGES.flatMap(packageFiles)), []);
});

test('a build copied into the WebGL2 folder under the WebGPU build name fails', () => {
  const listed = [...PACKAGES.flatMap(packageFiles), `${PKG_WEBGL}bulwark_bg.wasm`];
  const problems = contentsProblems(listed);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /bulwark_bg\.wasm isn't one of/);
});

test('a build missing one of its files fails', () => {
  const listed = PACKAGES.flatMap(packageFiles).filter((file) => file !== `${PKG}bulwark_bg.wasm`);
  assert.match(contentsProblems(listed).join('\n'), /bulwark_bg\.wasm is missing/);
});

test('each build as the repository holds it is within its size', () => {
  for (const pkg of PACKAGES) assert.deepEqual(sizeProblems(pkg, sizeOf(readFileSync(wasmOf(pkg)))), []);
});

test('a wasm grown past what is allowed fails, raw or gzipped, saying the size to write', () => {
  const pkg = { dir: PKG, name: 'bulwark', size: { raw: 1_000_000, gzip: 400_000 } };
  const most = { raw: 1_000_000 * (1 + GROWTH_ALLOWED), gzip: 400_000 * (1 + GROWTH_ALLOWED) };
  assert.deepEqual(sizeProblems(pkg, most), []);
  assert.deepEqual(sizeProblems(pkg, { raw: 900_000, gzip: 300_000 }), []);
  for (const kind of ['raw', 'gzip']) {
    const problems = sizeProblems(pkg, { ...most, [kind]: most[kind] + 1 });
    assert.equal(problems.length, 1);
    assert.match(problems[0], /src\/engine\/pkg\/bulwark_bg\.wasm grew more than 5%/);
  }
  assert.match(sizeProblems(pkg, { raw: 1_234_567, gzip: 456_789 })[0], /raw: 1_234_567, gzip: 456_789/);
});

test('the runtime can first ship alongside existing binaries but must carry its own stamp', () => {
  const files = PACKAGES.flatMap(packageFiles);
  const worker = PKG + 'runtime/render.worker.ts';
  assert.equal(files.filter(file => file === worker).length, 1);
  assert.equal(contentsProblems(files.filter(file => file !== worker)).length, 1);
  assert.equal(contentsProblems([...files, PKG + 'runtime/old.worker.ts']).length, 1);
  assert.equal(changeProblems([worker]).length, 1);
  assert.equal(changeProblems([worker, STAMP]).length, 1);
  assert.deepEqual(changeProblems([worker, STAMP_RUNTIME]), []);
  assert.equal(changeProblems([`${PKG}bulwark.js`, STAMP_RUNTIME]).length, 1);
  assert.equal(contentsProblems(files.filter(file => file !== STAMP_RUNTIME)).length, 1);
});

test('the browser host and both renderers must agree on their Bulwark revision', () => {
  const other = 'f'.repeat(40);
  assert.deepEqual(rendererStampProblems(VALID_ID, VALID_ID, VALID_ID + '\n'), []);
  assert.equal(rendererStampProblems(VALID_ID, VALID_ID, other).length, 1);
  assert.equal(rendererStampProblems(VALID_ID, other, VALID_ID).length, 1);
  assert.equal(rendererStampProblems(other, VALID_ID, VALID_ID).length, 1);
});
