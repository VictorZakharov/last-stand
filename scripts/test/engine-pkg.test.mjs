// Dual-package Bulwark build stamp checks (scripts/engine-pkg.mjs): both WebGPU (`pkg/`) and WebGL2 (`pkg-webgl/`)
// must carry a full 40-char Bulwark commit id and update their stamp whenever their generated files change.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  changeProblems, contentsProblems, GROWTH_ALLOWED, PACKAGES, packageFiles, PKG, PKG_WEBGL, sizeOf, sizeProblems, STAMP,
  STAMP_WEBGL, stampProblems, wasmOf, WEBGL_GLUE, webglPackageProblems,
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
