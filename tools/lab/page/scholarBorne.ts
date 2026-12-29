// What bears a shut book as Brother Hollis brings it to a shelf or from one, and what his fingers go into of his
// table's stack (#1799). His left hand let go of a book on its way to a shelf and hung a hand's breadth under it, and
// every reading passed, as each read how deep his hands are in it and none how far off; and as he drew his hand off
// a book
// he'd laid down, a fingertip came out through its pages, that book no longer the one in his hands. A reviewer of the
// clips found both; and, the next time, a book that hung from the undersides of his fingers on its way to the
// stack, his
// thumb beside its spine, and one let go of with its foot half off the shelf.
import { Mesh, Node, Quat, Vec3 } from './sceneApi.ts';
import type { Scholar } from '../../../src/entities/models/scholar';
import { fingerPoints, fingersInBook, thumbOnBoard } from './bookHold';
import { bookThrough, type Faces } from './bookThrough';

/** the beats a book goes between his hands and a shelf in, and those his hands are at his stack in */
const AT_SHELF = /^(taking a book from the shelf|putting a book back|shelving a book)/;
const AT_STACK = /^(laying a book on a stack|picking a book up off a stack)/;
/** how far his left hand may be off a book that goes, or turns, on nothing else (m) */
const HUNG_MOST = 0.03;
/** how fast a book goes (m/s) or turns (rad/s) to be read as on its way */
const GOES = 0.1;
const TURNS = 0.35;
/** how far under a book what it stands on is looked for, and how deep it's then in it, to be borne by it (m) */
const UNDER_IT = 0.03;
const STANDS_ON = 0.012;
/** how far a book may go over the stack with neither hand bearing it, nor the stack (m): his thumb coming round */
const LOOSE_MOST = 0.01;
/** how much of its depth a shelf has of a book no hand bears, at least, and for how long less is let be (s) */
const SHELF_HAS = 0.55;
const TEETERS_MOST = 0.05;
/** how deep a finger may be in a book of the stack (m): it lies on one, or comes in between two */
const IN_STACK_MOST = 0.006;
/** how far from his wrist a book of the stack is read (m) */
const IN_REACH = 0.6;

/** The worst of one reading: how much (m), and which finger, in which beat, how long into it (s). */
interface Worst {
  metres: number;
  at: string;
}

/** Reads what bears his books a frame at a time. */
export class BorneWatch {
  /** how far his left hand was off a book on its way, at most */
  readonly hung: Worst = { metres: 0, at: '' };
  /** how deep a finger was in a book of the stack, at most */
  readonly inStack: Worst = { metres: 0, at: '' };
  /** how far a book went over the stack borne by nothing, at most in one go */
  readonly loose: Worst = { metres: 0, at: '' };
  /** how long a book stood half off a shelf, no hand bearing it, at most in one go (s), and in which beat */
  readonly teeters = { seconds: 0, at: '' };
  /** the frames a book was read on its way on his hands alone */
  frames = 0;
  private looseFor = 0;
  private teetersFor = 0;
  private was: { book: Mesh; at: Vec3; turn: Quat } | null = null;

  /** A frame of him, `dt` long (s), `since` into the beat `doing` (s): the shut `book` in his hands or none, the room's
   *  `standing` faces and the `stack`'s other books. */
  read(
    s: Scholar, doing: string, since: number, book: Mesh | null, dt: number,
    standing: readonly Faces[], stack: readonly Mesh[],
  ): void {
    const when = `${doing}, ${since.toFixed(2)} s into it`;
    if (AT_STACK.test(doing)) this.readStack(s, when, stack);
    this.readLoose(s, AT_STACK.test(doing) ? book : null, when, standing, stack);
    this.readTeeters(s, AT_SHELF.test(doing) ? book : null, when, dt, standing);
    const goes = book && AT_SHELF.test(doing) && this.onItsWay(book, dt);
    this.was = book ? { book, at: placeOf(book), turn: turnOf(book) } : null;
    if (!book || !goes || borneBelow(book, standing, [])) return;
    this.frames++;
    const { into, at } = fingersInBook(s, book, 'left');
    if (-into > this.hung.metres) {
      this.hung.metres = -into;
      this.hung.at = `${at}, ${when}`;
    }
  }

  /** The canary's faults, each with whether it was seen: the `book` he holds a hand's breadth over his left hand, and
   *  the `stack`'s top one about his right hand's fingers; then his thumb held off the book he holds, as it goes over
   *  the stack and as a shelf has little of it. All are put back. */
  plant(s: Scholar, book: Mesh, stack: readonly Mesh[]): [string, boolean][] {
    const over = moved(book, book.position.clone().setY(book.position.y + 0.1), () => (
      -fingersInBook(s, book, 'left').into > HUNG_MOST
    ));
    const top = stack[stack.length - 1];
    const fingertip = fingerPoints(s).find(({ what }) => what === "right finger 2's tip")!.at;
    const about = moved(top, top.parent!.worldToLocal(fingertip.clone()), () => (
      fingersInBook(s, top, 'right').into > IN_STACK_MOST
    ));
    // (as far off his hands as it was over his left)
    const loose = moved(book, book.position.clone().setY(book.position.y + 0.1), () => !this.borneByHand(s, book));
    const held = this.borneByHand(s, book);
    return [
      ['the book off his left hand', over], ['his fingers in the stack', about],
      ['the book borne by nothing', loose && held],
    ];
  }

  line(): string {
    const { hung, inStack, loose, teeters } = this;
    return `a book on its way to or from a shelf at most ${mm(hung.metres)} mm off his left hand `
      + `(${this.frames} frames${hung.at && `, ${hung.at}`}), his fingers ${mm(inStack.metres)} mm into the stack's`
      + `${inStack.at && ` (${inStack.at})`}, a book over it ${mm(loose.metres)} mm on nothing`
      + `${loose.at && ` (${loose.at})`}, one half off a shelf ${teeters.seconds.toFixed(2)} s with no hand to it`
      + `${teeters.at && ` (${teeters.at})`}`;
  }

  problems(): string[] {
    const { hung, inStack, loose, teeters } = this;
    const problems: string[] = [];
    if (loose.metres > LOOSE_MOST) {
      problems.push(`a book went ${mm(
        loose.metres)} mm on nothing, his thumb not on its board and his left hand off it, `
        + `${loose.at} (at most ${mm(LOOSE_MOST)})`);
    }
    if (teeters.seconds > TEETERS_MOST) {
      problems.push(`a book stood half off its shelf for ${teeters.seconds.toFixed(2)} s with no hand to it, `
        + `${teeters.at} (at most ${TEETERS_MOST})`);
    }
    if (hung.metres > HUNG_MOST) {
      problems.push(`a book went on his right hand alone, his left ${mm(hung.metres)} mm off it, ${hung.at} `
        + `(at most ${mm(HUNG_MOST)})`);
    }
    if (inStack.metres > IN_STACK_MOST) {
      problems.push(`${mm(inStack.metres)} mm of ${inStack.at} in a book of the stack (at most ${mm(IN_STACK_MOST)})`);
    }
    return problems;
  }

  private readStack(s: Scholar, when: string, stack: readonly Mesh[]): void {
    for (const book of stack) {
      if (placeOf(book).distanceTo(wristOf(s)) > IN_REACH) continue;
      for (const side of ['left', 'right'] as const) {
        const { into, at } = fingersInBook(s, book, side);
        if (into <= this.inStack.metres) continue;
        this.inStack.metres = into;
        this.inStack.at = `${at}, ${when}`;
      }
    }
  }

  /** Whether a hand of his bears `book`: his right by its boards, or his left near under it. */
  private borneByHand(s: Scholar, book: Mesh): boolean {
    return thumbOnBoard(s, book) || -fingersInBook(s, book, 'left').into < HUNG_MOST;
  }

  /** How far `book` has gone, over the `stack`, on nothing. */
  private readLoose(
    s: Scholar, book: Mesh | null, when: string, standing: readonly Faces[], stack: readonly Mesh[],
  ): void {
    const went = book && this.was?.book === book ? placeOf(book).distanceTo(this.was.at) : 0;
    const borne = !book || !went || borneBelow(book, standing, stack) || this.borneByHand(s, book);
    this.looseFor = borne ? 0 : this.looseFor + went;
    if (this.looseFor <= this.loose.metres) return;
    this.loose.metres = this.looseFor;
    this.loose.at = when;
  }

  /** How long `book` has stood with less than `SHELF_HAS` of it on its shelf and no hand bearing it. */
  private readTeeters(s: Scholar, book: Mesh | null, when: string, dt: number, standing: readonly Faces[]): void {
    const falls = book && !this.borneByHand(s, book) && !shelfHas(book, standing);
    this.teetersFor = falls ? this.teetersFor + dt : 0;
    if (this.teetersFor <= this.teeters.seconds) return;
    this.teeters.seconds = this.teetersFor;
    this.teeters.at = when;
  }

  private onItsWay(book: Mesh, dt: number): boolean {
    if (this.was?.book !== book || dt <= 0) return false;
    const gone = placeOf(book).distanceTo(this.was.at) / dt;
    return gone > GOES || turnOf(book).angleTo(this.was.turn) / dt > TURNS;
  }
}

/** What `read` gives with `book` stood at `at` for it. The book is put back. */
function moved<T>(book: Mesh, at: Vec3, read: () => T): T {
  const was = book.position.clone();
  book.position.copy(at);
  book.updateWorldMatrix(true, false);
  try {
    return read();
  } finally {
    book.position.copy(was);
    book.updateWorldMatrix(true, false);
  }
}

const mm = (metres: number): string => (metres * 1000).toFixed(1);

function placeOf(node: Node): Vec3 {
  return node.getWorldPosition(new Vec3());
}

function turnOf(node: Node): Quat {
  return node.getWorldQuaternion(new Quat());
}

/** Whether a shelf has `SHELF_HAS` of the book's depth: it has some of it yet, the book that much further out by its
 *  spine. */
function shelfHas(book: Mesh, standing: readonly Faces[]): boolean {
  const out = new Vec3(0, 0, 1).applyQuaternion(book.quaternion);
  const further = book.position.clone().addScaledVector(out, book.scale.z * SHELF_HAS);
  return moved(book, further, () => borneBelow(book, standing, []));
}

/** Whether a shelf, a table or a book of the `stack` has the book's foot: let down a little, it's in it. The book is
 *  put back. */
function borneBelow(book: Mesh, standing: readonly Faces[], stack: readonly Mesh[]): boolean {
  book.position.y -= UNDER_IT;
  const { deep } = bookThrough(book, standing, stack);
  book.position.y += UNDER_IT;
  book.updateWorldMatrix(true, false);
  return deep > STANDS_ON;
}

function wristOf(s: Scholar): Vec3 {
  return placeOf(s.root.getObjectByName('scholar handR')!);
}
