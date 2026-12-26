// `lab scholarday`'s read of what one who comes into the library late is told of it (net/placeLife.ts: Brother Hollis's
// `whole`, taken up by his `take`): every book then stands and lies where it does for those who saw him move it, the ones
// he kept on his stack, the ones he shelved and the rows he squared.

/** how far off a number of a book's placing may be from the other game's (m, or a turn's share) */
const SAME = 1e-4;
/** what stands on his table's stack, by its meshes' name (world/scholarRounds.ts) */
const STACKED = 'scholar desk books';

/** Every book of the library as it's placed: its shelves' instances, and what lies on his stack. */
function booksOf(group) {
  group.updateMatrixWorld(true);
  const placed = [];
  group.traverse((node) => {
    if (node.isInstancedMesh) placed.push(...node.instanceMatrix.array);
    else if (node.name === STACKED && node.visible) placed.push(...node.matrixWorld.elements);
  });
  return placed;
}

/** How many of a placing's numbers differ between `a` and `b` (every one, where one has more books than the other). */
function apart(a, b) {
  if (a.length !== b.length) return Math.max(a.length, b.length);
  return a.filter((value, at) => Math.abs(value - b[at]) > SAME).length;
}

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
    if (!moved) return { line: 'one who comes in late: no book moved, nothing to tell', problems: [] };
    const problems = [];
    const back = apart(this.told(this.before.whole), this.before.books);
    if (back) problems.push(`late: told of the library before his rounds, ${back} numbers of its books are off`);
    const unsaid = after.whole.squared.length ? apart(this.told({ ...after.whole, squared: [] }), after.books) : 1;
    if (!unsaid) problems.push('late: the rows he squared left out of what is told, and nothing found it (the canary)');
    const off = apart(this.told(after.whole), after.books);
    if (off) problems.push(`late: told of the library after his rounds, ${off} numbers of its books are off`);
    const { books, squared } = after.whole;
    const line = `one who comes in late: ${books.length} books kept or shelved and ${squared.length} squared are told`;
    return { line: `${line}, ${off + back} numbers of them off`, problems };
  }
}
