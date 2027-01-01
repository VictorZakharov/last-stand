// `npm run check:standards`: the rules the AGENTS.md files state that a script can hold, run on every PR in a few
// seconds. What's new (`standards/whatsNew.mjs`), shaders' `smoothstep` and `switch` (`shaders.mjs`), the notes' size
// (`notesSize.mjs`), the paths they name (`notePaths.mjs`), the binary assets (`assets.mjs`) and the engine's calls
// named whole (`engineCalls.mjs`). Each finding names the file and the rule broken.
//
// Against a base (`--base`, origin/main by default where there is one) a note over the limit may only shrink. With
// a PR (`--pr <number>`, `--labels a,b`: the PR checks pass them), What's new's lines are held to the PR's changes.
import { execFileSync } from 'node:child_process';
import { closeSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { assetProblem, isBinary, missingOpus } from './standards/assets.mjs';
import { mayCallEngine, unnamedEngineCalls } from './standards/engineCalls.mjs';
import { deadPaths, readingsOf, treeOf } from './standards/notePaths.mjs';
import { isNote, sizeProblem } from './standards/notesSize.mjs';
import { readsShaders, reversedSmoothsteps, shaderSwitches } from './standards/shaders.mjs';
import { textsAt } from './standards/textsAt.mjs';
import { changedTools, styleFindings } from './standards/toolsStyle.mjs';
import { entryProblems, isEntryPath, prProblems } from './standards/whatsNew.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 2 ** 28 });

function gitOr(fallback, ...args) {
  try {
    return git(...args);
  } catch {
    return fallback;
  }
}

function readOptions() {
  const { values } = parseArgs({
    options: { base: { type: 'string' }, pr: { type: 'string' }, labels: { type: 'string' } },
  });
  const base = values.base ?? (gitOr('', 'rev-parse', '--verify', '--quiet', 'origin/main') ? 'origin/main' : null);
  const labels = (values.labels ?? '').split(',').map((label) => label.trim()).filter(Boolean);
  return { base, pr: values.pr ? Number(values.pr) : null, labels };
}

/** The first bytes of a file (where git judges it binary). */
function headOf(file) {
  const descriptor = openSync(file, 'r');
  const head = Buffer.alloc(8000);
  const read = readSync(descriptor, head, 0, head.length, 0);
  closeSync(descriptor);
  return head.subarray(0, read);
}

/** Where the branch left `base`. */
function forkPoint(base) {
  return git('merge-base', base, 'HEAD').trim();
}

function whatsNewFindings(files, options) {
  const entries = files.filter(isEntryPath).map((file) => ({ file, text: readFileSync(file, 'utf8') }));
  const findings = entryProblems(entries).map((problem) => ({ rule: 'whats-new', ...problem }));
  if (options.pr === null || options.base === null) return findings;
  const from = forkPoint(options.base);
  const changed = git('diff', '--name-only', from, 'HEAD').split('\n').filter(Boolean);
  // (an entry added or changed: deleted ones are an old entry cleared out)
  const added = git('diff', '--name-only', '--diff-filter=d', from, 'HEAD').split('\n').filter(isEntryPath);
  for (const message of prProblems({ pr: options.pr, labels: options.labels, changed, added })) {
    findings.push({ rule: 'whats-new', file: 'src/data/whatsNew/', message });
  }
  return findings;
}

function shaderFindings(files) {
  return files.filter(readsShaders).flatMap((file) => {
    const source = readFileSync(file, 'utf8');
    return [...reversedSmoothsteps(file, source), ...shaderSwitches(file, source)]
      .map((problem) => ({ rule: 'shaders', file: `${file}:${problem.line}`, message: problem.message }));
  });
}

function engineCallFindings(files) {
  return files.filter(mayCallEngine).flatMap((file) => unnamedEngineCalls(readFileSync(file, 'utf8'))
    .map((problem) => ({ rule: 'engine-calls', file: `${file}:${problem.line}`, message: problem.message })));
}

function toolsFindings(base) {
  if (!base) return [];
  const from = forkPoint(base);
  const changed = changedTools(git('diff', '-z', '-M', '--name-status', from, '--', 'tools'));
  const old = textsAt(from, changed.map(change => change.previous).filter(Boolean));
  return changed.flatMap(({ file, previous }) => styleFindings(file, readFileSync(file, 'utf8'), old.get(previous)));
}

/** Which of `paths` git ignores, asked once: an ignored file (a local config, a tool's download) is absent by design. */
function ignoredOf(paths) {
  if (!paths.length) return new Set();
  const input = paths.join('\n') + '\n';
  try {
    return new Set(execFileSync('git', ['check-ignore', '--stdin', '--no-index'], { input, encoding: 'utf8' })
      .split('\n').filter(Boolean));
  } catch (error) {
    // (exit 1: none of them is ignored)
    if (error.status === 1) return new Set();
    throw error;
  }
}

function noteFindings(files, base) {
  const notes = files.filter(isNote);
  const from = base === null ? null : forkPoint(base);
  const before = from === null ? new Map() : textsAt(from, notes);
  // (with the files not yet added, as git would: a note naming a module written beside it is right before its commit)
  const tree = treeOf(git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter(Boolean));
  const baseFiles = from === null ? [] : git('ls-tree', '-r', '-z', '--name-only', from).split('\0').filter(Boolean);
  const baseTree = from === null ? null : treeOf(baseFiles);
  const findings = [];
  const dead = [];
  for (const file of notes) {
    const text = readFileSync(file, 'utf8');
    const old = before.get(file) ?? null;
    const message = sizeProblem(text.length, old === null ? null : old.length);
    if (message) findings.push({ rule: 'notes-size', file, message });
    // (held to the base alone: with none, the paths already dead can't be told from new ones)
    if (from === null) continue;
    for (const found of deadPaths({ note: file, text, tree, baseText: old, baseTree })) dead.push({ file, ...found });
  }
  const readings = dead.map((found) => readingsOf(found.file, found.path));
  const ignored = ignoredOf([...new Set(readings.flat())]);
  dead.forEach((found, index) => {
    if (readings[index].some((reading) => ignored.has(reading))) return;
    findings.push({ rule: 'note-paths', file: `${found.file}:${found.line}`, message: found.message });
  });
  return findings;
}

function assetFindings(files, base) {
  const findings = [];
  if (base) {
    const changed = git('diff', '-z', '--name-only', '--diff-filter=AMR', forkPoint(base), '--', 'src/audio').split('\0');
    for (const file of missingOpus(changed, new Set(files))) {
      findings.push({ rule: 'assets', file, message: 'Encode the matching Opus WebM alongside this MP3 fallback.' });
    }
  }
  for (const file of files) {
    if (!isBinary(headOf(file))) continue;
    const message = assetProblem(file, statSync(file).size);
    if (message) findings.push({ rule: 'assets', file, message });
  }
  return findings;
}

const options = readOptions();
const started = performance.now();
const files = git('ls-files', '-z').split('\0').filter(Boolean).filter((file) => {
  try {
    return statSync(file).isFile();
  } catch {
    return false;
  }
});
const findings = [
  ...whatsNewFindings(files, options), ...shaderFindings(files), ...noteFindings(files, options.base),
  ...assetFindings(files, options.base), ...engineCallFindings(files), ...toolsFindings(options.base),
];
for (const found of findings) console.log(`${found.file}: [${found.rule}] ${found.message}`);
const took = `${((performance.now() - started) / 1000).toFixed(1)} s`;
const baseSaid = options.base ? `against ${options.base}` : 'with no base';
const against = `${baseSaid}${options.pr ? `, PR #${options.pr}` : ''}`;
if (findings.length) {
  console.log(`${findings.length} standards broken (${against}, ${took}): scripts/AGENTS.md says each rule`);
  process.exitCode = 1;
} else {
  console.log(`every standard kept (${against}, ${took})`);
}
