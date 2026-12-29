// Whether Brother Hollis minds what his hands do (#1799): with a hero come close beside him as he lays a book on his
// stack, his face stays on the book. He glanced up as he let it down, and laid it there looking away from it.
import { Maths, Quat, Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import type { Scholar } from '../../../src/entities/models/scholar';
import type { Rounds } from '../../../src/world/scholarRounds';

/** the beat the hero stands by him in */
const MINDED = 'laying a book on a stack';
/** how far to either side of the book his face may turn (deg) */
const OFF_BOOK_MOST = 25;
/** how long he has to look down at it from his way there, as he comes to the stack (frames) */
const LOOKS_DOWN = 30;
/** how far from him the hero is once he has walked off, to be sent away (m), and how long he's given (frames): sent
 *  away the moment the book was down, his look at the hero followed them across the room as he walked */
const WALKED_OFF = 3;
const LEAVES_WITHIN = 600;

/** Watches his face through the beat, the hero stood beside him for it by `stand` and sent off by `leave`. */
export class MindsWatch {
  private off = 0;
  private offAt = 0;
  private frames = 0;
  private stood = '';
  private since = 0;

  constructor(
    private readonly s: Scholar,
    private readonly rounds: Rounds,
    private readonly stand: () => Promise<string>,
    private readonly leave: () => void,
  ) {}

  /** A frame of him. */
  async frame(): Promise<void> {
    if (this.rounds.doing !== MINDED) {
      if (!this.stood) return;
      this.since++;
      if (this.since < LEAVES_WITHIN && heroOff(this.s) < WALKED_OFF) return;
      this.leave();
      this.stood = '';
      return;
    }
    this.frames++;
    if (this.frames === 1) this.stood = await this.stand();
    const book = this.rounds.carried;
    const off = book ? faceOff(this.s, book.getWorldPosition(new Vec3())) : 0;
    if (this.frames < LOOKS_DOWN || off <= this.off) return;
    this.off = off;
    this.offAt = this.frames;
  }

  /** What was read, in words. */
  line(): string {
    return `a hero stood by him as he laid a book on his stack (${this.frames} frames): his face at most `
      + `${this.off.toFixed(0)} degrees to the side of the book`;
  }

  problems(): string[] {
    if (!this.frames) return ['rounds: no hero stood by him as he laid a book (nothing measured)'];
    if (!this.lookedAway) return [];
    return [`rounds: his face turned ${this.off.toFixed(0)} degrees aside from the book he was laying down `
      + `${(this.offAt / 60).toFixed(2)} s into it (at most ${OFF_BOOK_MOST})`];
  }

  /** whether his face left the book */
  get lookedAway(): boolean {
    return this.off > OFF_BOOK_MOST;
  }
}

/** How far the hero is from him, over the floor (m). */
function heroOff(s: Scholar): number {
  return s.root.getWorldPosition(new Vec3()).sub(G.player.pos).setY(0).length();
}

/** How far his face is turned to a side of `at` (the world's), in degrees: how far down he looks isn't in it, as the
 *  book goes from his chest to the stack. By how far to its own side his head has it: read over the floor, a book
 *  nearly under his chin was 57 degrees aside of him with his eyes on it. */
function faceOff(s: Scholar, at: Vec3): number {
  const head = s.root.getObjectByName('scholar head')!;
  s.root.updateMatrixWorld(true);
  const aside = new Vec3(1, 0, 0).applyQuaternion(head.getWorldQuaternion(new Quat()));
  const way = at.sub(head.getWorldPosition(new Vec3())).normalize();
  return Maths.radToDeg(Math.asin(Math.min(1, Math.abs(way.dot(aside)))));
}
