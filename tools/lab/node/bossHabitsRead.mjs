// `lab bosshabits`' readings: what landed on each habit a minute, a line each, and what is wrong with it.

/** the hits a minute a habit that ignores what comes must take at least, all classes together */
const CAUGHT = { still: 1, runs: 1 };

/** the share of a boss's slams that may land on one who walks out: a prop or the wall stood in his way */
const CORNERED = 0.1;

/** the share of the Twins' hauls that may: they come as he walks out of something else */
const HAULED = 0.35;

/** The middle of `numbers` (0 of none). @param {number[]} numbers */
const middle = (numbers) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)] ?? 0;

/** @typedef {{ boss: string, habit: string, hero: string, seconds: number, slams: number, bolts: number,
 *   slamsBegun: number, fansBegun: number, deepest: number, missed: number[],
 *   landed: Record<string, number>, begun: Record<string, number>, walked: number }} Meeting */

/** the pace one who runs round it must keep on the whole (m/s) */
const RUNS = 5;

/** the ladder's first bosses, read by their slams and bolts */
const FIRST = ['colossus', 'thornheart'];

/** Each name's count a minute, the most first. @param {Meeting[]} group @param {'landed' | 'begun'} part */
function countsOf(group, part, minutes) {
  const sums = new Map();
  for (const meeting of group) {
    for (const [name, count] of Object.entries(meeting[part])) sums.set(name, (sums.get(name) ?? 0) + count);
  }
  return [...sums].sort((a, b) => b[1] - a[1]).map(([name, count]) => [name, count / minutes]);
}

/** A later boss's meetings with a habit: a line of what landed, by its attack, of what it began. */
function later(name, group, minutes, pace, lines, problems) {
  const said = (part) => countsOf(group, part, minutes).map(([of, count]) => `${of} ${count.toFixed(1)}`).join(', ');
  const landed = countsOf(group, 'landed', minutes).reduce((sum, [, count]) => sum + count, 0);
  lines.push(`${name}: ${landed.toFixed(1)} hits a minute (${said('landed') || 'none'}) of ${said('begun')}`
    + `; he walked ${pace.toFixed(1)} m/s`);
  const { habit } = group[0];
  if (habit in CAUGHT && landed < CAUGHT[habit]) {
    problems.push(`${name}: ${landed.toFixed(1)} hits a minute: a hero who ${habit} is never caught`);
  }
  const rings = group.reduce((sum, meeting) => sum + (meeting.landed.hands ?? 0), 0);
  const casts = group.reduce((sum, meeting) => sum + (meeting.begun.graveHands ?? 0), 0);
  if (habit === 'leaves' && !group[0].phase && rings > casts * CORNERED) {
    problems.push(`${name}: ${rings} of ${casts} grave hands land on one who walks out: they can't be left`);
  }
  const [snaps, hauls] = ['landed', 'begun'].map((part) => group.reduce((sum, met) => sum + (met[part].chain ?? 0), 0));
  if (habit === 'leaves' && snaps > hauls * HAULED) {
    problems.push(`${name}: ${snaps} of ${hauls} hauls of the chain land on one who walks out: they can't be left`);
  }
}

/** The meetings read: lines and problems. @param {Meeting[]} meetings */
export function habitsRead(meetings) {
  const lines = [];
  const problems = [];
  const groups = Map.groupBy(
    meetings,
    ({ boss, phase, habit }) => `${boss}${phase ? ` in phase ${phase + 1}` : ''} ${habit}`
  );
  for (const [name, group] of groups) {
    const minutes = group.reduce((sum, { seconds }) => sum + seconds, 0) / 60;
    const pace = group.reduce((sum, { walked }) => sum + walked, 0) / minutes / 60;
    if (group[0].habit === 'runs' && pace < RUNS) {
      problems.push(`${name}: he ran at ${pace.toFixed(1)} m/s: something held him, and the reading means nothing`);
    }
    const each = (part, of = group) =>
      of.reduce((sum, one) => sum + one[part], 0) / ((minutes * of.length) / group.length);
    if (!FIRST.includes(group[0].boss)) {
      later(name, group, minutes, pace, lines, problems);
      continue;
    }
    const heroes = [...Map.groupBy(group, ({ hero }) => hero)].map(
      ([hero, of]) => `${hero} ${(each('slams', of) + each('bolts', of)).toFixed(1)}`
    );
    lines.push(
      `${name}: ${each('slams').toFixed(1)} of ${each('slamsBegun').toFixed(1)} slams and ` +
        `${each('bolts').toFixed(1)} bolts of ${each('fansBegun').toFixed(1)} volleys landed a minute ` +
        `(${heroes.join(', ')}; ${Math.max(...group.map(({ deepest }) => deepest)).toFixed(1)} m in at most` +
        `; he walked ${pace.toFixed(1)} m/s; led fans ${middle(group.flatMap(({ missed }) => missed)).toFixed(1)}` +
        ` m off him)`
    );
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
