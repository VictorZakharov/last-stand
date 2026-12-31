// The weapon in the hero's hand against his own body through a scenario (tools/lab `range`): the frames any part of
// it passes into a leg (a thigh, a shin or a foot, each a capsule round its bone) or the head, neck and trunk (the
// anatomy's own solids), and the deepest. Every corner of its surface is read, as `weaponFloor.ts` reads them. The
// arms aren't parts here: the hands hold it. A two-handed blow ending in the floor before him put the haft through
// his thigh, and no measure said so (from play: "main problem here is axe shaft going through leg").
import { Mesh, Node, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { distinctCorners } from './corners.ts';
import { bodyShape } from '../../../src/entities/models/anatomy.ts';
import { capsuleDepth, ellipsoidDepth } from './bodyDepth.ts';

/** into the body by this much a point counts (m): armour and cloth stand a little off the bones' capsules */
const INTO_FROM = 0.01;
/** a foot as a capsule on its ankle (the rig's units): its line's drop under the ankle, how far ahead it reaches to
 *  the toes and back to the heel, and its radius (a boot over it). Without the feet, the ranger's bow laid by a fire
 *  ended on his boot's toe, read by no measure (from review) */
const FOOT = { down: 0.035, toe: 0.15, heel: 0.04, radius: 0.045 };
/** the canary is caught when the weapon, its grip moved to the left thigh's middle, reads at least this deep (m) */
export const BODY_CANARY_CAUGHT = 0.03;

/** A frame's deepest point of the weapon in the body: how deep (m), in which part, the frame, and how far along the
 *  weapon from the grip it is (m: less than 0, the pommel's side). */
interface Into {
  depth: number;
  part: string;
  at: string;
  along: number;
}

/** a part of the body the weapon is read against */
interface Part {
  name: string;
  depthAt(point: Vec3): number;
}

const _corner = new Vec3();
const _local = new Vec3();
const _gripAt = new Vec3();
const _gripWay = new Vec3();
const _from = new Vec3();
const _to = new Vec3();

/** What the weapon is read from: the piece in the hand whose parts are read, its grip the frame `along` is
 *  measured from (the main hand's grip, `Model.tip`'s parent, by default). */
export type PieceOf = (lab: Lab) => Node | null | undefined;

const mainGrip: PieceOf = (lab) => lab.model.tip?.parent;

/** The frames the weapon was in the body, and the deepest. */
export class WeaponBody {
  private readonly scenario: string;
  private readonly pieceOf: PieceOf;
  /** First frame the weapon entered the head, for the mage's moving carry. */
  headHit = '';
  private frames = 0;
  private deepest: Into | null = null;
  /** the nearest it came to the body, in it or not */
  private nearest: Into | null = null;
  /** each frame it was in the body, as words */
  readonly listed: string[] = [];

  /** `scenario`: the scenario's name, as its listed frames say it; `pieceOf`, what's read (a bow, a staff) */
  constructor(scenario: string, pieceOf: PieceOf = mainGrip) {
    this.scenario = scenario;
    this.pieceOf = pieceOf;
  }

  /** Notes how far into the body the weapon is this frame (`frame`: the frame as the report names it). Returns the
   *  point as words if it's the deepest yet. */
  observe(lab: Lab, frame: string): string {
    const { deepest: into, head } = deepestInto(lab, frame, this.pieceOf(lab));
    if (into && (!this.nearest || into.depth > this.nearest.depth)) this.nearest = into;
    if (!into || into.depth < INTO_FROM) return '';
    if (head && head.depth >= INTO_FROM && !this.headHit) this.headHit = describeInto(head);
    this.frames++;
    this.listed.push(`  ${this.scenario} frame ${frame}: the weapon ${describeInto(into)}`);
    if (this.deepest && into.depth <= this.deepest.depth) return '';
    this.deepest = into;
    return describeInto(into);
  }

  /** The frames in the body as words, or none if it never was. */
  describe(): string {
    if (!this.deepest) return '';
    return `the weapon through the body on ${this.frames} frames, the deepest ${describeInto(this.deepest)}`;
  }

  /** The nearest it came to the body as words (how far off it, or into it), or none if it held nothing. */
  describeNearest(): string {
    const nearest = this.nearest;
    if (!nearest) return '';
    if (nearest.depth > 0) return `the weapon at its nearest ${describeInto(nearest)}`;
    return `the weapon at its nearest ${cm(-nearest.depth)} off the ${nearest.part} (frame ${nearest.at})`;
  }

  /** how many frames it was in the body */
  get count(): number {
    return this.frames;
  }

  /** how deep it was at its deepest (m) */
  get depth(): number {
    return this.deepest?.depth ?? 0;
  }
}

/** The canary: the weapon's grip moved to the middle of the left thigh or
 * head for one measure, and back. Returns how deep
 *  it read (m; none held, 0). */
export function bodyCanary(lab: Lab, head = false): number {
  const grip = lab.model.tip?.parent;
  if (!grip?.parent) return 0;
  const j = lab.joints;
  j.thighL.getWorldPosition(_from);
  j.kneeL.getWorldPosition(_to);
  const target = _from.lerp(_to, 0.5);
  if (head) {
    const face = bodyShape(j).solids.find((part) => part.name === 'head');
    if (!face) return 0;
    target.copy(face.c).applyMatrix4(face.at.matrixWorld);
  }
  const was = grip.position.clone();
  grip.position.copy(grip.parent.worldToLocal(target));
  // A long shaft can reach deeper into the trunk than the grip reaches into the head.
  // Check the intended contact even when it isn't the deepest on the whole body.
  const hit = deepestInto(lab, 'canary', grip);
  grip.position.copy(was);
  grip.updateWorldMatrix(true, true);
  return (head ? hit.head : hit.deepest)?.depth ?? 0;
}

/** A point in the body as words: how deep, in which part, where along the weapon, and in which frame. */
function describeInto(into: Into): string {
  const along = into.along < 0 ? `${cm(-into.along)} behind the grip` : `${cm(into.along)} along it from the grip`;
  return `${cm(into.depth)} into the ${into.part} (frame ${into.at}, ${along})`;
}

const cm = (metres: number) => `${(metres * 100).toFixed(1)} cm`;

/** How deep `piece`, a weapon in a hand of his, is in his legs alone (m; less than 0, that far off them), in which
 *  part of them, and how far along it from his hand that is (m; less than 0, its pommel's side). */
export function intoLegs(lab: Lab, piece: Node): { depth: number; part: string; along: number } | undefined {
  lab.joints.root.updateMatrixWorld(true);
  return deepestInto(lab, '', piece, legsOf(lab)).deepest ?? undefined;
}

/** The legs (capsules round their bones, at their drawn radii) and the head, neck
 * and trunk (the anatomy's solids), in the world. */
function partsOf(lab: Lab): Part[] {
  const j = lab.joints;
  j.root.updateMatrixWorld(true);
  const scale = j.root.scale.x;
  const parts = legsOf(lab);
  for (const solid of bodyShape(j).solids.filter((each) => !each.name.startsWith('thigh'))) {
    const toSolid = solid.at.matrixWorld.clone().invert();
    const depthAt = (point: Vec3) => {
      _local.copy(point).applyMatrix4(toSolid).sub(solid.c);
      return ellipsoidDepth(_local, solid.r) * scale;
    };
    parts.push({ name: solid.name, depthAt });
  }
  return parts;
}

/** The legs alone: a thigh, a shin and a foot a side, in the world. */
function legsOf(lab: Lab): Part[] {
  const j = lab.joints;
  const scale = j.root.scale.x;
  const parts: Part[] = [];
  for (const side of ['L', 'R'] as const) {
    const left = side === 'L' ? 'left' : 'right';
    const hip = j[`thigh${side}`].getWorldPosition(new Vec3());
    const knee = j[`knee${side}`].getWorldPosition(new Vec3());
    const ankle = j[`ankle${side}`].getWorldPosition(new Vec3());
    parts.push({ name: `${left} thigh`, depthAt: (point) => capsuleDepth(point, hip, knee, j.P.thighR * scale) });
    parts.push({ name: `${left} shin`, depthAt: (point) => capsuleDepth(point, knee, ankle, j.P.shinR * scale) });
    const toes = j[`ankle${side}`].localToWorld(new Vec3(0, -FOOT.down, FOOT.toe));
    const heel = j[`ankle${side}`].localToWorld(new Vec3(0, -FOOT.down, -FOOT.heel));
    parts.push({ name: `${left} foot`, depthAt: (point) => capsuleDepth(point, heel, toes, FOOT.radius * scale) });
  }
  return parts;
}

/** The weapon's point deepest in the body this frame (none if he holds none): every corner of the surface of the
 *  parts shown in the main hand's grip, against each of `against` (the whole body by default). */
function deepestInto(
  lab: Lab, at: string, grip = mainGrip(lab), against?: readonly Part[],
): { deepest: Into | null; head: Into | null } {
  if (!grip) return { deepest: null, head: null };
  grip.updateWorldMatrix(true, true);
  grip.getWorldPosition(_gripAt);
  _gripWay.set(0, 1, 0).transformDirection(grip.matrixWorld);
  const parts = against ?? partsOf(lab);
  let deepest: Into | null = null, head: Into | null = null;
  grip.traverseVisible((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const corners = mesh.geometry.attributes.position;
    for (const i of distinctCorners(corners)) {
      _corner.fromBufferAttribute(corners, i).applyMatrix4(mesh.matrixWorld);
      for (const part of parts) {
        const depth = part.depthAt(_corner);
        const previous = part.name === 'head' ? head : deepest;
        if (previous && depth <= previous.depth) continue;
        const hit = { depth, part: part.name, at, along: _local.copy(_corner).sub(_gripAt).dot(_gripWay) };
        if (part.name === 'head') head = hit;
        if (!deepest || depth > deepest.depth) deepest = hit;
      }
    }
  });
  return { deepest, head };
}
