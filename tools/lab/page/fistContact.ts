// Contact readings for the warrior's closed fist, from the posed skin and the guard's forearm.
import { Line3, Mat4, Maths, Node, Quat, SkinnedMesh, Triangle, Vec3, Vec4 } from './sceneApi.ts';
import type { Digit, Hand } from '../../../src/entities/models/hands';

// Contact limits in metres and degrees. Distances include the hand's scale on the hero.
// `sunk`: how far a finger may sink into the one beside it (pressed together, the skins meet; past this they
// fuse into one lump, as an adversarial review read the fist from the thumb's side)
// (`sunkBones`: a shut fist's fingers by their bones, pressed flesh within a fifth of a finger's width)
const LIMIT = { tip: 0.006, gap: 0.003, thumb: 0.012, wrist: 10, sunk: 0.0015, sunkBones: 0.005 };
// A fingertip is read near the axis of its cap, and shaft contact is read away from the joint blends.
const CAP_HALF_WIDTH = 0.004;
const SHAFT_END = 0.15;
// Only the palmar face of the middle crease can count as fingertip contact.
const CREASE = { top: -0.035, bottom: -0.086, face: -0.005 };

type Region = 'palm' | `base${number}` | `shaft${number}` | `end${number}` | `tip${number}`;
interface Sample { at: Vec3; region?: Region; along: number }

/** Vertices blended as in dualQuaternion.ts, including the scale of the hand and of the model. */
/** The hand's skin as it's drawn: a fighter's sculpted shut while his fist is (`drawnSkin` in hands.ts, read here as
 *  its fields are, so an A/B's other commit without it loads this too). */
function drawnSkin(hand: Hand): SkinnedMesh {
  return hand.shut?.on ? hand.shut.skin : hand.bareSkin ?? hand.skin;
}

function skinSamples(hand: Hand): Sample[] {
  hand.vis.updateWorldMatrix(true, true);
  const mesh = drawnSkin(hand);
  const { position, skinWeight, skinIndex } = mesh.geometry.attributes;
  const { bones, boneInverses } = mesh.skeleton;
  const restFrames = boneInverses.map((inverse) => inverse.clone().multiply(mesh.bindMatrix));
  const matrix = new Mat4();
  const frames = bones.map((bone, i) => {
    const shift = new Vec3(), turn = new Quat(), scale = new Vec3();
    matrix.multiplyMatrices(bone.matrixWorld, boneInverses[i]).decompose(shift, turn, scale);
    const dual = new Quat(shift.x / 2, shift.y / 2, shift.z / 2, 0).multiply(turn);
    return { turn, dual, scale: scale.x };
  });
  const p = new Vec3(), local = new Vec3();
  const real = new Vec4(), dual = new Vec4(), part = new Vec4();
  const turn = new Quat(), shift = new Quat();
  return Array.from({ length: position.count }, (_, i) => {
    p.fromBufferAttribute(position, i);
    const pivot = frames[skinIndex.getX(i)].turn;
    real.set(0, 0, 0, 0);
    dual.set(0, 0, 0, 0);
    let scale = 0,
      total = 0,
      heaviest = 0,
      on = 0;
    for (let n = 0; n < 4; n++) {
      const weight = skinWeight.getComponent(i, n), bone = skinIndex.getComponent(i, n);
      if (weight <= 0) continue;
      const frame = frames[bone];
      const share = pivot.dot(frame.turn) < 0 ? -weight : weight;
      real.addScaledVector(part.set(frame.turn.x, frame.turn.y, frame.turn.z, frame.turn.w), share);
      dual.addScaledVector(part.set(frame.dual.x, frame.dual.y, frame.dual.z, frame.dual.w), share);
      scale += frame.scale * weight;
      total += weight;
      if (weight > heaviest) {
        heaviest = weight;
        on = bone;
      }
    }
    const unit = 1 / real.length();
    real.multiplyScalar(unit);
    dual.multiplyScalar(unit);
    turn.set(real.x, real.y, real.z, real.w);
    shift.set(dual.x, dual.y, dual.z, dual.w).multiply(turn.conjugate());
    const at = p.clone().applyMatrix4(mesh.bindMatrix).multiplyScalar(scale / total)
      .applyQuaternion(turn.conjugate()).addScaledVector(local.set(shift.x, shift.y, shift.z), 2);
    if (on === 0 || on === 13) {
      const crease = p.y > CREASE.bottom && p.y < CREASE.top && p.z < CREASE.face;
      return { at, region: crease ? 'palm' : undefined, along: 0 };
    }
    const digit = Math.floor((on - 1) / 3), link = (on - 1) % 3;
    local.copy(p).applyMatrix4(restFrames[on]);
    const along = -local.y;
    const d = digit < hand.f.length ? hand.f[digit] : hand.thumb;
    if (link === 2 && Math.abs(local.x) < CAP_HALF_WIDTH) return { at, region: `tip${digit}`, along };
    if (link === 1 && along > d.len[1] * SHAFT_END && along < d.len[1] * (1 - SHAFT_END)) {
      return { at, region: `shaft${digit}`, along };
    }
    if (link === 0 && along > d.len[0] * SHAFT_END && along < d.len[0] * (1 - SHAFT_END)) {
      return { at, region: `base${digit}`, along };
    }
    if (link === 2 && along > d.len[2] * SHAFT_END && along < d.len[2] * (1 - SHAFT_END)) {
      return { at, region: `end${digit}`, along };
    }
    return { at, along };
  });
}

function surface(hand: Hand, samples: Sample[], region: Region): Triangle[] {
  const index = drawnSkin(hand).geometry.index!;
  const triangles: Triangle[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = samples[index.getX(i)], b = samples[index.getX(i + 1)], c = samples[index.getX(i + 2)];
    if (a.region === region && b.region === region && c.region === region) {
      triangles.push(new Triangle(a.at, b.at, c.at));
    }
  }
  if (!triangles.length) throw new Error(`hands: the fist measure found no ${region} surface`);
  return triangles;
}

function clearance(points: Vec3[], triangles: Triangle[]): number {
  const near = new Vec3();
  let least = Infinity;
  for (const point of points) for (const triangle of triangles) {
    least = Math.min(least, triangle.closestPointToPoint(point, near).distanceToSquared(point));
  }
  return Math.sqrt(least);
}

/** Signed surface distance: the same contact limit catches both floating and burying the cap. */
function palmDistance(tip: Vec3, triangles: Triangle[]): number {
  const nearest = new Vec3(), delta = new Vec3(), normal = new Vec3();
  let least = Infinity, sign = 1;
  for (const triangle of triangles) {
    delta.subVectors(tip, triangle.closestPointToPoint(tip, nearest));
    if (delta.lengthSq() >= least) continue;
    least = delta.lengthSq();
    sign = delta.dot(triangle.getNormal(normal)) < 0 ? -1 : 1;
  }
  return sign * Math.sqrt(least);
}

/** How deep the deepest of `points` lies under `triangles`' surface (0 where none is under it). */
/** How deep the deepest of `points` lies inside a finger (0 where none is): under its nearest point of `triangles`,
 *  its skin, inside where the point is nearer the finger's bones than that point of its skin is (a patch of skin's
 *  own winding can't say which side is in: its edges' nearest triangles faced any way, and read 34 mm) */
function sunkInto(points: Vec3[], triangles: Triangle[], bones: Line3[]): number {
  const near = new Vec3(), best = new Vec3(), onBone = new Vec3();
  const axisDistance = (at: Vec3) => Math.min(...bones.map((bone) =>
    bone.closestPointToPoint(at, true, onBone).distanceTo(at)));
  let deepest = 0;
  for (const point of points) {
    let least = Infinity;
    for (const triangle of triangles) {
      const distance = triangle.closestPointToPoint(point, near).distanceToSquared(point);
      if (distance < least) {
        least = distance;
        best.copy(near);
      }
    }
    if (axisDistance(point) < axisDistance(best)) deepest = Math.max(deepest, Math.sqrt(least));
  }
  return deepest;
}

/** How deep each finger sinks into the next (both ways, the deeper), along its three bones: the skins of
 *  fingers pressed into each other, fused into a lump where a hand's are pressed side by side. */
function fingersSunk(hand: Hand, samples: Sample[]): number[] {
  const parts = (i: number): Region[] => [`base${i}`, `shaft${i}`, `end${i}`];
  const of = (i: number) => samples.filter(({ region }) => region !== undefined && parts(i).includes(region));
  const points = hand.f.map((_, i) => of(i).map(({ at }) => at));
  const fingerSurface = (i: number) => parts(i).flatMap((part) => surface(hand, samples, part));
  const surfaces = hand.f.map((_, i) => fingerSurface(i));
  const at = (joint: Node) => joint.getWorldPosition(new Vec3());
  const bones = hand.f.map((finger) => [new Line3(at(finger.j[0]), at(finger.j[1])),
    new Line3(at(finger.j[1]), at(finger.j[2])),
    new Line3(at(finger.j[2]), finger.j[2].localToWorld(new Vec3(0, -finger.len[2], 0)))]);
  return points.slice(1).map((next, i) => Math.max(sunkInto(points[i], surfaces[i + 1], bones[i + 1]),
    sunkInto(next, surfaces[i], bones[i])));
}

function tipOf(samples: Sample[], i: number): Vec3 | null {
  const tips = samples.filter(({ region }) => region === `tip${i}`).sort((a, b) => b.along - a.along);
  return tips.length ? tips[0].at : null;
}

/** A fingertip's distance from the palm: none where its tip has no skin of its own, buried in the flesh of a hand
 *  sculpted closed (`HandBuild.fist`), where a fist's tips are. */
function tipDistance(samples: Sample[], i: number, palm: Triangle[]): number {
  const tip = tipOf(samples, i);
  return tip ? palmDistance(tip, palm) : 0;
}

/** Total wrist bend, measured independently of the forearm's pronation. */
export function wristBend(hand: Hand, elbow: Node): number {
  const towardElbow = elbow.getWorldPosition(new Vec3()).sub(hand.vis.getWorldPosition(new Vec3()));
  const backOfHand = new Vec3(0, 1, 0).transformDirection(hand.vis.matrixWorld);
  return Maths.radToDeg(towardElbow.angleTo(backOfHand));
}

/** how many points along a bone `bonesApart` reads it at */
const APART_STEPS = 12;

/** A digit's segment `n` (0 its first) as it's posed, in the world: its joint to the next, or to its tip. */
function segmentOf(digit: Digit, n: number): Line3 {
  const from = digit.j[n].getWorldPosition(new Vec3());
  const to = n < digit.j.length - 1
    ? digit.j[n + 1].getWorldPosition(new Vec3())
    : digit.j[n].localToWorld(new Vec3(0, -digit.len[n], 0));
  return new Line3(from, to);
}

/** The least distance between two bones (segments), read at points along the first. */
function bonesApart(bone: Line3, other: Line3): number {
  const point = new Vec3(), near = new Vec3();
  let least = Infinity;
  for (let k = 0; k <= APART_STEPS; k++) {
    bone.at(k / APART_STEPS, point);
    least = Math.min(least, other.closestPointToPoint(point, true, near).distanceTo(point));
  }
  return least;
}

/**
 * A fist sculpted shut (`HandBuild.fist`) judged by its bones: its skin is one surface, the fingers' flesh joined where
 * they press together and the tips buried in the flesh filling their curls, so its skin has no tip, shaft or finger
 * apart from the others to read, and read as the open hand's was its numbers jumped from run to run (the thumb 7 mm,
 * then 14 with no change to it). Neighbouring middle phalanges are apart by their bones' distance less their radii,
 * sunk into each other by as much under it, and the thumb's last bone off the middle finger's middle phalanx so.
 */
function shutContact(hand: Hand, wrist: number): { line: string; contacts: string[]; problems: string[] } {
  const scale = hand.vis.getWorldScale(new Vec3()).x;
  const middles = hand.f.map((digit) => segmentOf(digit, 1));
  const between = middles.slice(1).map((bone, i) =>
    bonesApart(middles[i], bone) - (hand.f[i].r + hand.f[i + 1].r) * scale);
  const gaps = between.map((apart) => Math.max(0, apart));
  const sunk = between.map((apart) => Math.max(0, -apart));
  const thumbBone = segmentOf(hand.thumb, 2);
  const opposed = Math.max(0, bonesApart(thumbBone, middles[1]) - (hand.thumb.r + hand.f[1].r) * scale);
  const pad = thumbBone.getCenter(new Vec3());
  const near = middles[1].closestPointToPoint(pad, true, new Vec3());
  const over = hand.vis.worldToLocal(pad.clone()).z < hand.vis.worldToLocal(near).z;
  const mm = (n: number) => (n * 1000).toFixed(1);
  const line = `shut: tips buried, shaft gaps ${gaps.map(mm).join('/')} mm, sunk ${sunk.map(mm).join('/')} mm, `
    + `thumb ${mm(opposed)} mm (${over ? 'over middle' : 'off middle'}), wrist ${wrist.toFixed(1)}°`;
  const contacts: string[] = [];
  if (Math.max(...gaps) > LIMIT.gap) contacts.push('adjacent shafts separated');
  if (opposed > LIMIT.thumb || !over) contacts.push('thumb missed the middle shaft');
  if (Math.max(...sunk) > LIMIT.sunkBones) contacts.push('fingers sunk into each other');
  const problems = [...contacts];
  if (wrist >= LIMIT.wrist) problems.push('wrist bent 10° or more');
  if (!hand.f.every(inRange)) problems.push('finger joints out of range');
  return { line, contacts, problems };
}

/** The same clearance and opposition checks judge the game pose and the old grip-based canary. */
export function fistContact(hand: Hand, wrist: number): { line: string; contacts: string[]; problems: string[] } {
  if (hand.shut?.on) return shutContact(hand, wrist);
  const samples = skinSamples(hand);
  const palm = surface(hand, samples, 'palm');
  const tips = hand.f.map((_, i) => tipDistance(samples, i, palm));
  const shafts = hand.f.map((_, i) => surface(hand, samples, `shaft${i}`));
  const points = hand.f.map((_, i) => samples.filter(({ region }) => region === `shaft${i}`).map(({ at }) => at));
  const gaps = points.slice(1).map((p, i) => Math.min(clearance(p, shafts[i]), clearance(points[i], shafts[i + 1])));
  const sunk = fingersSunk(hand, samples);
  const thumb = tipOf(samples, hand.f.length);
  if (!thumb) throw new Error('hands: the fist measure found no tip for the thumb');
  const opposed = clearance([thumb], shafts[1]);
  const middle = hand.f[1];
  const shaft = new Line3(middle.j[1].getWorldPosition(new Vec3()),
    middle.j[2].getWorldPosition(new Vec3()));
  const near = shaft.closestPointToPoint(thumb, true, new Vec3());
  const thumbInHand = hand.vis.worldToLocal(thumb.clone());
  const nearInHand = hand.vis.worldToLocal(near);
  const over = thumbInHand.z < nearInHand.z && Math.abs(thumbInHand.x - nearInHand.x) <= middle.r;
  const mm = (n: number) => (n * 1000).toFixed(1);
  const line = `tips ${tips.map(mm).join('/')} mm, shaft gaps ${gaps.map(mm).join('/')} mm, `
    + `sunk ${sunk.map(mm).join('/')} mm, `
    + `thumb ${mm(opposed)} mm (${over ? 'over middle' : 'off middle'}), wrist ${wrist.toFixed(1)}°`;
  const contacts: string[] = [];
  if (Math.max(...tips.map(Math.abs)) > LIMIT.tip) contacts.push('fingertip missed the palm');
  if (Math.max(...gaps) > LIMIT.gap) contacts.push('adjacent shafts separated');
  if (opposed > LIMIT.thumb || !over) contacts.push('thumb missed the middle shaft');
  if (Math.max(...sunk) > LIMIT.sunk) contacts.push('fingers sunk into each other');
  const problems = [...contacts];
  if (wrist >= LIMIT.wrist) problems.push('wrist bent 10° or more');
  if (!hand.f.every(inRange)) problems.push('finger joints out of range');
  return { line, contacts, problems };
}

function inRange(digit: Digit): boolean {
  const limits = [100, 110, 80];
  return digit.j.every((joint, i) => {
    const q = joint.quaternion;
    // A 96° knuckle bend is outside the principal range of an Euler decomposition with X in the middle.
    const bend = Maths.radToDeg(2 * Math.atan2(q.x, q.w));
    const sideways = Maths.radToDeg(2 * Math.asin(Math.hypot(q.y, q.z)));
    return bend >= -0.001 && bend <= limits[i] + 0.001 && sideways <= 10;
  });
}
