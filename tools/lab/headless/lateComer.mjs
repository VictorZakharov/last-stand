// `lab scholarday`'s read of what one who comes into the library late is told of it (net/placeLife.ts: Brother Hollis's
// `whole`, taken up by his `take`): every book then stands and lies where it does for those who saw him move it,
// the ones
// he kept on his stack, the ones he shelved and the rows he squared.

/** how far off a number of a book's placing may be from the other game's (m, or a turn's share: how a book lies is told
 *  to a thousandth of a radian) */
const SAME = 6e-4;
/** what stands on his table's stack, by its meshes' name (world/scholarRounds.ts) */
const STACKED = 'scholar desk books';

/** Every book of the library as it's placed: its shelves' instances, and those he laid on his stack or shelved from it,
 *  by where they are (which of them was made first shows nowhere). */
function booksOf(group) {
  group.updateMatrixWorld(true);
  const placed = [];
  const loose = [];
  group.traverse((node) => {
    if (node.isInstancedMesh) placed.push(...node.instanceMatrix.array);
    else if (node.name === STACKED && node.visible) loose.push([...node.matrixWorld.elements]);
  });
  // (a placing's last column: where it is)
  const where = ([x, y, z]) => Math.round(y * 100) * 1e6 + Math.round(x * 100) * 1e3 + Math.round(z * 100);
  loose.sort((a, b) => where(a.slice(12)) - where(b.slice(12)));
  return [...placed, ...loose.flat()];
}

/** How far apart the placings `a` and `b` are: how many of their numbers differ, and by how much at most (all of them,
 *  where one has more books than the other). */
function apart(a, b) {
  if (a.length !== b.length) return { count: Math.max(a.length, b.length), most: Infinity };
  const gaps = a.map((value, at) => Math.abs(value - b[at])).filter((gap) => gap > SAME);
  return { count: gaps.length, most: Math.max(0, ...gaps) };
}

/** `gap` in words. */
const saidOf = ({ count, most }) => `${count} numbers of its books are off, by ${(most
  * 1000).toFixed(1)} mm or thousandths`;

/** His rounds' books told to one who comes in: made before the rounds, read after them. */
export class LateComer {
  constructor(rounds, group) {
    this.rounds = rounds;
    this.group = group;
    this.before = { whole: this.said(), books: booksOf(group) };
  }

  /** his day as it goes over the link: plain data */
  said() {
    return JSON.parse(JSON.stringify(this.rounds.whole()));
  }

  /** The books as one has them who is told `whole`. */
  told(whole) {
    this.rounds.take(whole);
    return booksOf(this.group);
  }

  /** What he moved, and whether it's all told (and, as a canary, found when the rows he squared are left out): a line,
   *  and what was wrong. */
  read() {
    const after = { whole: this.said(), books: booksOf(this.group) };
    const moved = apart(this.before.books, after.books);
    if (!moved.count) return { line: 'one who comes in late: no book moved, nothing to tell', problems: [] };
    const problems = [];
    const back = apart(this.told(this.before.whole), this.before.books);
    if (back.count) problems.push(`late: told of the library before his rounds, ${saidOf(back)}`);
    // (a book squared as he took it off its shelf, and still off it, shows nothing)
    const gone = new Set(after.whole.books.map(([slot]) => slot));
    const plain = after.whole.squared.some((slot) => !gone.has(slot));
    const heedless = plain && !apart(this.told({ ...after.whole, squared: [] }), after.books).count;
    if (heedless) problems.push(
      'late: the rows he squared left out of what is told, and nothing found it (the canary)');
    const off = apart(this.told(after.whole), after.books);
    if (off.count) problems.push(`late: told of the library after his rounds, ${saidOf(off)}`);
    const { books, squared } = after.whole;
    const line = `one who comes in late: ${books.length} books kept or shelved and ${squared.length} squared are told`;
    return { line: `${line}, ${off.count + back.count} numbers of them off`, problems };
  }
}
