// `npm run lab -- skiplabel`: its command line and its run, in the command line's own process (node/commands/AGENTS.md).
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { REPO } from '../paths.mjs';

/** The one file that may word and draw a cutscene's skip label. */
const SHARED = 'src/ui/skipHold.ts';
/** What makes a skip label of a cutscene's own: its words, or an element classed as one. */
const OWN_LABELS = [
  { why: 'words saying to hold a key to skip', pattern: /\bhold\b[^\n]{0,40}\bto skip\b/i },
  { why: 'an element classed as a skip label', pattern: /(?:className\s*=|<(?:div|span|p|i)\b[^>]*\bclass=)\s*['"`][^'"`]*\bskip[\w-]*/i },
  { why: 'a stylesheet rule for a skip label', pattern: /^\s*\.[\w-]*skip[\w-]*\s*\{/im },
];
/** A cutscene written to fail the check, held up to it by `--canary` (it must be named). */
const CANARY_SOURCE = 'prompt.innerHTML = \'<span>Hold <kbd>E</kbd> to skip</span>\';';

/** Every source file under `dir` the check reads (TypeScript, HTML and SCSS of the game). */
function sourceFiles(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...sourceFiles(path));
    else if (/\.(ts|html|scss)$/.test(entry.name)) found.push(path);
  }
  return found;
}

/** The problems in one file's text: each skip label of its own it holds. */
function ownLabelsIn(name, text) {
  const problems = [];
  for (const { why, pattern } of OWN_LABELS) {
    if (pattern.test(text)) problems.push(`${name}: ${why}; a cutscene calls holdToSkip (${SHARED}) instead`);
  }
  return problems;
}

/** `lab skiplabel`, run by the command line itself: no page, no server. */
export default {
  summary: 'every cutscene\'s skip label is the shared one (`src/ui/skipHold.ts`): fails on any other file under `src` '
    + 'that words "Hold ... to skip" or classes an element as a skip label (`--canary`: a cutscene with its own label, '
    + 'which the check must name)',
  help: 'no cutscene draws a skip label of its own; `--canary` holds one up to the check, which must catch it',
  options: {
    canary: { kind: 'switch', help: 'a cutscene with a label of its own, which the check must name' },
  },
  async run(options) {
    if (options.canary) {
      const caught = ownLabelsIn('canary.ts', CANARY_SOURCE);
      console.log(caught.length > 0 ? `skiplabel: the canary was caught (${caught.length} problem)` : 'skiplabel: CANARY MISSED');
      return caught.length > 0 ? 0 : 1;
    }
    const problems = [];
    for (const file of sourceFiles(join(REPO, 'src'))) {
      const name = relative(REPO, file).replaceAll('\\', '/');
      if (name === SHARED || name === 'src/ui/styles/_skipHold.scss') continue;
      problems.push(...ownLabelsIn(name, readFileSync(file, 'utf8')));
    }
    for (const problem of problems) console.log(`PROBLEM ${problem}`);
    console.log(problems.length === 0 ? 'skiplabel: every cutscene uses the shared skip label' : `skiplabel: ${problems.length} problems`);
    return problems.length === 0 ? 0 : 1;
  },
};
