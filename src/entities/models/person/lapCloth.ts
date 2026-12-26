// What a man of a body of his own wears over his lap, as points where they were last drawn: read under a hand he lays on
// his thigh, so it lies on the cloth, not in it.
import { type Bone, Mat4 } from '../../../engine/api/index.ts';
import type { GrownBody } from './growing';

/** how far apart the points are, and how far behind his hips' middle they reach (his own metres) */
const APART = 0.02, BEHIND = 0.06;
/** the points' squares, counted from this far below nothing, and how many a side */
const SQUARES = { from: Math.ceil(1 / APART), side: 1024 };
const squareOf = (along: number): number => Math.floor(along / APART) + SQUARES.from;
/** what of him is no cloth over his lap: his arms, held before him */
const ARM = /^(arm|forearm|hand|finger)/;

export class LapCloth {
  /** each point (three numbers), and the four bones that move it with their shares */
  private readonly at: Float32Array;
  private readonly moved: Uint16Array;
  private readonly shares: Float32Array;
  /** the bones that move any of them, each with where it was as he was made (none for the cloth's cells), and what each
   *  does to a point now, sixteen numbers a bone */
  private readonly movers: { bone: number; bind: Mat4 | null }[];
  private readonly now: Float32Array;
  /** each point where it was last drawn, three numbers each (his root's frame, m) */
  readonly drawn: Float32Array;

  /** `cells`: how many of `bones` after his joints' hang (their points are kept where the cloth was made). */
  constructor(body: GrownBody, private readonly bones: readonly Bone[], inverses: readonly Mat4[], cells: number) {
    const { names, rest, parts } = body, up = (name: string): number => rest[3 * names.indexOf(name) + 1];
    const middle = rest[3 * names.indexOf('hips') + 2], [low, high] = [up('shin.L'), up('hips') + 0.05];
    const others = new Set(names.flatMap((name, joint) => (ARM.test(name) ? [joint] : [])));
    const kept = new Set<number>(), at: number[] = [], moved: number[] = [], shares: number[] = [];
    for (const { mesh: { positions }, joints, weights } of parts) {
      for (let vertex = 0; vertex < positions.length / 3; vertex++) {
        // (told by its height first: he's hundreds of thousands of them)
        const y = positions[3 * vertex + 1];
        if (y < low || y > high) continue;
        const x = positions[3 * vertex], z = positions[3 * vertex + 2];
        if (z < middle - BEHIND) continue;
        const square = (squareOf(x) * SQUARES.side + squareOf(y)) * SQUARES.side + squareOf(z);
        if (kept.has(square)) continue;
        const four = [0, 1, 2, 3].map((k) => 4 * vertex + k);
        if (four.some((k) => weights[k] > 0 && (joints[k] >= names.length + cells || others.has(joints[k])))) continue;
        kept.add(square);
        at.push(x, y, z);
        moved.push(...four.map((k) => joints[k]));
        shares.push(...four.map((k) => weights[k]));
      }
    }
    const used = [...new Set(moved.filter((_, k) => shares[k] > 0))];
    this.movers = used.map((bone) => ({ bone, bind: inverses[bone] ?? null }));
    this.at = Float32Array.from(at);
    this.moved = Uint16Array.from(moved, (bone) => Math.max(0, used.indexOf(bone)));
    this.shares = Float32Array.from(shares);
    this.now = new Float32Array(16 * used.length);
    this.drawn = new Float32Array(at.length);
  }

  /** `drawn` read again, him `size` times his own metres: a tenth of a millisecond, each frame he gets up or sits. */
  read(size: number): Float32Array {
    const { at, moved, shares, now, drawn } = this;
    for (const [mover, { bone, bind }] of this.movers.entries()) {
      const { position, quaternion, scale } = this.bones[bone];
      into.compose(position, quaternion, scale);
      if (bind) into.multiply(bind);
      into.toArray(now, 16 * mover);
    }
    for (let point = 0; point < at.length; point += 3) {
      const x = at[point], y = at[point + 1], z = at[point + 2];
      let toX = 0, toY = 0, toZ = 0;
      for (let k = (point / 3) * 4, end = k + 4; k < end; k++) {
        const share = shares[k], m = 16 * moved[k];
        if (!share) continue;
        toX += share * (now[m] * x + now[m + 4] * y + now[m + 8] * z + now[m + 12]);
        toY += share * (now[m + 1] * x + now[m + 5] * y + now[m + 9] * z + now[m + 13]);
        toZ += share * (now[m + 2] * x + now[m + 6] * y + now[m + 10] * z + now[m + 14]);
      }
      drawn[point] = toX * size;
      drawn[point + 1] = toY * size;
      drawn[point + 2] = toZ * size;
    }
    return drawn;
  }
}

const into = new Mat4();
