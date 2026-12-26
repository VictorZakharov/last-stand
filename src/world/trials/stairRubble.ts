// The fallen stone at the sunken stair's foot floated out of the way as the ruins wake (round 25, Kenneth: the rocks
// on the way "disappear", "very underwhelming"). Round 25 had each piece hang by the stair's side walls, bobbing, near
// the door; round 26 (Kenneth, his picture of the door with red arrows: the rocks should drift "left, up-right and
// right, out of the whole door area", the doorway and the stair clear, and "nothing floats unintentionally"): each
// piece lifts off the landing, rises over the walls, drifts out over them to the left, to the right, or up onto the
// hill behind the door on its right, and comes down to rest on what's there (the ground, the hill's boulders, a
// piece laid before it), in a ripple out from the door, the nearest first. Where each comes to rest is worked out
// once: across the stair as it's built (`layAside`: its spot in one of the three `PLOTS`, clear of the pieces laid
// before), then set down onto what the ruins built round it (`settleAside`, from places/ruins.ts once they're whole).
// Each frame sets each piece from one share (`moveAside`), so a skip or a reload puts it where it rests at once.
// `lab ruinswake` holds every piece out of the stair and resting by the end, its flight over the walls, its turns
// under the stone's cap and its steps smooth.
import { boundsOf, Box3, Euler, Quat, Vec3, type Mesh, type Node } from '../../engine/api/index.ts';
import { STAIR } from '../../data/sunkenTrials';
import { mulberry } from '../../util';
import { gapUnder, settleOntoSteps, solidsIn } from './settle';

/** Where the pieces come to rest, in the stair's frame (x across, -z down it from its top step's edge, the back
 *  wall's inner face at -5.98): a plot left of the stair past its west wall, one right past its east wall, and one up
 *  behind the door on its right, on the hill's boulders (each x0, x1, z0, z1, m: clear of the shrine's corner, the
 *  west gate pillar, the colonnade and the palisade). */
const PLOTS = {
  left: [-3.95, -2.75, -6.2, -2.6],
  right: [2.75, 4.1, -4.75, -1.3],
  behind: [0.25, 3.2, -8.4, -7.2],
} as const satisfies Record<string, readonly [number, number, number, number]>;
/** Which plot each piece goes to, in the order they leave (out from the door): the three in turn. */
const PLOT_TURNS: readonly (keyof typeof PLOTS)[] = ['behind', 'left', 'right'];

export const ASIDE = {
  /** the most of the walls' top over the ground (m: the parapet's tallest courses), and how far a piece clears it */
  wallTop: 1.26, clear: 0.3,
  /** the same over the gable and the Wardens, for the pieces that go behind the door */
  gableTop: 3.2,
  /** each piece's share of the rubble's span, the rest the ripple's spread from the first to the last */
  each: 0.7,
  /** the flight's parts, as shares of a piece's own: risen by `risen`, drifted out from `out` to `outBy`, and come down
   *  from `down` */
  risen: 0.45, out: 0.28, outBy: 0.85, down: 0.68,
  /** how far apart two pieces rest (m, past their reaches), the steps a plot is tried in (m), and the most a piece
   *  turns about its upright on the way (rad: at its fastest some 0.6 rad a second over its flight, under the stone's
   *  cap of a turn in 3 s, `STONE_TURN`) */
  apart: 0.08, step: 0.18, turn: 0.9,
} as const;

/** `lab ruinswake --canary vanish`: the rubble hidden as it was, at once, where it should float aside */
export const ASIDE_CANARY = { vanish: false };

/** A piece of the rubble: where it lay and where it rests (its place and turn in the stair's frame), when its flight
 *  begins (a share of the rubble's span), how high it flies (m, the stair's frame) and which plot it's laid in. */
export interface RubblePiece {
  mesh: Mesh;
  from: { at: Vec3; turn: Euler };
  to: { at: Vec3; turn: Euler };
  starts: number;
  top: number;
  plot: keyof typeof PLOTS;
}

/** The floor's height at `z` down the stair (the stair's frame, -z down it from its top step's edge): the landing,
 *  or the tread there (as the rubble was laid on it). */
export function floorAt(z: number): number {
  if (z < -STAIR.steps * STAIR.tread) return -STAIR.steps * STAIR.rise;
  const along = Math.min(STAIR.steps - 1, Math.max(0, Math.floor(-z / STAIR.tread)));
  return -(along + 1) * STAIR.rise;
}

/** A piece's reach from its middle along each axis of the stair's frame as turned `turn`: its least and most. */
function reachTurned(mesh: Mesh, turn: Euler): { min: Vec3; max: Vec3 } {
  const p = mesh.geometry.attributes.position, q = new Quat().setFromEuler(turn), v = new Vec3();
  const min = new Vec3(Infinity, Infinity, Infinity), max = new Vec3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).multiply(mesh.scale).applyQuaternion(q);
    min.min(v);
    max.max(v);
  }
  return { min, max };
}

/** A piece laid on the ground: its middle across (x, z) and how far it reaches round it (m). */
interface Laid { x: number; z: number; round: number }

/** The first spot in `plot`, tried in rows from its stair end out, where a piece reaching `round` m rests clear of
 *  `laid`; or the plot's middle where none is. */
function spotIn(plot: readonly [number, number, number, number], round: number, laid: readonly Laid[],
  rng: () => number): { x: number; z: number } {
  const [x0, x1, z0, z1] = plot;
  const near = Math.abs(x0) < Math.abs(x1) ? x0 : x1, far = near === x0 ? x1 : x0, way = Math.sign(far - near);
  for (let across = 0; across <= Math.abs(far - near) + 1e-6; across += ASIDE.step) {
    for (let along = z1; along >= z0 - 1e-6; along -= ASIDE.step) {
      const x = near + way * (across + round) + (rng() - 0.5) * 0.06, z = along - round + (rng() - 0.5) * 0.06;
      if (x < Math.min(x0, x1) - 1e-6 || x > Math.max(x0, x1) + 1e-6 || z < z0) continue;
      if (laid.every((other) => Math.hypot(other.x - x, other.z - z) >= other.round + round + ASIDE.apart)) {
        return { x, z };
      }
    }
  }
  return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
}

/** Where every piece of `rubble` comes to rest, from where it lies (its place and turn now), the door's back at
 *  `back` (the stair's frame): its height on level ground till `settleAside` sets it down on what's there. */
export function layAside(rubble: Node, back: number): RubblePiece[] {
  const meshes = rubble.children as Mesh[], rng = mulberry(2607);
  // (the ripple: out from the door, the nearest piece first)
  const byNear = [...meshes].sort((a, b) => a.position.distanceTo(new Vec3(0, a.position.y, back))
    - b.position.distanceTo(new Vec3(0, b.position.y, back)));
  const laid: Record<keyof typeof PLOTS, Laid[]> = { left: [], right: [], behind: [] };
  const pieces = new Map<Mesh, RubblePiece>();
  byNear.forEach((mesh, rank) => {
    const plot = PLOT_TURNS[rank % PLOT_TURNS.length];
    // (turned about its upright as it flies, either way, and laid as it lay: its tilt kept, so it rests as rubble does)
    const turn = new Euler(mesh.rotation.x, mesh.rotation.y + (rng() - 0.5) * 2 * ASIDE.turn, mesh.rotation.z);
    const reach = reachTurned(mesh, turn);
    const round = Math.max(reach.max.x - reach.min.x, reach.max.z - reach.min.z) / 2;
    const spot = spotIn(PLOTS[plot], round, laid[plot], rng);
    laid[plot].push({ x: spot.x, z: spot.z, round });
    const top = (plot === 'behind' ? ASIDE.gableTop : ASIDE.wallTop) + ASIDE.clear - reach.min.y;
    pieces.set(mesh, {
      mesh, plot, top,
      starts: byNear.length > 1 ? (rank / (byNear.length - 1)) * (1 - ASIDE.each) : 0,
      from: { at: mesh.position.clone(), turn: mesh.rotation.clone() },
      to: { at: new Vec3(spot.x, -reach.min.y, spot.z), turn },
    });
  });
  return meshes.map((mesh) => pieces.get(mesh) as RubblePiece);
}

/** Each piece of `pieces` set down where it rests onto what's under it in `place` (the ground, the hill's boulders,
 *  a piece laid before it), the pieces not laid yet and `leave`'s left out; then put back where it lies. The stair's
 *  node stands level, so a gap in the world is a gap in its frame. */
export function* settleAsideSteps(pieces: readonly RubblePiece[], place: Node, leave: ReadonlySet<Node>): Generator<void, void, undefined> {
  const meshes = pieces.map((piece) => piece.mesh);
  // (as it lies on the landing first: laid by a guess at its size, a piece hung 24 cm over the one under it)
  const lying = new Box3().makeEmpty();
  for (const mesh of meshes) lying.union(boundsOf(mesh));
  lying.min.y -= 1;
  yield* settleOntoSteps(meshes, solidsIn(place, lying, new Set<Node>([...meshes, ...leave])));
  for (const piece of pieces) piece.from.at.copy(piece.mesh.position);
  // Collect static ground candidates once over the union box of all resting spots instead of traversing the whole
  // village scene once per rubble piece.
  const union = new Box3();
  for (const piece of pieces) {
    const { mesh, to } = piece;
    mesh.position.copy(to.at);
    mesh.rotation.copy(to.turn);
    mesh.updateMatrix();
    mesh.updateWorldMatrix(true, false);
    const area = boundsOf(mesh);
    area.min.y -= 2;
    union.union(area);
  }
  const grounds = solidsIn(place, union, new Set<Node>([...meshes, ...leave]));
  for (const piece of pieces) {
    const { mesh, to } = piece;
    mesh.position.copy(to.at);
    mesh.rotation.copy(to.turn);
    mesh.updateMatrix();
    mesh.updateWorldMatrix(true, false);
    const gap = gapUnder(mesh, grounds);
    if (gap !== null) to.at.y -= gap;
    mesh.position.y = to.at.y;
    mesh.updateMatrix();
    mesh.updateWorldMatrix(true, false);
    // (laid there, for the piece laid next)
    grounds.push(mesh);
    yield;
  }
  for (const piece of pieces) {
    piece.mesh.position.copy(piece.from.at);
    piece.mesh.rotation.copy(piece.from.turn);
    piece.mesh.updateMatrix();
  }
}

export function settleAside(pieces: readonly RubblePiece[], place: Node, leave: ReadonlySet<Node>): void {
  for (const _ of settleAsideSteps(pieces, place, leave)) { /* run synchronously */ }
}

/** Eased in and out, 0 to 1. */
const eased = (k: number): number => k * k * (3 - 2 * k);
/** `k`'s share of the way from `a` to `b`, held to 0 and 1. */
const shareOf = (k: number, a: number, b: number): number => Math.max(0, Math.min(1, (k - a) / (b - a)));

/** How far along its flight a piece is at the rubble's share `share` (0 lying, 1 resting aside). */
export const flightOf = (piece: RubblePiece, share: number): number =>
  Math.max(0, Math.min(1, (share - piece.starts) / ASIDE.each));

/** Where a piece is `k` of its flight along (0 lying, 1 resting), into `at`: it rises first, drifts out over the
 *  walls at its height, then comes down onto its rest. */
export function flightAt(piece: RubblePiece, k: number, at: Vec3): Vec3 {
  const { from, to, top } = piece;
  const out = eased(shareOf(k, ASIDE.out, ASIDE.outBy));
  at.set(from.at.x + (to.at.x - from.at.x) * out, 0, from.at.z + (to.at.z - from.at.z) * out);
  const y = k < ASIDE.down
    ? from.at.y + (top - from.at.y) * eased(shareOf(k, 0, ASIDE.risen))
    : top + (to.at.y - top) * eased(shareOf(k, ASIDE.down, 1));
  at.y = y;
  return at;
}

/** Every piece set for the rubble's share `share` (0 lying, 1 aside). */
export function moveAside(pieces: RubblePiece[], share: number): void {
  for (const piece of pieces) {
    const { mesh, from, to } = piece;
    if (ASIDE_CANARY.vanish) {
      mesh.visible = share <= 0;
      mesh.updateMatrix();
      continue;
    }
    mesh.visible = true;
    const k = flightOf(piece, share), along = eased(k);
    flightAt(piece, k, mesh.position);
    mesh.rotation.set(
      from.turn.x + (to.turn.x - from.turn.x) * along,
      from.turn.y + (to.turn.y - from.turn.y) * along,
      from.turn.z + (to.turn.z - from.turn.z) * along,
    );
    // (a moving part's matrix made as it's placed: the village freezes what it builds)
    mesh.updateMatrix();
  }
}
