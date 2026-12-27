// A baked motion played by the game's own player (`src/entities/sitMotion.ts`) beside the studio's, on the seat it was
// posed on: how far apart they ever are. Then on lower and higher seats and with the other weapons of its kind, where
// the studio has nothing to say: how far his hand is off what it's kept on, and how deep each piece goes into him.
import { Quat, Vec3, type Node } from '../../src/engine/api/index.ts';
import type { BakedMotion } from '../../src/entities/bakedMotion.ts';
import { SitMotion } from '../../src/entities/sitMotion.ts';
import { readTrack } from '../../src/entities/bakedMotion.ts';
import { buildModel } from '../../src/entities/models/index.ts';
import type { AnimState, Gear, SitState } from '../../src/types.ts';
import { gearOf, type Drawn, type PlaceNow, GROUND, HIP_OVER, SEATED_FOOT, SETTLES } from './actor.ts';
import { bodyShape } from '../../src/entities/models/anatomy.ts';
import type { Motion } from './motion.ts';
import { depthInBody, depthInSeat, pointsOver } from './touch.ts';

const STEP = 1 / 60;
/** how far the two may be apart: a piece's grip or a hand (cm: he sways and breathes at another moment of each), and
 *  a piece's turn (degrees); read once he's a moment into it (s), as the studio's own begins from its last run's end */
const APART = 4;
const TURNED = 5;
const BEGUN = 0.4;
/** how deep a piece may go into him or the seat past what it did as posed (cm) */
const DEEPER = 3;

/** One prop as observed in a baked pose. */
export interface SeenPiece { at: Vec3; turn: Quat; body: number; part: string; seat: number; low: number }
/** Body landmarks and props for comparison with the live pose. */
export interface Seen { hands: Vec3[]; pieces: SeenPiece[]; chest: PlaceNow; hips: PlaceNow }

function placeNow(node: Node): PlaceNow {
  const place = { at: new Vec3(), turn: new Quat() };
  node.matrixWorld.decompose(place.at, place.turn, new Vec3());
  return place;
}

/** The motion's hero played by the game's player, on a seat `top` high, holding what `gear` says. */
function playBaked(
  motion: Motion, baked: BakedMotion, top: number, gear: Gear, each: (seen: Seen, t: number) => void,
): void {
  const model = buildModel(motion.hero);
  model.root.scale.setScalar(1);
  model.setGear?.(gear);
  let clock = 1;
  const animate = (sit: SitState | null, puts?: AnimState['puts']) => {
    clock += STEP;
    model.animate({ t: clock, dt: STEP, phase: 0, move: 0, action: null, hit: 0, dead: -1, nocked: 0, sit, puts });
  };
  const lies = motion.seat!.kind === 'ground';
  const foot = lies ? GROUND.foot : SEATED_FOOT;
  // (where he'll stand: set there as it begins, his feet were still behind him and he crouched after them)
  model.root.position.z = foot;
  for (let t = 0; t < SETTLES; t += STEP) animate(null);
  const player = new SitMotion();
  const held = model.stows!();
  const points = held.map(({ node }) => pointsOver(node));
  const joints = model.joints!, hands = model.hands!;
  player.begin(baked, joints, hands, held);
  model.setGear?.({ ...gear, weapon: null, twoHanded: false, shield: false, offWeapon: null });
  const seat = { ...motion.seat!, top };
  const shape = bodyShape(joints, { L: hands.L.vis, R: hands.R.vis });
  for (let frame = 0; frame <= baked.frames; frame++) {
    player.restore();
    const [w] = readTrack(baked.sat, 1, frame, []);
    model.root.position.z = foot * (1 - w);
    model.root.updateMatrixWorld(true);
    const sit = w > 0 ? { w, before: 1, after: 0, hip: lies ? GROUND.hip : top + HIP_OVER, foot } : null;
    const place = { floor: 0, ahead: foot * (1 - w), feet: foot, top, behind: 0, edge: edgeOf(motion) };
    animate(sit, player.poses(joints, hands, frame * STEP, place, STEP));
    model.root.updateMatrixWorld(true);
    const at = (node: Node) => new Vec3().setFromMatrixPosition(node.matrixWorld);
    each({
      hands: [at(hands.L.vis), at(hands.R.vis)],
      chest: placeNow(joints.chest),
      hips: placeNow(joints.hips),
      pieces: held.map(({ node }, k) => {
        const world = points[k].map((point) => point.clone().applyMatrix4(node.matrixWorld));
        const { part, depth } = depthInBody(world, joints, shape);
        const turn = new Quat();
        node.matrixWorld.decompose(new Vec3(), turn, new Vec3());
        const low = Math.min(...world.map(({ y }) => y));
        return { at: at(node), turn, body: depth * 100, part, seat: depthInSeat(world, seat) * 100, low: low * 100 };
      }),
    }, frame * STEP);
  }
  model.dispose();
}

/** The weapons a motion's own stands for. */
const ALIKE: Record<string, string[]> = {
  Axe: ['Sword', 'Mace'],
  Longbow: [
    'Hunting Bow', 'Recurve Bow', 'Hornback Bow', 'Ironbound Flatbow', 'Thornglass Bow', 'Bronzerib Recurve',
    'Gloamgold Bow',
  ],
  Staff: ['Rod', 'Spire', 'Wand'],
};
/** The weapons a motion onto his belt stands for: those that hang as its own does. */
const HUNG_ALIKE: Record<string, string[]> = { Axe: ['Mace'], Wand: ['Scepter'] };
/** Whether `motion` hangs his weapons on his belt. */
const onHisBelt = ({ places }: Motion): boolean => Object.values(places).some(({ hook }) => hook);
/** the lowest and the highest seat, stool and bed (m) */
const TOPS = [0.45, 0.95];
const STOOLS = [0.47, 0.66];
const BEDS = [0.5, 0.64];
/** How far ahead of his hips a bed's edge is; none on a log. */
const edgeOf = ({ seat }: Motion): number | undefined => (seat!.depth === undefined ? undefined : seat!.depth / 2);

/** What's wrong with `baked`, a line each, and how near it is. */
export async function checkBaked(
  motion: Motion, baked: BakedMotion, studio: Drawn[], others = true, told = false,
): Promise<string[]> {
  const lines: string[] = [];
  const top = motion.seat!.top ?? 0;
  const worst = { hand: 0, handAt: 0, piece: 0, pieceAt: 0, turn: 0, turnAt: 0 };
  const posed: Seen[] = [];
  playBaked(motion, baked, top, gearOf(motion, true), (seen, t) => {
    const was = studio[posed.length];
    posed.push(seen);
    if (t < BEGUN) return;
    const { carriers, handsBy } = carriedBy(baked, t / STEP);
    seen.hands.forEach((hand, k) => {
      const off = asCarried(hand, handsBy[k], seen, was).distanceTo(was.hands[k]) * 100;
      if (off > worst.hand) Object.assign(worst, { hand: off, handAt: t });
    });
    seen.pieces.forEach(({ at, turn }, k) => {
      const off = asCarried(at, carriers[k], seen, was).distanceTo(was.pieces[k].at) * 100;
      if (off > worst.piece) Object.assign(worst, { piece: off, pieceAt: t });
      const turned = swayed(carriers[k], seen, was).multiply(turn).angleTo(was.pieces[k].turn) * 180 / Math.PI;
      if (turned > worst.turn) Object.assign(worst, { turn: turned, turnAt: t });
    });
  });
  if (told) lines.push(...tellFrames(posed, studio, [worst.handAt, worst.pieceAt]));
  const look = worst.hand > APART || worst.piece > APART || worst.turn > TURNED ? 'LOOK: ' : '';
  lines.push(`  ${look}from the studio's: a hand ${worst.hand.toFixed(1)} cm at ${worst.handAt.toFixed(2)} s, `
    + `a piece ${worst.piece.toFixed(1)} cm at ${worst.pieceAt.toFixed(2)} s,`
      + ` ${worst.turn.toFixed(1)}° at ${worst.turnAt.toFixed(2)} s`);
  const { rests: [from, to] } = baked;
  // (what hangs on him goes up and down with his breath)
  const { carriers } = carriedBy(baked, from);
  const moved = posed[to].pieces.map(({ at }, k) => (
    asCarried(at, carriers[k], posed[to], posed[from]).distanceTo(posed[from].pieces[k].at) * 100));
  if (Math.max(...moved, 0) > 1)
    lines.push(`  LOOK: a piece ${Math.max(...moved).toFixed(1)} cm from where it was, over his rest`);
  const ways: [string, number, Gear][] = [];
  if (!others) return lines;
  const belted = onHisBelt(motion);
  const tops = belted ? STOOLS : edgeOf(motion) ? BEDS : TOPS;
  if (motion.seat!.kind !== 'ground') {
    for (const each of tops) ways.push([`on a seat ${each} m high`, each, gearOf(motion, true)]);
  }
  const alike = belted ? HUNG_ALIKE : ALIKE;
  for (const each of alike[motion.weapon ?? ''] ?? []) {
    ways.push([`with a ${each}`, top, gearOf({ ...motion, weapon: each }, true)]);
  }
  if (belted) for (const each of alike[motion.offWeapon ?? ''] ?? []) {
    ways.push([`with a ${each} in his left hand`, top, gearOf({ ...motion, offWeapon: each }, true)]);
  }
  for (const [how, high, gear] of ways) lines.push(...against(posed, motion, baked, how, high, gear));
  return lines;
}

/** What a thing goes along with: it stands on the ground, or his chest or his hips carry it. */
type Carrier = 'ground' | 'chest' | 'hips';
type Body = Record<'chest' | 'hips', PlaceNow>;

/** What each of his pieces is carried by at `frame`, and each of his hands. */
function carriedBy(baked: BakedMotion, frame: number): { carriers: Carrier[]; handsBy: Carrier[] } {
  const handsBy: Carrier[] = ['chest', 'chest'];
  const names = (['weapon', 'offhand'] as const).filter((name) => baked.pieces[name]);
  const carriers = names.map((name): Carrier => {
    const { held, belt } = baked.pieces[name]!;
    const [onFloor, onHim, gripped] = readTrack(held, 3, frame, []);
    const by = onFloor > 0.5 ? 'ground' : belt && onHim > 0.5 ? 'hips' : 'chest';
    if (gripped > 0.5) handsBy[name === 'offhand' ? 0 : 1] = by;
    return by;
  });
  return { carriers, handsBy };
}

/** How the studio's chest or hips are turned from these: his idle sways him by the clock, 5 cm otherwise at the chest
 *  and 9 at the hips as he rises, 6 degrees tilted, and what they carry with them. */
const swayed = (by: Carrier, seen: Body, studio: Body): Quat => (
  by === 'ground' ? new Quat() : studio[by].turn.clone().multiply(seen[by].turn.clone().invert()));

/** `at` as it would be with him swayed as he is in the studio. */
function asCarried(at: Vec3, by: Carrier, seen: Body, studio: Body): Vec3 {
  if (by === 'ground') return at;
  return at.clone().sub(seen[by].at).applyQuaternion(swayed(by, seen, studio)).add(studio[by].at);
}

/** What goes deeper into him, the seat or the ground played otherwise than as `posed`. */
function against(posed: Seen[], motion: Motion, baked: BakedMotion, how: string, top: number, gear: Gear): string[] {
  const found: Record<string, { more: number; at: number }> = {};
  let frame = 0;
  playBaked(motion, baked, top, gear, ({ pieces }, t) => {
    const was = posed[frame++];
    pieces.forEach((piece, k) => {
      const name = k ? 'the other piece' : 'the piece';
      const into: [string, number, number][] = [
        [`his ${piece.part}`, piece.body, was.pieces[k].body], ['the seat', piece.seat, was.pieces[k].seat],
        ['the ground', -piece.low, Math.max(0, -was.pieces[k].low)],
      ];
      for (const [what, depth, before] of into) {
        const more = depth - Math.max(0, before);
        const worst = found[`${name} ${what}`];
        if (depth > DEEPER && more > DEEPER && more > (worst?.more ?? 0))
          found[`${name} ${what}`] = { more: depth, at: t };
      }
    });
  });
  return Object.entries(found).map(([what, { more, at }]) => (
    `  LOOK: ${how}: ${what.replace(/piece /, 'piece in ')} ${more.toFixed(0)} cm at ${at.toFixed(2)} s`));
}

/** how often each frame is told, and how near the worst every one is (frames) */
const TOLD_EVERY = 15;
const TOLD_ROUND = 6;

/** `tellApart` four times a second, and every frame round the worst ones (s) with how far each hand went in it. */
function tellFrames(posed: Seen[], studio: Drawn[], worst: number[]): string[] {
  return posed.flatMap((seen, frame) => {
    const near = worst.some((at) => Math.abs(at / STEP - frame) <= TOLD_ROUND);
    if (!near && frame % TOLD_EVERY) return [];
    const line = tellApart(seen, studio[frame], frame * STEP);
    if (!near || !frame) return [line];
    const went = (hands: Vec3[], before: Vec3[]) => (
      hands.map((hand, k) => (hand.distanceTo(before[k]) * 100).toFixed(1)).join(' '));
    return [`${line}  went ${went(seen.hands, posed[frame - 1].hands)}, the studio's `
      + went(studio[frame].hands, studio[frame - 1].hands)];
  });
}

/** How far each hand and piece is from the studio's at `t`, for one who looks for why (cm). */
function tellApart(seen: Seen, was: { hands: Vec3[]; pieces: { at: Vec3 }[] }, t: number): string {
  const off = (a: Vec3, b: Vec3) => a.clone().sub(b).multiplyScalar(100)
    .toArray().map((v) => v.toFixed(1).padStart(6)).join('');
  const hands = seen.hands.map((hand, k) => `${'LR'[k]}${off(hand, was.hands[k])}`);
  const pieces = seen.pieces.map(({ at }, k) => `${k}${off(at, was.pieces[k].at)}`);
  return `    ${t.toFixed(2)} ${[...hands, ...pieces].join('  ')}`;
}
