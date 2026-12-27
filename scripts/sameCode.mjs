// Whether each changed file under tools/ compiles to what it did where the branch left main: node scripts/sameCode.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { minifySync, transformSync } from 'rolldown/utils';
import { textsAt } from './standards/textsAt.mjs';
import { changedTools } from './standards/toolsStyle.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 2 ** 26 });

/** A file's code with its types, comments and layout taken out, and its joined strings made one. */
function compiled(file, source) {
  const script = transformSync(file, source).code;
  return minifySync(file.replace(/\.ts$/, '.js'), script, { compress: true, mangle: false }).code;
}

const from = git('merge-base', 'origin/main', 'HEAD').trim();
const changed = changedTools(git('diff', '-M', '-z', '--name-status', from, '--', 'tools'));
const old = textsAt(from, changed.map(change => change.previous).filter(Boolean));
const differ = changed.filter(({ file, previous }) => !previous ||
  compiled(previous, old.get(previous)) !== compiled(file, readFileSync(file, 'utf8')));
for (const { file } of differ) console.log(file + ': new file or compiles to other code');
console.log((changed.length - differ.length) + ' of ' + changed.length + ' changed files compile to the same code');
process.exitCode = differ.length ? 1 : 0;
