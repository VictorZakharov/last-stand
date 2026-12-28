// The worker-imports gate's judgement and report: for each entry, which of the modules it loads are the page's,
// where its graph first crosses into the page, and whether that fails it (its policy, `entries.mjs`).

import { WITHOUT_A_PAGE } from './entries.mjs';

/** @typedef {import('./graph.mjs').Reached} Reached */
/** @typedef {import('./entries.mjs').Policy} Policy */

/**
 * @typedef {object} Verdict
 * @property {string} entry the entry, from the repository's root
 * @property {boolean} held whether its findings fail the gate
 * @property {number} modules how many modules it loads, itself among them
 * @property {Reached[]} page the modules it loads that are the page's, its policy's allowed ones and those any entry
 * may load (`WITHOUT_A_PAGE`) left out
 * @property {Reached[]} crossings of those, the ones the entry reaches through no other page module: where its
 * graph first enters the page, the places to untangle (each with its chain through modules that aren't the page's)
 * @property {string[]} stale allowed modules it no longer reaches (the list only shrinks)
 */

/**
 * An entry's verdict, from what it loads (`walk`'s, itself first) and its policy. The entry itself is never a
 * finding: a worker's module may live in `ui/` or `net/`; what it loads is what a worker couldn't.
 * @param {string} entry
 * @param {Reached[]} reached
 * @param {Policy} policy
 * @returns {Verdict}
 */
export function judge(entry, reached, policy) {
  const loaded = reached.slice(1);
  const allowed = new Set(Object.keys(policy.allowed));
  const free = (path) => allowed.has(path) || Object.hasOwn(WITHOUT_A_PAGE, path);
  const page = loaded.filter((module) => module.reasons.length > 0 && !free(module.path));
  const crossings = crossingsOf(reached, new Set(page.map((module) => module.path)));
  const reachedPaths = new Set(loaded.map((module) => module.path));
  const stale = [...allowed].filter((path) => !reachedPaths.has(path));
  return { entry, held: policy.held, modules: reached.length, page, crossings, stale };
}

/**
 * The page's modules the entry reaches through modules that aren't the page's alone (the entry's first, then the
 * nearest), each with that chain: what's beyond a page module is that module's to untangle, not the entry's.
 * @param {Reached[]} reached the entry first
 * @param {Set<string>} pagePaths the page's modules it loads, its allowed ones left out
 * @returns {Reached[]}
 */
export function crossingsOf(reached, pagePaths) {
  const byPath = new Map(reached.map((module) => [module.path, module]));
  const chains = new Map([[reached[0].path, [reached[0].path]]]);
  const queue = [reached[0].path];
  const crossings = [];
  for (let at = 0; at < queue.length; at += 1) {
    const chain = chains.get(queue[at]);
    for (const to of byPath.get(queue[at]).imports) {
      if (chains.has(to)) continue;
      chains.set(to, [...chain, to]);
      if (pagePaths.has(to)) crossings.push({ ...byPath.get(to), chain: chains.get(to) });
      else queue.push(to);
    }
  }
  return crossings;
}

/**
 * Whether a verdict fails the gate: a held entry that reaches the page, or names a module it no longer reaches.
 * @param {Verdict} verdict
 * @returns {boolean}
 */
export function fails(verdict) {
  return verdict.held && (verdict.page.length > 0 || verdict.stale.length > 0);
}

/**
 * One line of the report a crossing: the chain that reaches it and why it's the page's.
 * @param {Reached} module
 * @returns {string}
 */
export function crossingLine(module) {
  return `${module.chain.slice(1).join(' > ')} (${module.reasons.join(', ')})`;
}

/**
 * The verdict's first line: the entry, its count and the page's share.
 * @param {Verdict} verdict
 * @returns {string}
 */
export function headline(verdict) {
  const mode = verdict.held ? 'held' : 'warning';
  if (verdict.page.length === 0) return `${verdict.entry}: ${verdict.modules} modules, none the page's (${mode})`;
  const crossings = `${verdict.crossings.length} crossing${verdict.crossings.length === 1 ? '' : 's'}`;
  return `${verdict.entry}: ${verdict.modules} modules, ${verdict.page.length} the page's, ${crossings} (${mode})`;
}

/**
 * The report for the PR checks' summary, in Markdown: a table of the entries, then each one reaching the page with
 * its crossings, folded.
 * @param {Verdict[]} verdicts
 * @param {{ modules: number, page: number }} union what the houses' builders load all together
 * @returns {string}
 */
export function summary(verdicts, union) {
  const lines = [
    '### Worker imports',
    '',
    'What the houses\' room builders and the workers\' modules load of the page (#1506). A held entry fails on it:',
    'every worker by default, a builder once untangled (`scripts/workerImports/entries.mjs`).',
    '',
    '| Entry | Modules | The page\'s | Crossings | Held |',
    '| --- | --- | --- | --- | --- |',
  ];
  for (const verdict of verdicts) {
    const held = verdict.held ? 'yes' : 'no';
    const counts = `${verdict.modules} | ${verdict.page.length} | ${verdict.crossings.length}`;
    lines.push(`| \`${verdict.entry}\` | ${counts} | ${held} |`);
  }
  lines.push(`| all the houses' builders | ${union.modules} | ${union.page} | | |`, '');
  for (const verdict of verdicts.filter((each) => each.crossings.length > 0 || each.stale.length > 0)) {
    lines.push(`<details><summary>${headline(verdict)}</summary>`, '');
    for (const module of verdict.crossings) lines.push(`- ${crossingLine(module)}`);
    for (const path of verdict.stale) lines.push(`- \`${path}\` is allowed but no longer reached: take it off`);
    lines.push('', '</details>', '');
  }
  return lines.join('\n');
}
