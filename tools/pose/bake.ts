// A motion as the studio plays it read into tracks for the game (`src/entities/sitMotion.ts`): his arms, his back, his
// feet and each piece, frame by frame, then as few moments of each as keep to it.
import { Quat, Vec3, type Node } from '../../src/engine/api/index.ts';
import { trackOf, type BakedMotion, type BakedPiece, type Track } from '../../src/entities/bakedMotion.ts';
import { Actor, type Drawn, type Laid, type LaidPiece } from './actor.ts';
import { nearOf, stretchesHeld, takesOf } from './kept.ts';
import type { Motion, Point } from './motion.ts';
import { stepsCounted } from './tracks.ts';

const FRAMES = 60;
/** how near a track keeps to what was played: a turn's four numbers, a place (m), a share, an angle (degrees) */
const TURN = 0.004;
const PLACE = 0.002;
const SHARE = 0.015;
const DEGREES = 0.3;
const AT = [PLACE, PLACE, PLACE, TURN, TURN, TURN, TURN];
/** how long a piece takes to pass from his hand's keeping to the floor's or his back's (frames) */
const PASSES = 9;
/** what turns in a frame is spread over some frames either side (a normal curve's width, frames):
 *  an arm solved anew as a
 *  hold begins went 34° round at the wrist between two of them */
const SPREAD = 2.5;
/** how low a piece's foot is when it stands on the ground (m) */
const ON_GROUND = 0.012;

/** how far a piece's furthest corner or a hand and an elbow may go in a frame with him hurried (m), how far a piece may
 *  turn (radians), how much faster he ever goes, and how long he takes to slow to it (frames) */
const FLUNG = 0.1;
const ELBOW_FLUNG = 0.065;
const SPUN = 8 * Math.PI / 180;
const HURRY_MOST = 3;
const EASED = 8;

interface Place { at: Vec3; turn: Quat }

function placeOf(node: Node): Place {
  const place = { at: new Vec3(), turn: new Quat() };
  node.matrixWorld.decompose(place.at, place.turn, new Vec3());
  return place;
}

/** `place` as `outer` sees it. */
function seenFrom(outer: Place, { at, turn }: Place): Place {
  const back = outer.turn.clone().invert();
  return { at: at.clone().sub(outer.at).applyQuaternion(back), turn: back.multiply(turn) };
}

const numbersOf = ({ at, turn }: Place): number[] => [...at.toArray(), ...turn.toArray()];

/** Rows with every turn in them (four numbers from each of `from`) the nearer way round to the row before's. */
function aligned(rows: (number[] | null)[], from: number[]): (number[] | null)[] {
  let last: number[] | null = null;
  for (const row of rows) {
    if (!row) continue;
    for (const k of from) {
      const dot = last ? [0, 1, 2, 3].reduce((sum, i) => sum + row[k + i] * last![k + i], 0) : 1;
      if (dot < 0) for (let i = k; i < k + 4; i++) row[i] *= -1;
    }
    last = row;
  }
  return rows;
}

const places = (rows: (number[] | null)[]): Track => trackOf(aligned(rows, [3]), AT);

/** Rows with each made the mean of those round it, the nearest counting most, and every turn in them (four numbers from
 *  each of `from`) a turn again. His arm and what it holds are spread alike, so a hand turning on a still haft leaves
 *  it still. */
export function spread(rows: (number[] | null)[], from: number[]): (number[] | null)[] {
  aligned(rows, from);
  const reach = Math.ceil(SPREAD * 3);
  return rows.map((row, frame) => {
    if (!row) return null;
    const sum = row.map(() => 0);
    let whole = 0;
    for (let off = -reach; off <= reach; off++) {
      const near = rows[frame + off];
      // (as far one way as the other, so the first and the last frame stay as they are)
      if (!near || !rows[frame - off]) continue;
      const weight = Math.exp(-0.5 * (off / SPREAD) ** 2);
      whole += weight;
      near.forEach((value, k) => { sum[k] += value * weight; });
    }
    const mean = sum.map((value) => value / whole);
    for (const k of from) {
      const length = Math.hypot(...mean.slice(k, k + 4));
      for (let i = k; i < k + 4; i++) mean[i] /= length;
    }
    return mean;
  });
}

/** Places in his hand, spread as his arms are. */
const placesHeld = (rows: (number[] | null)[]): Track => places(spread(rows, [3]));

/** The longest stretch he's sat with nothing on its way (frames). */
export function restOf(motion: Motion): [number, number] {
  const sat = motion.sit!.filter(([, w]) => w === 1).map(([at]) => at);
  const [from, to] = [Math.min(...sat), Math.max(...sat)];
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const lists = [motion.armL, motion.armR, motion.back, motion.stance];
  const busy: [number, number][] = lists.flatMap((keys) => (keys ?? []).slice(1).flatMap(([at, value], k) => {
    const [was, before] = keys![k];
    return same(value, before) ? [] : [[was, at] as [number, number]];
  }));
  for (const keys of Object.values(motion.pieces ?? {})) {
    keys.forEach(([at], k) => { if (at > 0) busy.push([at - 0.25, at + takesOf(keys, motion.places, k)]); });
  }
  const edges = [from, ...busy.flat().filter((at) => at > from && at < to), to].sort((a, b) => a - b);
  let best: [number, number] = [from, from];
  edges.slice(1).forEach((end, k) => {
    const start = edges[k];
    const middle = (start + end) / 2;
    if (busy.some(([a, b]) => middle > a && middle < b)) return;
    if (end - start > best[1] - best[0]) best = [start, end];
  });
  if (best[1] - best[0] < 0.1) throw new Error('he never rests sat: nothing to hold him at till he gets up');
  return [Math.round(best[0] * FRAMES), Math.round(best[1] * FRAMES)];
}

/** How far what holds a piece has it each frame: 1 from where it does, coming to it over the frames before. */
function shareRows(does: boolean[]): number[] {
  return does.map((_, frame) => {
    let near = PASSES;
    for (let k = -PASSES; k <= PASSES; k++) if (does[frame + k]) near = Math.min(near, Math.abs(k));
    return 1 - near / PASSES;
  });
}

function bakePiece(motion: Motion, rows: Laid[], name: 'weapon' | 'offhand'): BakedPiece | undefined {
  const laid = rows.map(({ pieces }) => pieces[name]);
  if (!laid[0]) return undefined;
  const pieces = laid as LaidPiece[];
  const first = seenFrom(placeOfRow(pieces[0].drawn), placeOfRow(pieces[0].at));
  const keys = motion.pieces?.[name] ?? [];
  const held = stretchesHeld(keys, motion.places, motion.seconds);
  const gripped = (frame: number) => held.some(([from, to]) => frame >= from * FRAMES - 1 && frame <= to * FRAMES + 1);
  const on = pieces.map((_, frame) => nearOf(held, frame / FRAMES, 0.22));
  const onHim = (where: string) => !!motion.places[where]?.chest || !!motion.places[where]?.hook;
  const belt = keys.some(([, where]) => motion.places[where]?.hook);
  const carrier = (row: Laid) => placeOfRow(belt ? row.hips : row.chest);
  const chest = pieces.map(({ where }, frame) => onHim(where) && !gripped(frame));
  const lands = pieces.map(({ where, low }) => where !== 'hand' && !onHim(where) && low < ON_GROUND);
  const floor = pieces.map((_, frame) => !chest[frame] && (lands[frame] || !gripped(frame)));
  const [byFloor, byChest] = [shareRows(floor), shareRows(chest)];
  const inHand = (frame: number) => byFloor[frame] + byChest[frame] < 1 || on[frame] > 0;
  const stretches: [number, number][] = [];
  lands.forEach((does, frame) => {
    if (!does) return;
    const last = stretches.at(-1);
    if (last && last[1] === frame - 1) last[1] = frame;
    else stretches.push([frame, frame]);
  });
  const any = (share: number[]) => share.some((by) => by > 0);
  return {
    hand: placesHeld(pieces.map(({ drawn, at }, frame) => {
      return inHand(frame) ? numbersOf(seenFrom(first, seenFrom(placeOfRow(drawn), placeOfRow(at)))) : null;
    })),
    floor: any(byFloor) ? places(pieces.map(({ at }, k) => (byFloor[k] > 0 ? [...at] : null))) : undefined,
    chest: any(byChest) ? places(pieces.map(({ at }, k) => {
      return byChest[k] > 0 ? numbersOf(seenFrom(carrier(rows[k]), placeOfRow(at))) : null;
    })) : undefined,
    belt: belt ? beltOf(rows[0], name) : undefined,
    held: trackOf(byFloor.map((by, k) => [by, byChest[k], on[k]]), [SHARE, SHARE, SHARE]),
    leans: pieces.some(({ where }) => motion.places[where]?.leans) || undefined,
    lands: stretches,
  };
}

/** Where the hook `name` hangs in is on his hips, and how far up it from its grip the hook has it. */
function beltOf(row: Laid, name: 'weapon' | 'offhand'): BakedPiece['belt'] {
  const k = Object.keys(row.pieces).indexOf(name);
  const ring = seenFrom(placeOfRow(row.hips), placeOfRow(row.rings[k]!)).at;
  return { ring: ring.toArray().map((value) => Math.round(value * 1e4) / 1e4) as Point, at: row.hangs[k]! };
}

/** How many times faster than he was posed he can go at each frame, nothing he carries and no arm of his flung: hurried
 *  alike all through, a sword went over his shoulder at 12 m/s and his hand after it at 11. */
function hurryOf(rows: Laid[]): Track {
  const free = rows.map(({ pieces, onLeg, elbows }, frame) => {
    const before = rows[frame - 1];
    if (!before) return HURRY_MOST;
    // (each as a share of the most it may go)
    const goes = (['weapon', 'offhand'] as const).flatMap((name) => {
      const piece = pieces[name], was = before.pieces[name];
      if (!piece || !was) return [];
      const turned = placeOfRow(piece.at).turn.angleTo(placeOfRow(was.at).turn);
      return [turned / SPUN, ...piece.corners.map((corner, k) => corner.distanceTo(was.corners[k]) / FLUNG)];
    });
    for (const side of ['L', 'R'] as const) {
      goes.push(placeOfRow(onLeg[side].hand).at.distanceTo(placeOfRow(before.onLeg[side].hand).at) / FLUNG);
      goes.push(elbows[side].distanceTo(before.elbows[side]) / ELBOW_FLUNG);
    }
    return Math.max(1, Math.min(HURRY_MOST, 1 / Math.max(1e-6, ...goes)));
  });
  // (he slows before it and is let go after it, never from one frame to the next)
  const near = (frame: number) => free.slice(Math.max(0, frame - EASED), frame + EASED + 1);
  const least = free.map((_, frame) => Math.min(...near(frame)));
  const eased = least.map((_, frame) => {
    const round = least.slice(Math.max(0, frame - EASED), frame + EASED + 1);
    return round.reduce((sum, by) => sum + by, 0) / round.length;
  });
  return trackOf(eased.map((by) => [by]), [SHARE * 2]);
}

const placeOfRow = (row: number[]): Place => ({ at: new Vec3().fromArray(row), turn: new Quat().fromArray(row, 3) });

/** `motion` played whole and read into tracks, and where the studio drew it, frame by frame. */
export async function bake(motion: Motion, from: string, sum: string): Promise<{ baked: BakedMotion; drawn: Drawn[] }> {
  const actor = new Actor(motion);
  actor.solve();
  const rows: Laid[] = [];
  const drawn: Drawn[] = [];
  await actor.play(motion.seconds, 1, async () => {
    rows.push(actor.laidNow(placeOf));
    drawn.push(actor.whereDrawn());
  });
  actor.model.dispose();
  const sit = motion.sit!;
  const [up, down] = [sit.findIndex(([, w]) => w === 1), sit.findLastIndex(([, w]) => w === 1)];
  const frames = (...times: number[]) => times.map((at) => Math.round(at * FRAMES)) as [number, number];
  const turns = [0, 4, 8];
  const arm = (side: 'L' | 'R') => (
    trackOf(aligned(spread(rows.map(({ arms }) => arms[side]), turns), turns), Array(12).fill(TURN))
  );
  const fist = (side: 'L' | 'R') => trackOf(rows.map(({ fists }) => [fists[side]]), [SHARE]);
  const both = rows.some(({ onHaft }) => onHaft > 0);
  const left = both ? placesHeld(rows.map(({ onHaft, handL, pieces }) => {
    return onHaft > 0 ? numbersOf(seenFrom(placeOfRow(handL), placeOfRow(pieces.weapon!.at))) : null;
  })) : null;
  const onLeg = (side: 'L' | 'R') => {
    if (!rows.some((row) => row.onLeg[side].share > 0)) return undefined;
    return {
      hand: places(rows.map(({ onLeg: { [side]: { share, hand, thigh } } }) => {
        return share > 0 ? numbersOf(seenFrom(placeOfRow(hand), placeOfRow(thigh))) : null;
      })),
      on: trackOf(rows.map((row) => [row.onLeg[side].share]), [SHARE]),
    };
  };
  const baked: BakedMotion = {
    from, sum,
    frames: rows.length - 1,
    rests: restOf(motion),
    goes: { down: frames(sit[up - 1][0], sit[up][0]), up: frames(sit[down][0], sit[down + 1][0]) },
    hurry: hurryOf(rows),
    sat: trackOf(rows.map(({ sat }) => [sat]), [0.002]),
    back: motion.back && trackOf(rows.map(({ back }) => back), Array(3).fill(DEGREES)),
    stance: motion.stance && trackOf(stepsCounted(rows.map(({ stance }) => stance)),
      [PLACE, PLACE, DEGREES, PLACE, DEGREES, 0.02]),
    arms: { L: arm('L'), R: arm('R') },
    fists: { L: fist('L'), R: fist('R') },
    both: left ? { hand: left, on: trackOf(rows.map(({ onHaft }) => [onHaft]), [SHARE]) } : undefined,
    onLegs: { L: onLeg('L'), R: onLeg('R') },
    pieces: { weapon: bakePiece(motion, rows, 'weapon'), offhand: bakePiece(motion, rows, 'offhand') },
  };
  return { baked, drawn };
}
