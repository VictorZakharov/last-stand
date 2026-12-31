// Checks the engine's build (src/engine/pkg, Bulwark's wasm-bindgen output) names the Bulwark commit it was built
// from: `pkg/BUILT_FROM` holds that commit's full id, and a branch that changes the build changes it too. The build's
// glue is generated (its names are places in the wasm's function table, renumbered by every build), so its diff
// says nothing and a conflict in it is settled by building again, never by merging its lines: the stamp is what a
// reviewer reads. The WebGL2 build has every call the WebGPU one has (`callsProblems`). Each build's wasm is held to a
// size too, as every player downloads and compiles one before the game shows. `node scripts/engine-pkg.mjs [base]`
// (base: origin/main by default).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { browserModules, historyProblems, sourceProblems } from './engine-source.mjs';

/** the engine's builds, as the repository holds them */
export const PKG = 'src/engine/pkg/';
export const PKG_WEBGL = 'src/engine/pkg-webgl/';
/** the people it grows from small files, a module of its own that a worker loads as the hero nears one */
export const PKG_PEOPLE = 'src/engine/pkg-people/';
/** the files that name the Bulwark commit each build was made from */
export const STAMP = `${PKG}BUILT_FROM`;
export const STAMP_WEBGL = `${PKG_WEBGL}BUILT_FROM`;
export const STAMP_PEOPLE = `${PKG_PEOPLE}BUILT_FROM`;
export const WEBGL_GLUE = `${PKG_WEBGL}bulwark-webgl.js`;
/** each build's folder, stamp and the name wasm-bindgen gives its files (`--out-name`), and its wasm's size as last
 *  agreed to, in bytes as it is (what a device compiles) and gzipped (what it downloads): `GROWTH_ALLOWED` */
export const PACKAGES = [
  // Pictures kept as their shapes and drawn at any size (the large maps: 1.3 MB of graphics memory where their pixels took 127) add
  // 249 KB, 100 zipped, two thirds of it what makes them of a painter's calls, to retained panel subtrees and worker patches, compact
  // mesh colours and demand-sized GPU targets. The shaders are built in without their comments, indentation and blank
  // lines, 181 KB less, 63 zipped (#1162).
  { dir: PKG, stamp: STAMP, name: 'bulwark', size: { raw: 1_672_425, gzip: 621_086 } },
  // Its shaders are built in without their comments, indentation and blank lines too: 258 KB less, 90 zipped.
  { dir: PKG_WEBGL, stamp: STAMP_WEBGL, name: 'bulwark-webgl', size: { raw: 4_372_838, gzip: 1_559_302 } },
  // Built with opt-level=3 (+simd128) for 2–4x faster growing and per-group shader hooks (`people_look_of`); lazy-loaded
  // in a worker, as the first hero or villager with a grown head is made (the hero stands in the game without it till
  // then). 32 KB more zipped since a face's mouth shapes and changes of expression are its own (`SpokenLine`,
  // `ActingFace`), any game's; 112 KB more for painted skin, folds, fine ears and clothes cut from settings, with the
  // head they all share (people.base.bin) 215 KB less. 291 KB more zipped for clothes cut on a body as he's grown (coats,
  // plate, gloves, boots, fur: any outfit from 7 KB of settings), hands, and hair drawn thinner afar.
  { dir: PKG_PEOPLE, stamp: STAMP_PEOPLE, name: 'people', size: { raw: 1_845_657, gzip: 707_302 } },
];
/** how far a wasm may grow past its size in `PACKAGES`, as a share of it: room for some ten builds' ordinary work (the
 *  WebGPU one grew 16% over the 25 builds of 2026-12-11 to 23, unseen), past which the growth is looked at (#1162) */
export const GROWTH_ALLOWED = 0.05;
// Pose execution shares the browser compiler. Both devices use it, while the
// server embeds only navigation. Together these modules lost 26,112 raw bytes.
const BROWSER = { dir: PKG, name: 'bulwark_host', size: { raw: 398_384, gzip: 150_254 } };
const SIMULATION = { dir: PKG, name: 'bulwark_simulation', size: { raw: 33_144, gzip: 15_459 } };
const FULL_ID = /^[0-9a-f]{40}$/;

/** What's wrong with a stamp's text (empty when it names a commit by its full id). */
export function stampProblems(text, stamp = STAMP) {
  const id = text.trim();
  if (FULL_ID.test(id)) return [];
  return [`${stamp} must hold the Bulwark commit's full id (40 hex digits), not "${id}"`];
}

/** The shared browser bindings are part of the WebGPU package and serve both devices. */
export function rendererStampProblems(webgpu, webgl) {
  const problems = [];
  if (webgpu.trim() !== webgl.trim()) problems.push(`${STAMP} and ${STAMP_WEBGL} must name the same Bulwark commit`);
  return problems;
}

/** What's wrong with a branch's changed files: a build changed without its stamp. */
export function changeProblems(changed, packages = PACKAGES) {
  const problems = sourceProblems(changed);
  for (const { dir, stamp } of packages) {
    const built = changed.filter((file) => file.startsWith(dir) && file !== stamp);
    if (built.length === 0 || changed.includes(stamp)) continue;
    const named = built.join(', ');
    problems.push(`the engine's build changed (${named}) but ${stamp} didn't: write the Bulwark commit it was built from`);
  }
  return problems;
}

/** Generated bindings, companion files and the build stamp for one package. */
export function packageFiles({ dir, name }) {
  const built = [`${name}.js`, `${name}.d.ts`, `${name}_bg.wasm`, `${name}_bg.wasm.d.ts`];
  return [...built, 'BUILT_FROM'].map((file) => dir + file);
}

/** What's wrong with the files the repository holds in the builds' folders: one that isn't a build's own (copied in
 *  under another build's name, the WebGL2 build's 4 MB went in beside its own, which stayed as it was, and the stamp
 *  passed), or one of a build's missing. */
export function contentsProblems(listed, packages = PACKAGES) {
  const problems = [];
  for (const pkg of packages) {
    const wanted = packageFiles(pkg);
    const held = listed.filter((file) => file.startsWith(pkg.dir));
    for (const file of held.filter((file) => !wanted.includes(file))) {
      problems.push(`${file} isn't one of ${pkg.dir}'s files: its build is named ${pkg.name} (wasm-bindgen --out-name)`);
    }
    for (const file of wanted.filter((file) => !held.includes(file))) {
      problems.push(`${file} is missing: build ${pkg.name} must include each generated file and its stamp`);
    }
  }
  return problems;
}

/** What's wrong with the WebGL2 package glue: built without `--no-default-features`, WebGPU's `requestAdapter` leaks
 *  into `pkg-webgl/` and the WebGL2 bundle silently boots WebGPU instead of WebGL2. */
export function webglPackageProblems(jsText, glue = WEBGL_GLUE) {
  if (!jsText.includes('requestAdapter')) return [];
  return [`${glue} contains WebGPU's requestAdapter: rebuild pkg-webgl with --no-default-features --features webgl`];
}

/** A build's types, by their path in the repository. */
export function typesOf({ dir, name }) {
  return `${dir}${name}.d.ts`;
}

/** What a build's types let the game call: each exported function, and each exported class's methods and fields as
 *  `Class.method` (wasm-bindgen writes them one to a line, four spaces in). */
export function callsOf(types) {
  const calls = new Set();
  let within = null;
  for (const line of types.split(/\r?\n/)) {
    const exported = /^export (class|function) (\w+)/.exec(line);
    const member = /^ {4}(?:static )?(?:readonly )?(\w+)\??[(:]/.exec(line);
    if (exported) {
      const [, kind, name] = exported;
      calls.add(name);
      within = kind === 'class' ? name : null;
    } else if (line.startsWith('}')) {
      within = null;
    } else if (within && member) {
      calls.add(`${within}.${member[1]}`);
    }
  }
  return calls;
}

/** What the WebGL2 build's types lack of the WebGPU one's. The game is typed against the WebGPU build and given either
 *  (`bootWebgl2` in src/engine/index.ts), so the typecheck passes a call the WebGL2 one hasn't got: #1827 vendored the
 *  WebGPU build alone, and on WebGL2 the game threw "engine.warm_quality_pipelines is not a function" as it drew. */
export function callsProblems(webgpuTypes, webglTypes, [webgpu, webgl] = PACKAGES) {
  const wanted = callsOf(webgpuTypes);
  if (!wanted.has('Engine')) return [`${typesOf(webgpu)} exports no Engine as this check reads it (\`callsOf\`)`];
  const held = callsOf(webglTypes);
  const missing = [...wanted].filter((call) => !held.has(call));
  if (missing.length === 0) return [];
  return [`${typesOf(webgl)} lacks ${missing.length} of what ${typesOf(webgpu)} has: ${missing.join(', ')}. The game `
    + 'throws on WebGL2 where it calls one: build both from one Bulwark commit (its scripts/build.sh and '
    + 'scripts/build-webgl.sh)'];
}

/** A build's wasm, by its path in the repository. */
export function wasmOf({ dir, name }) {
  return `${dir}${name}_bg.wasm`;
}

/** A wasm's size in bytes, as it is and gzipped. */
export function sizeOf(wasm) {
  return { raw: wasm.length, gzip: gzipSync(wasm, { level: 9 }).length };
}

/** A size as `PACKAGES` writes it, to be copied there. */
function sizeText({ raw, gzip }) {
  const grouped = (bytes) => bytes.toLocaleString('en-US').replaceAll(',', '_');
  return `raw: ${grouped(raw)}, gzip: ${grouped(gzip)}`;
}

/** What's wrong with the size of a build's wasm: over `GROWTH_ALLOWED` past the one in `PACKAGES`, raw or gzipped. */
export function sizeProblems(pkg, size) {
  const over = ['raw', 'gzip'].some((kind) => size[kind] > pkg.size[kind] * (1 + GROWTH_ALLOWED));
  if (!over) return [];
  const most = `${Math.round(GROWTH_ALLOWED * 100)}%`;
  return [`${wasmOf(pkg)} grew more than ${most}: { ${sizeText(size)} } bytes against { ${sizeText(pkg.size)} }. Make `
    + 'it smaller, or if what it gained is worth every player\'s download, write its new size in PACKAGES '
    + '(scripts/engine-pkg.mjs) and say why in the PR'];
}

/** The files changed since where the branch left `base`. */
function changedSince(base) {
  const since = execFileSync('git', ['merge-base', base, 'HEAD'], { encoding: 'utf8' }).trim();
  const listed = execFileSync('git', ['diff', '--name-only', '--no-renames', '--diff-filter=AMT', since, 'HEAD'], { encoding: 'utf8' });
  return listed.split('\n').filter(Boolean);
}

/** The files the repository holds in the builds' folders. */
function heldInBuilds() {
  const listed = execFileSync('git', ['ls-files', ...PACKAGES.map(({ dir }) => dir)], { encoding: 'utf8' });
  return listed.split('\n').filter(Boolean);
}

function main() {
  const base = process.argv[2] ?? 'origin/main';
  const sizes = new Map(PACKAGES.map((pkg) => [pkg, sizeOf(readFileSync(wasmOf(pkg)))]));
  const modules = browserModules(readFileSync(PKG + 'bulwark.js', 'utf8'));
  const problems = [
    ...(modules ? [...sizeProblems(BROWSER, sizeOf(modules.browser)), ...sizeProblems(SIMULATION, sizeOf(modules.simulation))]
      : ['Missing or invalid embedded Wasm']),
    ...PACKAGES.flatMap(({ stamp }) => stampProblems(readFileSync(stamp, 'utf8'), stamp)),
    ...rendererStampProblems(readFileSync(STAMP, 'utf8'), readFileSync(STAMP_WEBGL, 'utf8')),
    ...webglPackageProblems(readFileSync(WEBGL_GLUE, 'utf8')),
    // (the engine's two builds: the people module is another thing)
    ...callsProblems(...PACKAGES.slice(0, 2).map((pkg) => readFileSync(typesOf(pkg), 'utf8'))),
    ...historyProblems(base, 'HEAD'),
    ...changeProblems(changedSince(base)),
    ...contentsProblems(heldInBuilds()),
    ...PACKAGES.flatMap((pkg) => sizeProblems(pkg, sizes.get(pkg))),
  ];
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  for (const [name, wasm] of Object.entries(modules)) console.log(name + ' Wasm in bulwark.js: ' + sizeText(sizeOf(wasm)));
  const summary = PACKAGES.map(({ dir, stamp }) => `${dir} -> ${readFileSync(stamp, 'utf8').trim().slice(0, 12)}`).join(', ');
  console.log(`the engine's builds name Bulwark (${summary})`);
  for (const pkg of PACKAGES) {
    const share = sizes.get(pkg).gzip / pkg.size.gzip * 100;
    console.log(`${wasmOf(pkg)}: ${sizeText(sizes.get(pkg))} (gzipped, ${share.toFixed(1)}% of its size in PACKAGES)`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
