// A great place's pieces and its folk drawn from as few triangles as the screen can show of them (Highwarden's, which
// is seen whole from its door): each mesh on a rung of the heroes' ladder (`entities/models/heroLadder.ts`), the same
// points under an index of fewer triangles, picked by how many of the screen's pixels the rung's error covers where
// the mesh stands. The rungs are made in the simplifier's worker as each is first wanted, a mesh drawn whole meanwhile,
// and share the whole mesh's points on the GPU, so a rung costs its index alone. By what the screen shows, never by how
// much there is. `--tune roomLadder.on=0` draws every triangle.
import { perfClock } from '../core/perfClock';
import { tunable } from '../core/tuning';
import { Attribute, Box3, Geometry, type InstancedMesh, type Material, Mat4, Mesh, type Node, type SkinnedMesh, Vec3 } from '../engine/api/index.ts';
import { farHandOver } from '../entities/models/farDetail';
import { HERO_LADDER, pieceRung, pixelsPerMetre, rungAt, rungSettled } from '../entities/models/heroLadder';
import { detailPending, tickDetail } from '../entities/models/shadowDetail';
import { G } from '../state';

/** `on`: 0 every triangle wherever he stands (for A/B). `least`: the fewest triangles of a mesh worth rungs. `hands`: how
 *  many rungs may be handed to the engine in a frame. `turns`: in how many frames every mesh is looked at once */
export const ROOM_LADDER = tunable('roomLadder', { on: 1, least: 300, hands: 2, turns: 4 });

/** how far off its own faces a set of copies' shape from afar is taken to lie (m), for when it's drawn: `userData.afar` of
 *  the shape, given by whoever made it (a rose of fewer petals) */
const AFAR_ERROR = 0.012;

/** how many meshes are looked at between two yields as the place is readied */
const FOUND_AT_ONCE = 150;

/** how far a body reaches from its root (m): he's as near as his nearest hand */
const BODY = 1.3;

/** A mesh on the ladder: its own geometry, those of its rungs made so far, the rung it's on, and its box in the world where
 *  it stands still. `points`: its points' version as it was found. */
interface Rungs {
  mesh: Mesh;
  whole: Geometry;
  /** by rung (none at 0): null where it gives up too few triangles there to be worth one */
  fewer: (Geometry | null | undefined)[];
  rung: number;
  /** cut by its picture: hair is drawn in longer steps, and leaves, no ribbons, whole */
  cards: boolean;
  still: Box3 | null;
  points: number;
}

/** each place's ladder, by its group */
const ladders = new Map<Node, RoomLadder>();
const _at = new Vec3();
const _one = new Box3();
const _copy = new Mat4();

/** Whether every mesh of the place `group` is on its rung for where the camera is, what's left of them moved on: a harness's,
 *  which draws no frame till it is (true where it has no ladder). */
export const ladderSettled = (group: Node | undefined): boolean => (group && ladders.get(group)?.settled()) ?? true;

/** The place `group` drawn whole again and its rungs let go, as the place is (nothing where it has no ladder). */
export const placeWhole = (group: Node): void => ladders.get(group)?.whole();

/** `whole`'s points under `index`. */
function under(whole: Geometry, index: Uint32Array): Geometry {
  const fewer = new Geometry();
  for (const [name, attribute] of Object.entries(whole.attributes)) fewer.setAttribute(name, attribute);
  fewer.setIndex(new Attribute(index, 1));
  fewer.boundingSphere = whole.boundingSphere;
  fewer.boundingBox = whole.boundingBox;
  fewer.name = whole.name;
  fewer.userData = { ...whole.userData, shared: true, caster: undefined };
  return fewer;
}

/** How far `eye` is from the nearest of a mesh: of its box where it stands still, of a body round its root, and of the
 *  ball round anything else that moves (m). */
function distanceTo({ mesh, still, whole }: Rungs, eye: Vec3): number {
  if (still) return still.distanceToPoint(eye);
  const skinned = (mesh as SkinnedMesh).isSkinnedMesh;
  const ball = skinned ? null : whole.boundingSphere;
  if (ball) _at.copy(ball.center);
  else _at.set(0, 0, 0);
  _at.applyMatrix4(mesh.matrixWorld);
  return Math.max(0, _at.distanceTo(eye) - (ball ? ball.radius : BODY));
}

/** A set of copies that has a shape for afar, and the box round them all. */
interface Copies { mesh: InstancedMesh; whole: Geometry; afar: Geometry; box: Box3 }

/** The box in the world round every copy of `mesh`. */
export function boxOfCopies(mesh: InstancedMesh, box = new Box3()): Box3 {
  box.makeEmpty();
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  for (let k = 0; k < mesh.count; k++) {
    mesh.getMatrixAt(k, _copy);
    box.union(_one.copy(mesh.geometry.boundingBox!).applyMatrix4(_copy.premultiply(mesh.matrixWorld)));
  }
  return box;
}

/** A set of copies drawn as its shape for afar where that's as good (and whole again a little nearer). */
function stepCopies({ mesh, whole, afar, box }: Copies, eye: Vec3): void {
  const off = pixelsPerMetre(box.distanceToPoint(eye)) * AFAR_ERROR;
  const now = mesh.geometry === afar;
  const far = !!ROOM_LADDER.on && off < HERO_LADDER.px * HERO_LADDER.hands * (now ? 1 : HERO_LADDER.down);
  if (far !== now) mesh.geometry = far ? afar : whole;
}

/** The ladder of what's under one place's group. */
export class RoomLadder {
  private meshes: Rungs[] = [];
  private copies: Copies[] = [];
  private found = false;
  private turn = 0;
  /** how many rungs it has handed to the engine */
  private handed = 0;

  constructor(private readonly group: Node) {
    ladders.set(group, this);
  }

  /** Some of the meshes under the group put on their rungs for where the camera is (a frame). */
  step(makeMs = Infinity): void {
    if (!G.camera || !G.renderer) return;
    // Include pending simplifications in the budget. A zero-budget arrival
    // can still select existing rungs without starting a worker batch.
    const until = Number.isFinite(makeMs) ? perfClock.now() + makeMs : Infinity;
    if (makeMs > 0 && detailPending()) tickDetail();
    if (!this.found) for (const _found of this.find()) { /* all of it now: what's under the bar takes it in turns */ }
    let hands = makeMs > 0 ? ROOM_LADDER.hands : 0;
    // A failed simplification costs time too, even when it uploads nothing.
    // Keep selecting existing rungs after the budget for new ones runs out.
    const eye = G.camera.position;
    this.turn = (this.turn + 1) % ROOM_LADDER.turns;
    for (let at = this.turn; at < this.copies.length; at += ROOM_LADDER.turns) stepCopies(this.copies[at], eye);
    for (let at = this.turn; at < this.meshes.length; at += ROOM_LADDER.turns) {
      const one = this.meshes[at];
      // Once the upload allowance is gone, an untouched mesh can only
      // draw its original geometry. Avoid resolving a moving body's world
      // matrix just to discover there is no alternative to select.
      if (!hands && !one.fewer.length) continue;
      const want = ROOM_LADDER.on ? rungAt(one.rung, distanceTo(one, eye), one.still ? 'hand' : 'own') : 0;
      if (want === 0 && one.rung === 0) continue;
      // (its points moved since it was found: a cloth's, a face's as it talks. It's drawn whole)
      const moved = one.whole.attributes.position.version !== one.points;
      hands -= this.draw(one, moved ? 0 : want, hands, until);
      if (hands && until !== Infinity && perfClock.now() >= until) hands = 0;
    }
  }

  /** Every mesh looked at once: whether each is on the rung it wants. A rung asked for in one turn can be made at the
   *  next one's start and be handed over a round later: asked only at the end, that read as settled. */
  settled(): boolean {
    const before = this.handed;
    let asked = false;
    for (let turn = 0; turn < ROOM_LADDER.turns; turn++) {
      this.step();
      asked ||= detailPending();
    }
    return !asked && this.handed === before;
  }

  /** Every mesh drawn whole again, its rungs let go: a place let go of lets go of what its meshes hold. */
  whole(): void {
    for (const { mesh, whole, fewer } of this.meshes) {
      if (fewer.includes(mesh.geometry)) mesh.geometry = whole;
      for (const geometry of fewer) geometry?.dispose();
    }
    for (const { mesh, whole, afar } of this.copies) {
      mesh.geometry = whole;
      afar.dispose();
    }
    this.meshes = [];
    this.copies = [];
    this.found = false;
  }

  /** The meshes worth rungs found, those known kept: asked for as the place is readied, once all of it is in, a few at a time
   *  (their boxes took 84 ms of the ward's first frame, 63 of the keep's). */
  *find(under: Node = this.group): Generator<void> {
    this.found = true;
    const known = new Set<Mesh>([...this.meshes, ...this.copies].map(({ mesh }) => mesh));
    under.updateMatrixWorld(true);
    // A company shares hand and uniform shapes. Their local bounds are identical,
    // but each placement still gets its own world box and distance choice.
    const measured = new Set<Geometry>();
    const stack = [under];
    let count = 0;
    while (stack.length) {
      const node = stack.pop()!;
      const mesh = node as Mesh;
      if (mesh.isMesh && !known.has(mesh)) this.take(mesh, measured);
      for (let i = node.children.length - 1; i >= 0; i--) stack.push(node.children[i]);
      // Include empty joints and groups in the slice. Listing both floors
      // synchronously before the first yield bypassed the walk's budget.
      if (++count % FOUND_AT_ONCE === 0) yield;
    }
  }

  /** `mesh` on the ladder, where it has triangles to spare. */
  private take(mesh: Mesh, measured: Set<Geometry>): void {
    if ((mesh as InstancedMesh).isInstancedMesh) {
      const { afar } = mesh.geometry.userData as { afar?: Geometry };
      if (!afar) return;
      this.copies.push({ mesh: mesh as InstancedMesh, whole: mesh.geometry, afar, box: boxOfCopies(mesh as InstancedMesh) });
      farHandOver.prepare?.([new Mesh(afar, mesh.material)]);
      return;
    }
    if (Array.isArray(mesh.material)) return;
    const { colorWrite, alphaTest } = mesh.material as Material;
    const { index, attributes } = mesh.geometry;
    // (a chess set has fewer of its own from across the room: chessFar.ts)
    if (mesh.geometry.userData.parts) return;
    if (colorWrite === false || !index || index.count / 3 < ROOM_LADDER.least) return;
    const still = mesh.name.includes(' still: ');
    const cards = alphaTest > 0;
    // Static merges measure their final positions as they pack them. Other recipes can
    // still have bounds from before a deformation, so keep measuring those on first use.
    if (!measured.has(mesh.geometry) && !(still && mesh.userData.mergedOf && mesh.geometry.boundingBox && mesh.geometry.boundingSphere)) {
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();
      measured.add(mesh.geometry);
    }
    this.meshes.push({
      mesh, whole: mesh.geometry, fewer: [], rung: 0, cards, points: attributes.position.version,
      still: still ? new Box3().copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld) : null,
    });
  }

  /** `one` drawn at `want`, or at the nearest finer rung that's made: how many rungs it handed to the engine. */
  private draw(one: Rungs, want: number, hands: number, until: number): number {
    // (its geometry swapped by what it belongs to, a hand's as it shuts: that's its own now)
    if (one.mesh.geometry !== one.whole && !one.fewer.includes(one.mesh.geometry)) {
      const whole = one.mesh.geometry;
      Object.assign(one, { whole, fewer: [], points: whole.attributes.position.version });
    }
    one.rung = want;
    let handed = 0;
    let shown = one.whole;
    for (let rung = want; rung > 0; rung--) {
      if (one.fewer[rung] === undefined && hands > 0 && (until === Infinity || perfClock.now() < until)) {
        handed = this.make(one, rung);
      }
      const fewer = one.fewer[rung];
      if (!fewer) continue;
      shown = fewer;
      break;
    }
    if (one.mesh.geometry !== shown) one.mesh.geometry = shown;
    return handed;
  }

  /** `one`'s geometry at `rung` made and handed to the engine, if its triangles have come: 1 where it was. That there are
   *  none to be had is kept too: leaves asked again for ribbons each frame took 12 ms of it. */
  private make(one: Rungs, rung: number): number {
    const index = pieceRung(one.whole, rung, one.cards);
    if (!index) {
      // Ribbon steps double with each rung. If even the longest run cannot
      // save enough triangles, no shorter run on the same cards can either.
      if (one.cards) {
        for (let i = 1; i <= rung; i++) one.fewer[i] ??= null;
      } else if (rungSettled(one.whole, rung)) one.fewer[rung] = null;
      return 0;
    }
    const fewer = under(one.whole, index);
    const standIn = new Mesh(fewer, one.mesh.material);
    standIn.name = `${one.mesh.name} afar`;
    farHandOver.prepare?.([standIn]);
    one.fewer[rung] = fewer;
    this.handed++;
    return 1;
  }
}
