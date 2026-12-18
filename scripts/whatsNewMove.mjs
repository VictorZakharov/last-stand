// A PR's branch from before What's new became a file an entry, rebased onto main in one step, its line moved into a
// file of its own: on the branch, with a clean tree,
//
//   git fetch origin
//   git show origin/main:scripts/whatsNewMove.mjs | node --input-type=module
//
// The lines the branch added to the old array (`src/data/whatsNew.ts`) are read from its diff, the branch is rebased
// onto origin/main with each conflict in that file settled as main has it (the loader now), and the lines are
// written as `src/data/whatsNew/YYYY-MM-DD-<PR>.txt` in a commit of their own. A conflict in any other file stops it
// there, mid-rebase, for you to settle as usual; the line is then yours to write. A migration aid alone: remove it
// once no open PR holds a line of the old array.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const FILE = 'src/data/whatsNew.ts';
const FOLDER = 'src/data/whatsNew';
const ENTRY = /^\s*'((?:[^'\\]|\\.)*)',?\s*$/;
const LINE = /^(\d{4}-\d{2}-\d{2}) (\d+) (.+)$/;
const UPSTREAM = process.argv[2] ?? 'origin/main';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

/** git's answer, or null where it failed (a rebase stopping on a conflict, a file missing at a commit). */
function gitOr(...args) {
  try {
    return git(...args);
  } catch {
    return null;
  }
}

/** The old array's lines in a text, `\'` read as `'`. */
function linesOf(text) {
  if (text === null) return [];
  return text.split(/\r?\n/).map((line) => ENTRY.exec(line)).filter(Boolean)
    .map((match) => match[1].replace(/\\(.)/g, '$1'));
}

/** The lines the branch adds to the old array since it left `UPSTREAM`. */
function addedLines() {
  const forkPoint = git('merge-base', UPSTREAM, 'HEAD').trim();
  const had = new Set(linesOf(gitOr('show', `${forkPoint}:${FILE}`)));
  return linesOf(gitOr('show', `HEAD:${FILE}`)).filter((line) => !had.has(line));
}

const conflicted = () => git('diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean);

/** The branch rebased onto `UPSTREAM`, each stop on the old array settled as upstream has it. False if another file
 *  stops it. */
function rebase() {
  const editor = { ...process.env, GIT_EDITOR: 'true' };
  let done = gitOr('rebase', UPSTREAM) !== null;
  while (!done) {
    const files = conflicted();
    if (files.some((file) => file !== FILE)) {
      console.log(`the rebase stopped on ${files.join(', ')}: settle them, git rebase --continue, then add ` +
        `the line(s) below as ${FOLDER}/YYYY-MM-DD-<PR>.txt`);
      return false;
    }
    // (in a rebase, "ours" is the upstream being built on)
    git('checkout', '--ours', '--', FILE);
    git('add', FILE);
    const empty = gitOr('diff', '--cached', '--quiet') !== null;
    const step = empty ? ['rebase', '--skip'] : ['rebase', '--continue'];
    try {
      execFileSync('git', step, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: editor });
      done = true;
    } catch {
      done = false;
    }
    if (!done && conflicted().length === 0) throw new Error('the rebase stopped on something other than a conflict');
  }
  return true;
}

if (git('status', '--porcelain', '--untracked-files=no').trim()) {
  console.log('commit or set aside your changes first: the rebase needs a clean tree');
  process.exit(1);
}
const added = addedLines();
if (!rebase()) {
  for (const line of added) console.log(`  ${line}`);
  process.exit(1);
}
if (!added.length) {
  console.log(`rebased onto ${UPSTREAM}; the branch added no What's new line to move`);
  process.exit(0);
}
mkdirSync(FOLDER, { recursive: true });
const written = [];
for (const line of added) {
  const parts = LINE.exec(line);
  if (!parts) throw new Error(`not a What's new line: ${line}`);
  const [, day, pr, words] = parts;
  const path = `${FOLDER}/${day}-${pr}.txt`;
  writeFileSync(path, `${words}\n`);
  written.push(path);
}
git('add', ...written);
git('commit', '-m', "Move the What's new line into a file of its own", '--', ...written);
console.log(`rebased onto ${UPSTREAM}, its line moved: ${written.join(', ')}`);
