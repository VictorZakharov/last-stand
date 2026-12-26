// Brother Hollis's books between his hands, his table's stack and a gap on a shelf (#1799): whether the stack's book
// stands as he carries it and in its gap, whether his arms cross as he lays one down or takes one up, and what of the
// room or the stack goes into a shut book he holds (`bookThrough.ts`). A book he had laid there himself was taken a
// quarter turn out: it rose with neither hand on it, went to its shelf flat as a tray and into its gap lying down, and
// every reading passed, as each read the shelf's own book alone.
import { Mesh, Node, Quat, Vec3 } from './sceneApi.ts';
import type { Rounds } from '../../../src/world/scholarRounds';
import { bookThrough, standingFaces, type Through } from './bookThrough';
import { builtRoom } from './roomFrame';

/** the name of each book of his table's stack, and of the shelf's book in his hands */
const STACKED = 'scholar desk books';
const HELD = 'library held book';
/** how far off standing the stack's book may be as he carries it (deg: it leans to his chest, some 12) and in its
 *  gap */
const LEANS_MOST = { carried: 20, shelved: 1 };
/** how far his left palm may be past his right, to his right, with a shut book in his hands (m) */
const CROSSED_MOST = 0.02;
/** how deep anything may go into the shut book he holds (m): what it stands or lies on touches it */
const THROUGH_MOST = 0.004;
/** what of the room's isn't read where it first stood: he and his chair, the books in his hands */
const MOVES = ['scholar root', 'scholar chair', HELD, 'library open held book', STACKED];
/** the beat he carries the stack's book in, stood up by then */
const CARRYING = 'carrying a book to its shelf';

/** What a round showed of them, each at its worst. */
export interface PileSeen {
  /** the frames he carried the stack's book, and how far off standing it was (deg) */
  carried: number;
  leans: number;
  /** how far off standing it was left in its gap (deg), or null if none was shelved */
  shelved: number | null;
  /** how far his left palm was past his right (m; negative: each on its own side), and in which beat */
  crossed: number;
  crossedAt: string;
  /** the deepest anything went into it (m), what, and in which beat */
  through: Through & { doing: string };
  /** each planted fault, and whether it was seen */
  planted: Map<string, boolean>;
}

/** Whether what he carries is the stack's book. */
export const ofStack = (carried: { name: string } | null): boolean => carried?.name === STACKED;

/** How far off standing a book is (deg): its longest side from upright. */
function offStanding(book: Mesh): number {
  book.updateWorldMatrix(true, false);
  book.geometry.computeBoundingBox();
  const size = book.geometry.boundingBox!.getSize(new Vec3()).multiply(book.scale);
  const long = [size.x, size.y, size.z].indexOf(Math.max(size.x, size.y, size.z));
  const along = new Vec3().setComponent(long, 1).applyQuaternion(book.getWorldQuaternion(new Quat()));
  return Math.acos(Math.min(1, Math.abs(along.y))) * 180 / Math.PI;
}

/** How far his left palm is past his right, to his right (m), as he faces (`yaw`, the world's). */
function pastEachOther([leftPalm, rightPalm]: Vec3[], yaw: number): number {
  const toHisLeft = new Vec3(Math.cos(yaw), 0, -Math.sin(yaw));
  return rightPalm.clone().sub(leftPalm).dot(toHisLeft);
}

/** Reads a round's shut books a frame at a time. */
export class PileWatch {
  readonly seen: PileSeen = {
    carried: 0, leans: 0, shelved: null, crossed: -Infinity, crossedAt: '', through: { deep: 0, into: '', doing: '' },
    planted: new Map(),
  };
  private last: Mesh | null = null;
  private readonly room = builtRoom('library').group;
  private readonly standing = standingFaces(this.room, (node) => MOVES.includes(node.name));

  /** A frame of him: what he carries, his palms (left, right) and the way he faces. */
  read(rounds: Rounds, palms: Vec3[], yaw: number): void {
    const book = rounds.carried as Mesh | null;
    if (this.last && !book) this.seen.shelved = offStanding(this.last);
    this.last = ofStack(book) ? book : null;
    if (!book?.visible || !(ofStack(book) || book.name === HELD)) return;
    const through = bookThrough(book, this.standing, this.stacked(book));
    if (through.deep > this.seen.through.deep) this.seen.through = { ...through, doing: rounds.doing };
    const crossed = pastEachOther(palms, yaw);
    if (crossed > this.seen.crossed) {
      this.seen.crossed = crossed;
      this.seen.crossedAt = rounds.doing;
    }
    if (!ofStack(book) || rounds.doing !== CARRYING) return;
    if (!this.seen.carried) this.plant(book, palms, yaw);
    this.seen.carried++;
    this.seen.leans = Math.max(this.seen.leans, offStanding(book));
  }

  /** The other books of his table's stack. */
  private stacked(book: Mesh): Mesh[] {
    const others: Mesh[] = [];
    this.room.traverse((node: Node) => {
      if (node.name === STACKED && node !== book) others.push(node as Mesh);
    });
    return others;
  }

  /** The canaries: the book a quarter turn out in his hands, then down in the stack's next book, and his palms each
   *  where the other is. */
  private plant(book: Mesh, palms: Vec3[], yaw: number): void {
    const was = book.quaternion.clone();
    book.quaternion.multiply(new Quat().setFromAxisAngle(new Vec3(0, 0, 1), Math.PI / 2));
    this.seen.planted.set('the book a quarter turn out', offStanding(book) > LEANS_MOST.carried);
    book.quaternion.copy(was);
    const at = book.position.clone();
    const others = this.stacked(book);
    book.parent!.worldToLocal(others[others.length - 1].getWorldPosition(book.position));
    const sunk = bookThrough(book, this.standing, others);
    this.seen.planted.set('the book down in the stack', sunk.deep > THROUGH_MOST);
    book.position.copy(at);
    book.updateWorldMatrix(true, false);
    this.seen.planted.set('his hands swapped', pastEachOther([palms[1], palms[0]], yaw) > CROSSED_MOST);
  }
}

/** What a round showed of them, in a line. */
export function pileLine(seen: PileSeen): string {
  const parts: string[] = [];
  if (seen.crossed > -Infinity) {
    const by = Math.abs(seen.crossed * 100).toFixed(1);
    parts.push(`his left palm ${by} cm ${seen.crossed > 0 ? 'past' : 'clear of'} his right (${seen.crossedAt})`);
    const { deep, into, doing } = seen.through;
    parts.push(`${into || 'nothing'} ${(deep * 1000).toFixed(1)} mm into the book${doing ? ` (${doing})` : ''}`);
  }
  if (seen.carried) parts.push(`the stack's book ${seen.leans.toFixed(0)}° off standing as he carried it`);
  if (seen.shelved !== null) parts.push(`${seen.shelved.toFixed(0)}° in its gap`);
  for (const [what, caught] of seen.planted) parts.push(`canary: ${what} ${caught ? 'caught' : 'went unseen'}`);
  return parts.length ? `the books in his hands: ${parts.join(', ')}` : 'no shut book in his hands';
}

/** What's wrong with them in the round `name`. */
export function pileProblems(name: string, seen: PileSeen): string[] {
  const problems: string[] = [];
  const say = (what: string) => problems.push(`rounds (${name}): ${what}`);
  if (seen.crossed > CROSSED_MOST) {
    say(`his arms crossed, his left palm ${(seen.crossed * 100).toFixed(1)} cm past his right, ${seen.crossedAt}`);
  }
  const { deep, into, doing } = seen.through;
  if (deep > THROUGH_MOST) {
    say(`${into} ${(deep * 1000).toFixed(1)} mm into the book he holds, ${doing} (at most ${THROUGH_MOST * 1000})`);
  }
  if (seen.leans > LEANS_MOST.carried) {
    say(`the stack's book carried ${seen.leans.toFixed(0)}° off standing (at most ${LEANS_MOST.carried})`);
  }
  if ((seen.shelved ?? 0) > LEANS_MOST.shelved) {
    say(`the stack's book left ${seen.shelved!.toFixed(0)}° off standing in its gap`);
  }
  if (name === 'restock' && !seen.carried) say('the stack\'s book never carried (nothing measured)');
  for (const [what, caught] of seen.planted) if (!caught) say(`the canary's fault went unseen: ${what}`);
  return problems;
}
