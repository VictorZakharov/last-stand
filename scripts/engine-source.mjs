// Public builds contain only generated bindings, Wasm and a stamp. This check is independent of the
// package inventory. Run it before pushing and in the required build before installing anything.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const builds = [
  ['pkg', 'bulwark'],
  ['pkg-webgl', 'bulwark-webgl'],
  ['pkg-people', 'people'],
];
const allowed = new Set(builds.flatMap(([folder, name]) =>
  ['BUILT_FROM', name + '.js', name + '.d.ts', name + '_bg.wasm', name + '_bg.wasm.d.ts']
    .map(file => 'src/engine/' + folder + '/' + file)));

/** Check additions and edits. Removing files must remain possible. */
export function sourceProblems(paths) {
  return [...new Set(paths)].filter(file => !allowed.has(file) && (
    /^src\/engine\/pkg[^/]*(?:\/|$)/i.test(file)
    || /(^|\/)(?:bulwark|src\/web\/page\/runtime|pkg(?:-webgl|-people)?\/runtime)\//i.test(file)
    || /^src\/engine\/.*\.(?:rs|wgsl|wat|map)$/i.test(file)
  )).map(file => 'Blocked engine source or unapproved artifact ' + JSON.stringify(file)
    + '. Keep the implementation in Bulwark and export only the generated bindings and Wasm.');
}

/** The page needs both Rust modules. Headless rooms use just the simulation. */
function embedded(text, required) {
  const matches = [...text.matchAll(/^const binary = '([A-Za-z0-9+/]+={0,2})';$/gm)];
  if (matches.length !== 1) return null;
  const bytes = Buffer.from(matches[0][1], 'base64');
  if (bytes.toString('base64') !== matches[0][1] || !WebAssembly.validate(bytes)) return null;
  const module = new WebAssembly.Module(bytes);
  if (['name', 'sourceMappingURL', 'external_debug_info', '.debug_info', '.debug_line']
    .some(section => WebAssembly.Module.customSections(module, section).length)) return null;
  const functions = new Set(WebAssembly.Module.exports(module).filter(e => e.kind === 'function').map(e => e.name));
  return required.every(name => functions.has(name)) ? { bytes, functions } : null;
}

// Older bindings keep the interpreter with navigation. A server can leave it out
// once the page owns it. Always require one complete interpreter, including saves.
export function wholePose(browser, simulation) {
  const required = ['scriptpose_new', 'scriptpose_run', 'scriptpose_fork', 'scriptpose_pose', 'scriptpose_snapshot',
    'scriptpose_restore', '__wbg_scriptpose_free'];
  const complete = names => required.every(name => names.has(name));
  const absent = names => required.every(name => !names.has(name));
  return (complete(browser) && absent(simulation)) || (complete(simulation) && absent(browser));
}

export function browserModules(text) {
  const parts = text.split('// Generated simulation bindings.');
  if (parts.length !== 2) return null;
  const browser = embedded(parts[0], ['compilePose', 'packClusters', 'panelCss', 'mail_render', 'device_pump']);
  const simulation = embedded(parts[1], ['flowField', 'flowGrid', 'solveFlow']);
  if (!browser || !simulation || !wholePose(browser.functions, simulation.functions)) return null;
  return { browser: browser.bytes, simulation: simulation.bytes };
}

/** Catch wrong files written under a valid name and accidental inline source maps too. */
export function generated(file, bytes) {
  if (file.endsWith('.wasm')) return bytes.subarray(0, 8).equals(Buffer.from('0061736d01000000', 'hex'));
  const text = bytes.toString('utf8');
  if (/sourceMappingURL|sourcesContent/.test(text)) return false;
  if (file.endsWith('/BUILT_FROM')) return /^[a-f0-9]{40}\n?$/.test(text);
  // The generator seals the two files containing the browser API. Catch
  // accidental edits under an allowed name. This does not authenticate a build.
  if (file === 'src/engine/pkg/bulwark.js' || file === 'src/engine/pkg/bulwark.d.ts') {
    const normalized = text.replaceAll('\r\n', '\n');
    const footer = /\/\/ Generated binding SHA256 ([a-f0-9]{64})\n$/.exec(normalized);
    if (!footer || createHash('sha256').update(normalized.slice(0, footer.index)).digest('hex') !== footer[1]) return false;
  }
  if (file.endsWith('.d.ts')) return text.startsWith('/* tslint:disable */') && text.includes('export ');
  if (file === 'src/engine/pkg/bulwark.js' && !browserModules(text)) return false;
  return text.startsWith('/* @ts-self-types="./' + file.split('/').pop().replace(/\.js$/, '.d.ts') + '" */')
    && text.includes('WebAssembly.instantiate');
}

function git(args) {
  return execFileSync('git', args, { maxBuffer: 32 * 1024 * 1024 });
}

/** A file added and removed again is still published by a push. Inspect every commit, treating
 *  renames as an addition and a deletion, with NUL separators for unusual file names. */
export function historyProblems(base, head) {
  const entries = git(['log', '--format=', '--raw', '--no-abbrev', '--no-renames', '--diff-filter=AMT',
    '--full-history', '-m', '-z', base + '..' + head, '--']).toString('utf8').split('\0');
  const paths = new Set(), problems = new Set();
  for (let i = 0; i < entries.length - 1; i += 2) {
    const [, mode, , id] = entries[i].split(' ');
    const file = entries[i + 1];
    paths.add(file);
    if (allowed.has(file) && (mode !== '100644' || !generated(file, git(['cat-file', 'blob', id])))) {
      problems.add(file + ' must be a generated release artifact without source maps.');
    }
  }
  return [...sourceProblems(paths), ...problems];
}

function main([base = 'origin/main', head = 'HEAD']) {
  const heads = base === '--pre-push'
    ? readFileSync(0, 'utf8').split('\n').map(line => line.split(' ')[1]).filter(id => id && !/^0+$/.test(id))
    : [head];
  for (const ref of new Set(heads)) {
    const problems = historyProblems(base === '--pre-push' ? 'origin/main' : base, ref);
    for (const problem of problems) console.error(problem);
    if (problems.length) process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
