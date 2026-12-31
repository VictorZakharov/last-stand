// Brother Hollis's arms at a shut book (#1799): how deep his left hand is in it, and how fast each hand and each elbow
// goes. His right hand alone was read against a shut book, so his left passed while it sank up through the pages of one
// he laid on his stack; and nothing read how fast an arm moves, so it passed while it flapped down to his side in a
// fifth of a second as he shelved one. Both were found by a reviewer of the clips.
import { Mesh, Vec3 } from './sceneApi.ts';
import type { Scholar } from '../../../src/entities/models/scholar';
import { fingersInBook } from './bookHold';

/** how deep his left hand may be in a shut book it bears or steadies (m) */
const BEARS_INTO_MOST = 0.006;
/** how fast a hand of his and an elbow may go about him at a book (m/s): an old man's care */
const HAND_FASTEST = 1.5;
const ELBOW_FASTEST = 1.1;
/** how long a stretch a speed is read over (s): one frame's is a twitch of the arm's solving */
const OVER = 0.1;

/** What one beat showed of his arms, each at its worst. */
interface BeatArms {
  /** how deep his left hand was in the book (m), and which of its fingers */
  into: number;
  intoAt: string;
  /** each stretch his left hand was too deep in it for: from when to when in the beat (s), and how deep at most (m) */
  sunk: { from: number; to: number; most: number; where: string }[];
  /** how fast a hand and an elbow went (m/s), whose, and when in the beat (s) */
  hand: number;
  handAt: string;
  handWhen: number;
  elbow: number;
  elbowAt: string;
  elbowWhen: number;
}

/** Where a joint was, each frame of the last stretch, and when. */
type Trail = { at: Vec3; time: number }[];

const JOINTS = [
  { name: 'scholar handL', kind: 'hand', side: 'left' },
  { name: 'scholar handR', kind: 'hand', side: 'right' },
  { name: 'scholar elbowL', kind: 'elbow', side: 'left' },
  { name: 'scholar elbowR', kind: 'elbow', side: 'right' },
] as const;

/** Reads his arms a frame at a time, the worst of each beat kept. */
export class ArmsWatch {
  readonly beats = new Map<string, BeatArms>();
  private trails: Trail[] = JOINTS.map(() => []);
  private time = 0;
  /** the beat he's at, and when it began */
  private now = { doing: '', since: 0 };

  /** A frame of him, `dt` long (s), at the beat `doing` (null: not at a book), the shut `book` in his hands or none. */
  read(s: Scholar, doing: string | null, book: Mesh | null, dt: number): void {
    this.time += dt;
    if (!doing) {
      this.skipped();
      return;
    }
    if (doing !== this.now.doing) this.now = { doing, since: this.time };
    const beat = this.beatOf(doing);
    this.readSpeeds(s, beat);
    if (book) this.readDepth(s, beat, book);
  }

  private readDepth(s: Scholar, beat: BeatArms, book: Mesh): void {
    const { into, at, where } = fingersInBook(s, book, 'left');
    if (into > beat.into) {
      beat.into = into;
      beat.intoAt = at;
    }
    if (into <= BEARS_INTO_MOST) return;
    const time = this.time - this.now.since;
    let stretch = beat.sunk.at(-1);
    if (!stretch || time < stretch.from || time - stretch.to > OVER) {
      stretch = { from: time, to: time, most: 0, where: '' };
      beat.sunk.push(stretch);
    }
    stretch.to = time;
    if (into <= stretch.most) return;
    stretch.most = into;
    stretch.where = `${at} at ${where.toArray().map((share) => share.toFixed(2)).join(' ')}`;
  }

  /** How long he has been at the beat he is at (s). */
  since(): number {
    return this.time - this.now.since;
  }

  /** Frames stepped unread: his speeds are read again from here. */
  skipped(): void {
    this.trails = JOINTS.map(() => []);
  }

  /** The canaries: the book at his left hand's farthest fingertip, and an elbow a forearm's length on in a tenth of a
   *  second. The book is left where it's put. */
  plant(s: Scholar, book: Mesh): [string, boolean][] {
    const tip = s.hands[0].f[1].j[2].getWorldPosition(new Vec3());
    book.position.copy(book.parent!.worldToLocal(tip));
    book.updateWorldMatrix(true, false);
    const sunk = fingersInBook(s, book, 'left').into > BEARS_INTO_MOST;
    const flapped = fastest([{ at: new Vec3(), time: 0 }, { at: new Vec3(0, 0.26, 0), time: OVER }]) > ELBOW_FASTEST;
    return [['his left hand in the book', sunk], ['his elbow flapped', flapped]];
  }

  private beatOf(doing: string): BeatArms {
    let beat = this.beats.get(doing);
    if (!beat) {
      beat = { into: 0, intoAt: '', sunk: [], hand: 0, handAt: '', handWhen: 0, elbow: 0, elbowAt: '', elbowWhen: 0 };
      this.beats.set(doing, beat);
    }
    return beat;
  }

  /** How fast each hand and elbow goes about him: in his root's frame, so his walk and his turning aren't in it. */
  private readSpeeds(s: Scholar, beat: BeatArms): void {
    JOINTS.forEach(({ name, kind, side }, k) => {
      const at = s.root.worldToLocal(s.root.getObjectByName(name)!.getWorldPosition(new Vec3()));
      const trail = this.trails[k];
      trail.push({ at, time: this.time });
      while (trail.length > 2 && this.time - trail[1].time >= OVER) trail.shift();
      const speed = fastest(trail);
      if (speed <= beat[kind]) return;
      beat[kind] = speed;
      beat[`${kind}At`] = side;
      beat[`${kind}When`] = this.time - this.now.since;
    });
  }
}

/** How fast it went from a trail's first place to its last (m/s); nothing till the trail is a stretch long. */
function fastest(trail: Trail): number {
  const [first, last] = [trail[0], trail[trail.length - 1]];
  const took = last.time - first.time;
  return took < OVER * 0.9 ? 0 : first.at.distanceTo(last.at) / took;
}

/** The beat worst in `what`, and its reading. */
function worst(arms: ArmsWatch, what: 'into' | 'hand' | 'elbow'): { doing: string; value: number; at: string } {
  let most = { doing: '', value: 0, at: '' };
  for (const [doing, beat] of arms.beats) {
    if (beat[what] > most.value) most = { doing, value: beat[what], at: beat[`${what}At`] };
  }
  return most;
}

/** What a round showed of his arms, in words. */
export function armsLine(arms: ArmsWatch): string {
  const [into, hand, elbow] = [worst(arms, 'into'), worst(arms, 'hand'), worst(arms, 'elbow')];
  return `his left hand ${(into.value * 1000).toFixed(1)} mm into it (${into.at}, ${into.doing}), `
    + `a hand going ${hand.value.toFixed(2)} m/s at most (his ${hand.at}, ${hand.doing}), `
    + `an elbow ${elbow.value.toFixed(2)} m/s (his ${elbow.at}, ${elbow.doing})`;
}

/** A stretch his left hand was too deep in a book for, in words: when in the beat, how deep and where on it. */
function sunkFor({ from, to, most, where }: BeatArms['sunk'][number]): string {
  return `${from.toFixed(2)} to ${to.toFixed(2)} s, ${(most * 1000).toFixed(1)} mm (${where})`;
}

/** What's wrong with them: each beat past a limit, said by itself. */
export function armsProblems(arms: ArmsWatch): string[] {
  const problems: string[] = [];
  for (const [doing, beat] of arms.beats) {
    if (beat.into > BEARS_INTO_MOST) {
      problems.push(`his ${beat.intoAt} ${(beat.into * 1000).toFixed(1)} mm into the shut book, ${doing} `
        + `(at most ${BEARS_INTO_MOST * 1000}): ${beat.sunk.map(sunkFor).join(', ')}`);
    }
    if (beat.hand > HAND_FASTEST) {
      problems.push(`his ${beat.handAt} hand went ${beat.hand.toFixed(2)} m/s ${beat.handWhen.toFixed(2)} s into `
        + `${doing} (at most ${HAND_FASTEST})`);
    }
    if (beat.elbow > ELBOW_FASTEST) {
      problems.push(`his ${beat.elbowAt} elbow went ${beat.elbow.toFixed(2)} m/s ${beat.elbowWhen.toFixed(2)} s into `
        + `${doing} (at most ${ELBOW_FASTEST})`);
    }
  }
  return problems;
}
