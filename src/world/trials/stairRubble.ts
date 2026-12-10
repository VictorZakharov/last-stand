// The fallen stone at the sunken stair's foot floated aside as the ruins wake (round 25, Kenneth: the rocks on the
// way "disappear", "very underwhelming"). It shook, lifted 45 cm and went, burst to dust in a frame. Now each piece
// lifts off the landing and drifts sideways to the stair's side walls with a gentle sway, turning a little, and
// hangs there at the walls' edge, bobbing slowly, the way down the middle to the door clear: in a ripple out from
// the door, the nearest first, each taking `ASIDE.each` of the rubble's span. Where each hangs is worked out once
// as it's built (`layAside`: its size as turned, by the wall on its own side, in rows up the wall), and each frame
// sets it from one share (`moveAside`), so a skip or a reload sets it where it hangs at once. `lab ruinswake` holds
// every piece out of the way and out of the walls by the end, and its turns under the stone's cap.
import { Euler, Quat, Vec3, type Mesh, type Node } from '../../engine/api/index.ts';
import { STAIR } from '../../data/trials';
import { TAU } from '../../util';

/** the way kept clear down the stair's middle (its half width, m: the door's is 0.95), how far a piece hangs off its
 *  side wall (m), the rows up the wall a piece hangs in (m over the floor under it), and how far apart along it */
export const ASIDE = {
  way: 0.72, offWall: 0.05, rows: [0.25, 1.05, 1.85], along: 0.12,
  /** each piece's share of the rubble's span, the rest the ripple's spread from the first to the last */
  each: 0.6,
  /** how high its flight arcs over the straight way (m), its sway across it (m) and its tilt (rad) */
  arc: 0.35, sway: 0.06, tilt: 0.12,
  /** how far it turns about its upright on the way (rad: at its fastest some 0.6 rad a second over the stair's 2.6 s
   *  span, under the stone's cap of a turn in 3 s, `STONE_TURN`) */
  turn: 0.55,
  /** hanging: its bob (m) and how long one takes (s) */
  bob: 0.025, bobFor: 5.5,
} as const;

/** `lab ruinswake --canary vanish`: the rubble hidden as it was, at once, where it should float aside */
export const ASIDE_CANARY = { vanish: false };

/** A piece of the rubble: where it lay and where it hangs (its place and turn in the stair's frame), when its flight
 *  begins (a share of the rubble's span) and which way round it turns. */
export interface RubblePiece {
  mesh: Mesh;
  from: { at: Vec3; turn: Euler };
  to: { at: Vec3; turn: Euler };
  starts: number;
  way: 1 | -1;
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

/** Where every piece of `rubble` hangs once aside, from where it lies (its place and turn now), the door's back at
 *  `back` (the stair's frame). */
export function layAside(rubble: Node, back: number): RubblePiece[] {
  const meshes = rubble.children as Mesh[];
  const sizeOf = (mesh: Mesh): number => {
    const { min, max } = reachTurned(mesh, mesh.rotation);
    return (max.x - min.x) * (max.z - min.z);
  };
  // (the largest laid first, each by the wall on its own side unless that side holds more; a row each in turn)
  const order = [...meshes].sort((a, b) => sizeOf(b) - sizeOf(a));
  const count = { [-1]: 0, [1]: 0 } as Record<number, number>;
  const cursor = new Map<string, number>();
  const pieces = new Map<Mesh, RubblePiece>();
  for (const mesh of order) {
    let side: 1 | -1 = mesh.position.x < 0 ? -1 : 1;
    if (count[side] > count[-side]) side = -side as 1 | -1;
    const row = count[side] % ASIDE.rows.length;
    count[side]++;
    // (turned about its upright by up to `ASIDE.turn` either way, whichever leaves it narrowest across the stair,
    // so the largest keep out of the way)
    let turn = mesh.rotation.clone(), reach = reachTurned(mesh, turn);
    for (let step = -TURN_TRIES; step <= TURN_TRIES; step++) {
      const tried = new Euler(mesh.rotation.x, mesh.rotation.y + (ASIDE.turn * step) / TURN_TRIES, mesh.rotation.z);
      const read = reachTurned(mesh, tried);
      if (read.max.x - read.min.x < reach.max.x - reach.min.x - 0.005) {
        turn = tried;
        reach = read;
      }
    }
    const way: 1 | -1 = turn.y >= mesh.rotation.y ? 1 : -1;
    const key = `${side} ${row}`, from = cursor.get(key) ?? back + ASIDE.offWall;
    const z = from - reach.min.z;
    cursor.set(key, z + reach.max.z + ASIDE.along);
    // (its outer side off its wall by `offWall`)
    const x = side > 0 ? STAIR.half - ASIDE.offWall - reach.max.x : -STAIR.half + ASIDE.offWall - reach.min.x;
    const floor = Math.max(floorAt(z + reach.min.z), floorAt(z + reach.max.z));
    const y = floor + ASIDE.rows[row] - reach.min.y;
    pieces.set(mesh, {
      mesh, way, starts: 0,
      from: { at: mesh.position.clone(), turn: mesh.rotation.clone() },
      to: { at: new Vec3(x, y, z), turn },
    });
  }
  // (the ripple: out from the door, the nearest piece first)
  const byNear = [...pieces.values()].sort((a, b) => a.from.at.distanceTo(new Vec3(0, a.from.at.y, back))
    - b.from.at.distanceTo(new Vec3(0, b.from.at.y, back)));
  byNear.forEach((piece, rank) => {
    piece.starts = byNear.length > 1 ? (rank / (byNear.length - 1)) * (1 - ASIDE.each) : 0;
  });
  return meshes.map((mesh) => pieces.get(mesh) as RubblePiece);
}

/** the turns tried either way about a piece's upright as it's laid aside */
const TURN_TRIES = 5;

/** Eased in and out, 0 to 1. */
const eased = (k: number): number => k * k * (3 - 2 * k);

/** How far along its flight a piece is at the rubble's share `share` (0 lying, 1 hung aside). */
export const flightOf = (piece: RubblePiece, share: number): number =>
  Math.max(0, Math.min(1, (share - piece.starts) / ASIDE.each));

/** Every piece set for the rubble's share `share` (0 lying, 1 aside), `t` the game's clock (s) for its bob. */
export function moveAside(pieces: RubblePiece[], share: number, t: number): void {
  for (const [n, piece] of pieces.entries()) {
    const { mesh, from, to } = piece;
    if (ASIDE_CANARY.vanish) {
      mesh.visible = share <= 0;
      mesh.updateMatrix();
      continue;
    }
    mesh.visible = true;
    const k = flightOf(piece, share), along = eased(k), up = Math.sin(Math.PI * along);
    mesh.position.copy(from.at).lerp(to.at, along);
    // (its bob eased in with its flight, so it settles into it with no kick)
    mesh.position.y += ASIDE.arc * up + ASIDE.bob * along * Math.sin((t / ASIDE.bobFor) * TAU + n * 1.7);
    mesh.position.z += ASIDE.sway * up * Math.sin(along * TAU);
    const tilt = ASIDE.tilt * up * Math.sin(along * TAU * 0.75 + n);
    mesh.rotation.set(
      from.turn.x + (to.turn.x - from.turn.x) * along + tilt,
      from.turn.y + (to.turn.y - from.turn.y) * along,
      from.turn.z + (to.turn.z - from.turn.z) * along + tilt * 0.6,
    );
    // (a moving part's matrix made as it's placed: the village freezes what it builds)
    mesh.updateMatrix();
  }
}
