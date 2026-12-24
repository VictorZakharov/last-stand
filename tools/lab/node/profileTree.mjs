// `lab profileread --tree`: what a function did, and what each it called did in turn, as an indented tree by the
// time under each. The lists of `profile.mjs` add a function up over everywhere it was called from; one long frame
// is read by who called what within it (the ranger's first hit, 91 ms in some thirty pieces, showed 14 rows there).
import { isNamed, stackOf } from './profile.mjs';

/** the least time a branch is shown for, where none is asked (ms) */
const LEAST_MS = 1;

/** A place in the tree: its function's place, its time and what it called. */
const branch = (place) => ({ place, ms: 0, calls: new Map() });

/** `at`'s branches of `leastMs` or more as lines, the most time first, what's under each further in. */
function linesOf(at, leastMs, depth) {
  return [...at.calls.values()]
    .filter((called) => called.ms >= leastMs)
    .sort((a, b) => b.ms - a.ms)
    .flatMap((called) => [
      `${called.ms.toFixed(1).padStart(8)} ms  ${'  '.repeat(depth)}${called.place}`,
      ...linesOf(called, leastMs, depth + 1),
    ]);
}

/**
 * The tree of what `root` (a function's name, or its name and file) called, from its outermost call in each sample's
 * stack: a line a branch of `leastMs` or more. Its calls from several places are added up as one tree.
 */
export function treeOf(profile, root, leastMs = LEAST_MS, sourceOf = () => null) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node]));
  const parentOf = new Map();
  for (const node of profile.nodes) {
    for (const child of node.children ?? []) parentOf.set(child, node.id);
  }
  const top = branch(root);
  profile.samples.forEach((id, index) => {
    const stack = stackOf(id, nodes, parentOf, sourceOf, null);
    const from = stack.findLastIndex((place) => isNamed(place, root));
    if (from < 0) return;
    const ms = (profile.timeDeltas[index] ?? 0) / 1000;
    top.ms += ms;
    let at = top;
    for (const place of stack.slice(0, from).reverse()) {
      if (!at.calls.has(place)) at.calls.set(place, branch(place));
      at = at.calls.get(place);
      at.ms += ms;
    }
  });
  return [`${top.ms.toFixed(1).padStart(8)} ms  ${root}`, ...linesOf(top, leastMs, 1)].join('\n');
}
