// Checks the engine's build (src/engine/pkg, Bulwark's wasm-bindgen output) names the Bulwark commit it was built
// from: `pkg/BUILT_FROM` holds that commit's full id, and a branch that changes the build changes it too. The build's
// glue is generated (its names are places in the wasm's function table, renumbered by every build), so its diff
// says nothing and a conflict in it is settled by building again, never by merging its lines: the stamp is what a
// reviewer reads. `node scripts/engine-pkg.mjs [base]` (base: origin/main by default).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** the engine's builds, as the repository holds them */
export const PKG = 'src/engine/pkg/';
export const PKG_WEBGL = 'src/engine/pkg-webgl/';
/** the files that name the Bulwark commit each build was made from */
export const STAMP = `${PKG}BUILT_FROM`;
export const STAMP_WEBGL = `${PKG_WEBGL}BUILT_FROM`;
export const WEBGL_GLUE = `${PKG_WEBGL}bulwark-webgl.js`;
/** each build's folder, stamp and the name wasm-bindgen gives its files (`--out-name`) */
export const PACKAGES = [
  { dir: PKG, stamp: STAMP, name: 'bulwark' },
  { dir: PKG_WEBGL, stamp: STAMP_WEBGL, name: 'bulwark-webgl' },
];
const FULL_ID = /^[0-9a-f]{40}$/;

/** What's wrong with a stamp's text (empty when it names a commit by its full id). */
export function stampProblems(text, stamp = STAMP) {
  const id = text.trim();
  if (FULL_ID.test(id)) return [];
  return [`${stamp} must hold the Bulwark commit's full id (40 hex digits), not "${id}"`];
}

/** What's wrong with a branch's changed files: a build changed without its stamp. */
export function changeProblems(changed, packages = PACKAGES) {
  const problems = [];
  for (const { dir, stamp } of packages) {
    const built = changed.filter((file) => file.startsWith(dir) && file !== stamp);
    if (built.length === 0 || changed.includes(stamp)) continue;
    const named = built.join(', ');
    problems.push(`the engine's build changed (${named}) but ${stamp} didn't: write the Bulwark commit it was built from`);
  }
  return problems;
}

/** The files a build's folder holds: wasm-bindgen's four under the build's name, and its stamp. */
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
      problems.push(`${file} is missing: ${pkg.dir} holds wasm-bindgen's four files named ${pkg.name} and its stamp`);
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

/** The files changed since where the branch left `base`. */
function changedSince(base) {
  const since = execFileSync('git', ['merge-base', base, 'HEAD'], { encoding: 'utf8' }).trim();
  const listed = execFileSync('git', ['diff', '--name-only', since, 'HEAD'], { encoding: 'utf8' });
  return listed.split('\n').filter(Boolean);
}

/** The files the repository holds in the builds' folders. */
function heldInBuilds() {
  const listed = execFileSync('git', ['ls-files', ...PACKAGES.map(({ dir }) => dir)], { encoding: 'utf8' });
  return listed.split('\n').filter(Boolean);
}

function main() {
  const base = process.argv[2] ?? 'origin/main';
  const problems = [
    ...PACKAGES.flatMap(({ stamp }) => stampProblems(readFileSync(stamp, 'utf8'), stamp)),
    ...webglPackageProblems(readFileSync(WEBGL_GLUE, 'utf8')),
    ...changeProblems(changedSince(base)),
    ...contentsProblems(heldInBuilds()),
  ];
  for (const problem of problems) console.error(problem);
  if (problems.length > 0) process.exit(1);
  const summary = PACKAGES.map(({ dir, stamp }) => `${dir} -> ${readFileSync(stamp, 'utf8').trim().slice(0, 12)}`).join(', ');
  console.log(`the engine's builds name Bulwark (${summary})`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
