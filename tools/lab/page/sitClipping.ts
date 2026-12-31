// What a hero carries cutting into him or into his shield as he sits (tools/lab `sit`), read from the surfaces drawn.
// From the owner's picture of an axe laid over his lap: its blade stood in his knee and boot and cut the shield's rim,
// "this is messed up to me, clipping through", where every measure passed: `WeaponBody` reads a mesh's corners against
// thin capsules round the bones, and an axe's blade is one flat face with corners at its rim alone. Here each piece's
// surface is read as points a centimetre apart, against the triangles his body and boots are drawn with.
import { hangsOn, ofArm, swings } from './grownBones';
import { DynamicDrawUsage, Line3, Mesh, Node, Ray, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import type { Seat } from '../../../src/world/seats';
import { depthInSeat } from './weaponSeat';

/** how far apart the points read on a piece's surface are (m) */
const SPACING = 0.012;
/** and on a shield's, broad and blunt (m) */
const SHIELD_SPACING = 0.03;
/** how deep a point may lie in him before it counts (m): cloth and leather give that much under a weight */
const SINKS = 0.012;
/** and in what he sits on (m: a log's top is read as a level one, which
 * its round sides fall away from; a mace's flanges
 *  lean 3.3 cm into it for two frames) */
const SEAT_GIVES = 0.035;
/** how many of a piece's points one is read of against the seat */
const SEAT_EVERY = 6;
/** and in the shield, which gives nothing (m) */
const CUTS = 0.004;
/** a surface further than this from a point isn't the one it went through (m) */
const NEAR = 0.09;
/** the shield's plate in its own frame: its rim's radius, and its back and face */
const PLATE = { radius: 0.34, back: -0.015, face: 0.03 };

/** A piece of what he carries: its name and its surface's points, each in its mesh's own frame. */
interface Piece {
  name: string;
  root: Node;
  parts: { mesh: Mesh; points: Vec3[] }[];
  /** every part's points in the world, as they're read each frame */
  placed: Vec3[];
}

/** Where a piece went deepest into one thing. */
interface Cut {
  /** how far the piece was held out of his legs then (m), where it is (`sitOffLegs.ts`) */
  out?: number;
  piece: string;
  into: string;
  depth: number;
  at: string;
  frames: number;
}

const _a = new Vec3(), _b = new Vec3(), _c = new Vec3();

/** Points no more than `spacing` (m) apart over a mesh's triangles, in its
 * own frame (`scale`: its size in the world). */
function surfacePoints(mesh: Mesh, scale: number, spacing: number): Vec3[] {
  const { position } = mesh.geometry.attributes;
  const { index } = mesh.geometry;
  const corners = index ? index.count : position.count;
  const cornerAt = (i: number, out: Vec3) => out.fromBufferAttribute(position, index ? index.getX(i) : i);
  const found = new Map<string, Vec3>();
  for (let i = 0; i < corners; i += 3) {
    cornerAt(i, _a);
    cornerAt(i + 1, _b);
    cornerAt(i + 2, _c);
    const longest = Math.max(_a.distanceTo(_b), _b.distanceTo(_c), _c.distanceTo(_a)) * scale;
    const steps = Math.max(1, Math.ceil(longest / spacing));
    for (let u = 0; u <= steps; u++) {
      for (let v = 0; v <= steps - u; v++) {
        const point = _a.clone().multiplyScalar(1 - (u + v) / steps);
        point.addScaledVector(_b, u / steps).addScaledVector(_c, v / steps);
        const cell = [point.x, point.y, point.z].map((n) => Math.round((n * scale) / (spacing * 0.7))).join();
        if (!found.has(cell)) found.set(cell, point);
      }
    }
  }
  return [...found.values()];
}

/** Whether `node` is under `parent`, or is it. */
function isUnder(node: Node, parent: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (at === parent) return true;
  return false;
}

/** Whether nothing over a mesh hides it. */
function inSight(mesh: Node): boolean {
  for (let node: Node | null = mesh; node; node = node.parent) {
    if (!node.visible) return false;
  }
  return true;
}

/** The rigid meshes shown under `root`. */
function shownMeshes(root: Node): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverseVisible((object) => {
    const mesh = object as Mesh & { isSkinnedMesh?: boolean };
    if (mesh.isMesh && !mesh.isSkinnedMesh && mesh.geometry?.attributes.position) meshes.push(mesh);
  });
  return meshes;
}

/** Every mesh of his body and boots shown, skinned ones too, but his arms and cloth that hangs (its own measures'). */
function bodyMeshes(root: Node, apart: Node[]): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverseVisible((object) => {
    const mesh = object as Mesh;
    const position = mesh.isMesh ? mesh.geometry?.attributes.position : undefined;
    if (!position || position.usage === DynamicDrawUsage || apart.some((node) => isUnder(mesh, node))) return;
    meshes.push(mesh);
  });
  return meshes;
}

/** The triangles of `mesh` in the world that come within `NEAR` of the box from `low` to `high`, nine numbers each, but
 *  a grown body's coat's skirts and his arms: cloth that hangs and what holds it, as are left out of `bodyMeshes`. */
function trianglesNear(mesh: Mesh, low: Vec3, high: Vec3): number[] {
  const { position } = mesh.geometry.attributes;
  const { index } = mesh.geometry;
  const world = new Float64Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    mesh.getVertexPosition(i, _a).applyMatrix4(mesh.matrixWorld).toArray(world as unknown as number[], i * 3);
  }
  const near: number[] = [];
  const least = low.toArray(), most = high.toArray();
  const corners = index ? index.count : position.count;
  for (let i = 0; i < corners; i += 3) {
    const [p, q, r] = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k) * 3);
    const apart = [0, 1, 2].some((axis) => (
      Math.min(world[p + axis], world[q + axis], world[r + axis]) > most[axis] + NEAR
      || Math.max(world[p + axis], world[q + axis], world[r + axis]) < least[axis] - NEAR));
    const held = () => [p, q, r].map((corner) => hangsOn(mesh, corner / 3))
      .some((bone) => swings(bone) || ofArm(bone));
    if (apart || held()) continue;
    for (const corner of [p, q, r]) near.push(world[corner], world[corner + 1], world[corner + 2]);
  }
  return near;
}

const _ab = new Vec3(), _ac = new Vec3(), _normal = new Vec3(), _on = new Vec3(), _to = new Vec3();

/** The point of the triangle a, b, c nearest `p` (Ericson, Real-Time Collision Detection, 5.1.5), into `_on`. */
function nearestOn(p: Vec3, a: Vec3, b: Vec3, c: Vec3): Vec3 {
  _ab.subVectors(b, a);
  _ac.subVectors(c, a);
  _to.subVectors(p, a);
  const d1 = _ab.dot(_to), d2 = _ac.dot(_to);
  if (d1 <= 0 && d2 <= 0) return _on.copy(a);
  _to.subVectors(p, b);
  const d3 = _ab.dot(_to), d4 = _ac.dot(_to);
  if (d3 >= 0 && d4 <= d3) return _on.copy(b);
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return _on.copy(a).addScaledVector(_ab, d1 / (d1 - d3));
  _to.subVectors(p, c);
  const d5 = _ab.dot(_to), d6 = _ac.dot(_to);
  if (d6 >= 0 && d5 <= d6) return _on.copy(c);
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return _on.copy(a).addScaledVector(_ac, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    return _on.copy(b).addScaledVector(_to.subVectors(c, b), (d4 - d3) / (d4 - d3 + d5 - d6));
  }
  const whole = 1 / (va + vb + vc);
  return _on.copy(a).addScaledVector(_ab, vb * whole).addScaledVector(_ac, vc * whole);
}

const _hit = new Vec3();
/** How deep `p` lies behind the nearest of `triangles` (m), 0 before it or far from all, and where it's no nearer the
 *  `bone` than they are, and has them over it: by a cuff's rim or a hem a place outside lies behind the side turned in
 *  (a string 10 cm off his boot, and one along his coat's side, in full view from there). */
function depthBehind(p: Vec3, triangles: number[], bone: Line3): number {
  let nearest = NEAR, facing = 0;
  for (let i = 0; i < triangles.length; i += 9) {
    _a.fromArray(triangles, i);
    _b.fromArray(triangles, i + 3);
    _c.fromArray(triangles, i + 6);
    const on = nearestOn(p, _a, _b, _c);
    const away = on.distanceTo(p);
    if (away > nearest + 1e-6) continue;
    _normal.crossVectors(_ab.subVectors(_b, _a), _ac.subVectors(_c, _a)).normalize();
    const side = _normal.dot(_to.subVectors(p, on)) / Math.max(away, 1e-9);
    // (at an edge two triangles are as near: the one it stands most squarely to says which side)
    if (away > nearest - 1e-6 && Math.abs(side) <= Math.abs(facing)) continue;
    nearest = away;
    facing = side;
    _hit.copy(on);
  }
  const offBone = (at: Vec3): number => bone.closestPointToPoint(at, true, _to).distanceTo(at);
  if (facing >= 0 || offBone(p) >= offBone(_hit)) return 0;
  bone.closestPointToPoint(p, true, _to);
  const out = new Ray(p.clone(), p.clone().sub(_to).normalize());
  for (let i = 0; i < triangles.length; i += 9) {
    const corners = [
      _a.fromArray(triangles, i),
      _b.fromArray(triangles, i + 3),
      _c.fromArray(triangles, i + 6),
    ] as const;
    if (out.intersectTriangle(...corners, false, _to)) return nearest;
  }
  return 0;
}

/** How far `p` is from the shield's plate (m, the shield's frame), less than 0 inside it. */
function roomToPlate(p: Vec3): number {
  const over = Math.max(PLATE.back - p.z, p.z - PLATE.face), out = Math.hypot(p.x, p.y) - PLATE.radius;
  return over > 0 && out > 0 ? Math.hypot(over, out) : Math.max(over, out);
}

/** a part of a leg: its bone's two ends, and how far from the bone its surface may lie (m) */
interface Leg {
  part: string;
  ends: () => [Vec3, Vec3];
  within: number;
}

/** how far from a leg's bone its boots and trousers reach (m) */
const LEG_WITHIN = 0.17;

/** The parts of his legs, for a point in them to be named by. */
function legsOf(j: Lab['joints']): Leg[] {
  const at = (node: Node, y = 0, z = 0) => node.localToWorld(new Vec3(0, y, z));
  return (['L', 'R'] as const).flatMap((side) => {
    const which = side === 'L' ? 'left' : 'right';
    const [thigh, knee, ankle] = [j[`thigh${side}`], j[`knee${side}`], j[`ankle${side}`]];
    return [
      {
        part: `his ${which} foot`,
        ends: (): [Vec3, Vec3] => [at(ankle, -0.035, -0.04), at(ankle, -0.035, 0.15)],
        within: LEG_WITHIN,
      },
      { part: `his ${which} shin`, ends: (): [Vec3, Vec3] => [at(knee), at(ankle)], within: LEG_WITHIN },
      { part: `his ${which} thigh`, ends: (): [Vec3, Vec3] => [at(thigh), at(knee)], within: LEG_WITHIN },
    ];
  });
}

/** What he carries against him and against his shield, over a sit. */
export class SitClipping {
  private pieces: Piece[] | null = null;
  private body: Mesh[] = [];
  private legs: Leg[] = [];
  private shield: Node | null = null;
  private readonly cuts = new Map<string, Cut>();
  private readonly shown = new Map<string, number>();
  /** the least room between each piece and his shield's plate, and where (m; less than 0: in it) */
  private readonly room = new Map<string, { least: number; at: string }>();

  /** `seat`: what he sits on, read too (none by a fire, or for the canary) */
  constructor(private readonly seat?: Seat) {}

  /** Reads this frame. Returns the worst cut if it's a centimetre deeper than any said before (to picture it). */
  observe(lab: Lab, frame: string): string {
    this.pieces ??= this.find(lab);
    lab.model.root.updateMatrixWorld(true);
    let said = '';
    for (const piece of this.pieces) {
      let at = 0;
      for (const { mesh, points: own } of piece.parts) {
        // (an arrow off its string since is still read where it was: 14 cm into the log)
        if (!inSight(mesh)) continue;
        for (const point of own) piece.placed[at++].copy(point).applyMatrix4(mesh.matrixWorld);
      }
      const points = piece.placed.slice(0, at);
      for (const [into, depth] of [...this.intoBody(points), ...this.intoShield(piece, points, frame),
        ...this.intoSeat(points)]) {
        const key = `${piece.name} ${into}`;
        const cut = this.cuts.get(key) ?? { piece: piece.name, into, depth: 0, at: frame, frames: 0 };
        this.cuts.set(key, cut);
        cut.frames++;
        if (depth <= cut.depth) continue;
        cut.depth = depth;
        cut.at = frame;
        cut.out = piece.root.userData.heldOut as number | undefined;
        if (depth < (this.shown.get(key) ?? 0) + 0.01) continue;
        this.shown.set(key, depth);
        said = describeCut(cut);
      }
    }
    return said;
  }

  /** What was read, as words: the pieces, their points, and the least room each left his shield. */
  summary(): string {
    const pieces = (this.pieces ?? []).map(({ name, parts }) => {
      const points = parts.reduce((sum, part) => sum + part.points.length, 0);
      const room = this.room.get(name);
      return `${name} (${points} points` +
        `${room ? `, ${(room.least * 100).toFixed(1)} cm off his shield at the least, ${room.at}` : ''})`;
    });
    return `his ${pieces.join(', ')} against ${this.body.length} meshes of his body`;
  }

  /** What cut into what, the deepest first, as words. */
  problems(): string[] {
    return [...this.cuts.values()]
      .sort((a, b) => b.depth - a.depth)
      .map(cut => `${describeCut(cut)}, on ${cut.frames} frames read`);
  }

  /** The canary: what he holds moved to the middle of his left thigh must read as in it. True if it does. */
  static caught(lab: Lab): boolean {
    const grip = lab.model.tip?.parent;
    if (!grip?.parent) return true;
    const { thighL, kneeL } = lab.joints;
    const middle = thighL.getWorldPosition(new Vec3()).lerp(kneeL.getWorldPosition(new Vec3()), 0.5);
    const was = grip.position.clone();
    grip.position.copy(grip.parent.worldToLocal(middle));
    const planted = new SitClipping();
    planted.observe(lab, 'canary');
    grip.position.copy(was);
    grip.updateWorldMatrix(true, true);
    return planted.problems().some((said) => said.includes('left thigh'));
  }

  private find(lab: Lab): Piece[] {
    const { joints, model } = lab;
    const hands = [joints.handL, joints.handR];
    const roots = (model.carried ?? []).filter((node) => node && hands.some((hand) => isUnder(node, hand)));
    this.shield = roots.find((node) => node.name === 'shield' && node.visible) ?? null;
    const scale = joints.root.scale.x;
    this.legs = legsOf(joints);
    this.body = bodyMeshes(model.root, [joints.shoulderL, joints.shoulderR, ...roots]).filter(mesh =>
      this.nearLegs(mesh)
    );
    return roots
      .filter(root => root.visible)
      .map(root => ({
        name: root === this.shield ? 'shield' : isUnder(root, joints.handL) ? 'left weapon' : 'weapon',
        root,
        parts: shownMeshes(root).map(mesh => ({
          mesh,
          points: surfacePoints(mesh, scale, root === this.shield ? SHIELD_SPACING : SPACING),
        })),
      }))
      .filter(piece => piece.parts.length > 0)
      .map(piece => ({ ...piece, placed: piece.parts.flatMap(({ points }) => points.map(() => new Vec3())) }));
  }

  /** Whether any of `mesh` lies within a leg's reach now: only such are read. */
  private nearLegs(mesh: Mesh): boolean {
    const lines = this.legs.map(({ ends, within }) => ({ line: new Line3(...ends()), within }));
    const { count } = mesh.geometry.attributes.position;
    for (let i = 0; i < count; i += 3) {
      mesh.getVertexPosition(i, _a).applyMatrix4(mesh.matrixWorld);
      if (lines.some(({ line, within }) => line.closestPointToPoint(_a, true, _c).distanceTo(_a) < within)) return true;
    }
    return false;
  }

  private intoBody(points: Vec3[]): [string, number][] {
    const low = new Vec3(Infinity, Infinity, Infinity), high = new Vec3(-Infinity, -Infinity, -Infinity);
    for (const point of points) {
      low.min(point);
      high.max(point);
    }
    const worst = new Map<string, number>();
    const legs = this.legs.map(({ part, ends, within }) => ({ part, line: new Line3(...ends()), within }));
    const partAt = (point: Vec3) => {
      const near = legs.map(({ part, line, within }) => ({
        part, line, off: line.closestPointToPoint(point, true, _c).distanceTo(point), within,
      })).sort((p, q) => p.off - q.off)[0];
      return near.off < near.within ? near : null;
    };
    for (const mesh of this.body) {
      const triangles = trianglesNear(mesh, low, high);
      if (triangles.length === 0) continue;
      const box = boxOf(triangles);
      for (const point of points) {
        if (!inBox(point, box)) continue;
        const part = partAt(point);
        if (!part) continue;
        const depth = depthBehind(point, triangles, part.line);
        if (depth > SINKS && depth > (worst.get(part.part) ?? 0)) worst.set(part.part, depth);
      }
    }
    return [...worst];
  }

  private intoSeat(points: Vec3[]): [string, number][] {
    const { seat } = this;
    if (!seat || seat.ground) return [];
    let depth = 0;
    // (the seat's top is met by a ray for each: a few points say it)
    for (let i = 0; i < points.length; i += SEAT_EVERY) {
      depth = Math.max(depth, depthInSeat(seat, points[i]));
    }
    return depth > SEAT_GIVES ? [['the seat', depth]] : [];
  }

  private intoShield(piece: Piece, points: Vec3[], frame: string): [string, number][] {
    const { shield } = this;
    if (!shield || piece.root === shield) return [];
    const scale = shield.getWorldScale(new Vec3()).x;
    let least = Infinity;
    for (const point of points) least = Math.min(least, roomToPlate(shield.worldToLocal(_a.copy(point))) * scale);
    if (least < (this.room.get(piece.name)?.least ?? Infinity)) this.room.set(piece.name, { least, at: frame });
    const depth = -least;
    return depth > CUTS ? [['his shield', depth]] : [];
  }
}

const describeCut = (cut: Cut) => `his ${cut.piece} cuts ${(cut.depth * 100).toFixed(1)} cm into ${cut.into} (${
  cut.at}${cut.out === undefined ? '' : `, held out of his legs by ${(cut.out * 100).toFixed(1)} cm`})`;

/** The box round triangles' corners, its least and most. */
function boxOf(triangles: number[]): [number[], number[]] {
  const least = [Infinity, Infinity, Infinity], most = [-Infinity, -Infinity, -Infinity];
  triangles.forEach((n, i) => {
    least[i % 3] = Math.min(least[i % 3], n);
    most[i % 3] = Math.max(most[i % 3], n);
  });
  return [least, most];
}

const inBox = (p: Vec3, [least, most]: [number[], number[]]) => p.x >= least[0] && p.y >= least[1] && p.z >= least[2]
  && p.x <= most[0] && p.y <= most[1] && p.z <= most[2];
