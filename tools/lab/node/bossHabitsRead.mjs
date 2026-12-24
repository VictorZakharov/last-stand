// `lab bosshabits`' readings: what landed on each habit a minute, a line each, and what is wrong with it.

/** the hits a minute a habit that ignores what comes must take at least, all classes together */
const CAUGHT = { still: 1, runs: 1 };

/** the share of a boss's slams that may land on one who walks out: a prop or the wall stood in his way */
const CORNERED = 0.1;

/** The middle of `numbers` (0 of none). @param {number[]} numbers */
const middle = (numbers) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)] ?? 0;

/** @typedef {{ boss: string, habit: string, hero: string, seconds: number, slams: number, bolts: number,
 *   slamsBegun: number, fansBegun: number, deepest: number, missed: number[] }} Meeting */

/** The meetings read: lines and problems. @param {Meeting[]} meetings */
export function habitsRead(meetings) {
  const lines = [];
  const problems = [];
  const groups = Map.groupBy(meetings, ({ boss, habit }) => `${boss} ${habit}`);
  for (const [name, group] of groups) {
    const minutes = group.reduce((sum, { seconds }) => sum + seconds, 0) / 60;
    const each = (part, of = group) => of.reduce((sum, one) => sum + one[part], 0) / (minutes * of.length / group.length);
    const heroes = [...Map.groupBy(group, ({ hero }) => hero)]
      .map(([hero, of]) => `${hero} ${(each('slams', of) + each('bolts', of)).toFixed(1)}`);
    lines.push(`${name}: ${each('slams').toFixed(1)} of ${each('slamsBegun').toFixed(1)} slams and `
      + `${each('bolts').toFixed(1)} bolts of ${each('fansBegun').toFixed(1)} volleys landed a minute `
      + `(${heroes.join(', ')}; ${Math.max(...group.map(({ deepest }) => deepest)).toFixed(1)} m in at most`
      + `; led fans ${middle(group.flatMap(({ missed }) => missed)).toFixed(1)} m off him)`);
    const { habit } = group[0];
    const landed = each('slams') + each('bolts');
    if (habit in CAUGHT && landed < CAUGHT[habit]) {
      problems.push(`${name}: ${landed.toFixed(1)} hits a minute: a hero who ${habit} is never caught`);
    }
    if ((habit === 'leaves' || habit === 'turns') && each('slams') > each('slamsBegun') * CORNERED) {
      problems.push(`${name}: ${each('slams').toFixed(1)} slams a minute land on one who walks out: it can't be left`);
    }
  }
  return { lines, problems };
}
