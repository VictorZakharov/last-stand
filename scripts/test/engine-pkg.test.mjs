// Dual-package Bulwark build stamp checks (scripts/engine-pkg.mjs): both WebGPU (`pkg/`) and WebGL2 (`pkg-webgl/`)
// must carry a full 40-char Bulwark commit id and update their stamp whenever their generated files change, and the
// WebGL2 one must have every call the WebGPU one has.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { browserModules, generated, sourceProblems, wholePose } from '../engine-source.mjs';
import {
  callsOf, callsProblems, changeProblems, contentsProblems, GROWTH_ALLOWED, PACKAGES, packageFiles, PKG, PKG_WEBGL,
  rendererStampProblems, sizeOf, sizeProblems, STAMP, STAMP_WEBGL, stampProblems, typesOf, wasmOf,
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

test('no host files or separate host stamp may accompany the paired renderers', () => {
  const files = PACKAGES.flatMap(packageFiles);
  assert.equal(files.length, 15);
  for (const extra of ['runtime/render.worker.ts', 'runtime/BUILT_FROM', 'runtime.js', 'bindings.ts']) {
    assert.equal(contentsProblems([...files, PKG + extra]).length, 1);
    assert.ok(changeProblems([PKG + extra, STAMP, STAMP_WEBGL]).length);
  }
  assert.deepEqual(rendererStampProblems(VALID_ID, VALID_ID + '\n'), []);
  assert.equal(rendererStampProblems(VALID_ID, 'f'.repeat(40)).length, 1);
});

test('the public artifact policy is independent of the build inventory', () => {
  const artifacts = PACKAGES.flatMap(packageFiles);
  assert.equal(artifacts.length, 15);
  assert.deepEqual(sourceProblems([...artifacts, 'src/engine/ui.ts', 'tools/lab/naga/src/main.rs']), []);
  for (const path of [
    'pkg/runtime/foo.ts', 'pkg/extra.js', 'pkg/web.rs', 'pkg/extra.d.ts', 'pkg-people/worker.ts',
    'pkg-webgl/bulwark-webgl.js.map', 'pkg-next/source.ts', 'PKG/runtime/file.ts', 'shader.wgsl',
  ]) assert.equal(sourceProblems(['src/engine/' + path]).length, 1, path);
  for (const path of ['src/web/page/runtime/new.ts', 'bulwark/src/lib.rs', 'other/pkg/runtime/source.ts']) {
    assert.equal(sourceProblems([path]).length, 1, path);
  }
});

test('only generated release artifacts belong under approved file names', () => {
  const files = PACKAGES.flatMap(packageFiles);
  for (const file of files) {
    assert.ok(generated(file, readFileSync(file)), file);
    assert.ok(!generated(file, Buffer.from('export const copied = true')), file);
  }
  const glue = PKG + 'bulwark.js';
  for (const file of [glue, PKG + 'bulwark.d.ts']) {
    const binding = readFileSync(file, 'utf8');
    assert.ok(generated(file, Buffer.from(binding.replace(/\r?\n/g, '\r\n'))));
    assert.ok(!generated(file, Buffer.from(binding + 'export const pasted = 1;')));
    assert.ok(!generated(file, Buffer.from(binding.replace('export ', 'export const pasted = 1; export '))));
  }
  const mapped = readFileSync(glue, 'utf8') + '\n//# sourceMappingURL=data:application/json;base64,e30=';
  assert.ok(!generated(glue, Buffer.from(mapped)));
});

test('the whole pose API belongs to exactly one of the two Wasm modules', () => {
  const all = new Set(['scriptpose_new', 'scriptpose_fork', 'scriptpose_pose', 'scriptpose_run',
    'scriptpose_snapshot', 'scriptpose_restore', '__wbg_scriptpose_free']);
  const empty = new Set();
  assert.ok(wholePose(empty, all));
  assert.ok(wholePose(all, empty));
  assert.ok(!wholePose(empty, empty));
  assert.ok(!wholePose(all, all));
  for (const name of all) {
    const missing = new Set(all);
    missing.delete(name);
    assert.ok(!wholePose(missing, empty), name);
    assert.ok(!wholePose(empty, missing), name);
    assert.ok(!wholePose(missing, new Set([name])), name);
    assert.ok(!wholePose(new Set([name]), all), name);
  }
});

test('the generated browser binding carries two stripped release Wasm modules and no source substitute', () => {
  const glue = PKG + 'bulwark.js';
  const source = readFileSync(glue, 'utf8');
  const modules = browserModules(source);
  assert.ok(modules);
  for (const bytes of Object.values(modules)) {
    assert.ok(WebAssembly.validate(bytes));
    const binary = bytes.toString('base64');
    for (const fake of ['', Buffer.from('export class Example {}').toString('base64'), 'AGFzbQEAAAA=']) {
      assert.equal(browserModules(source.replace(binary, fake)), null);
    }
  }
  assert.equal(generated(glue, Buffer.from(source + '\n' + source)), false);
});

test('CI and the push hook catch an intermediate source commit even after removal', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'engine-policy-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.org',
    '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=.git/empty', ...args], { cwd, encoding: 'utf8' }).trim();
  const check = (args, input) => spawnSync(process.execPath, [
    fileURLToPath(new URL('../engine-source.mjs', import.meta.url)), ...args,
  ], { cwd, input, encoding: 'utf8' });
  git('init', '-q');
  git('commit', '-qm', 'base', '--allow-empty');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  const base = git('rev-parse', 'HEAD');
  assert.equal(check([base, base]).status, 0);
  const dir = PKG + 'runtime';
  mkdirSync(join(cwd, dir), { recursive: true });
  const path = dir + '/canary.ts';
  writeFileSync(join(cwd, path), '// synthetic fixture');
  git('add', '-f', path);
  git('commit', '-qm', 'add');
  git('rm', '-q', path);
  git('commit', '-qm', 'remove');
  const tip = git('rev-parse', 'HEAD');
  assert.equal(git('diff', '--name-only', base, tip), '');
  for (const result of [check([base, tip]), check(['--pre-push'], 'refs/heads/test ' + tip + ' refs/heads/test ' + base + '\n')]) {
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /runtime\/canary\.ts/);
  }
});
