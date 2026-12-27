// What a building hides behind it, seen from outside (`doorways.ts` runs it as the frame is culled): with its walls
// whole, a part of the village every line to which from the eye goes through the building is left out of the frame,
// unless the cones through its openings reach it. The Trials' ruins stand behind the hall of heroes, beside it and
// round its back: merged with the village they were drawn from every stand, and over the shoulder facing the hall
// from the square 67 draws and 114 thousand triangles stood wholly behind its walls (`lab village --only
// sweepWithinBudgets --census 4`). They're merged in cells of their own (`userData.mergeApart`, `mergeCell` in
// `stillMerge.ts`), so the cells the hall hides go and those beside it stay.
//
// A building is a convex solid (`Behind.faces`): the hall's walls' outer faces from the ground up to their tops, a
// cottage's walls and its roof's slopes (`cottageSolids.ts`). What a convex solid hides from a point is convex too, so
// a part is hidden where the lines to its box's eight corners all go through the solid.
//
// A cottage is closed all round: whatever it hides is hidden. The hall has openings, and its roof isn't asked for:
// from the square facing it he sees in through its door, and the roof is opened whole then, so the doorway's own cull
// doesn't run, while the walls still stand whole. A line that meets its box comes in through the doorway, a window or
// over the walls and goes on away from the eye: out through an opening, through a wall or the floor, solid, or over
// the walls' tops, and so to a point higher than them. So a part no higher than the walls (`Behind.openTop`) is behind
// where none of the lines goes through an opening it could leave by (`conesOut`). It ran only from before the
// doorway at first: from the cottages west of the hall and the way back from the Thornwood 47 to 70 thousand
// triangles of the ruins (#1696) stood behind its side walls, drawn, and as many behind the cottages.
//
// What of a part is under the ground (the sunken stair's steps, 4 m down) is read from the ground up: a line to a
// buried point crosses the ground first, solid but where a part sinks into it, inside the part's own footprint, and
// the box from the ground up holds where it crosses there.
//
// What's left out casts no shadow either, so a part goes only where its shadow is behind the solid with it: the hull
// of its box, from the ground up, and its top corners' shadows on the ground (`shadowFall.ts`), four lines more. (The
// ground under a hidden part is hidden with it, as every solid stands on the ground, so a part off the ground needs no
// more.) Like every cull it's held to the frame drawn whole from every stand of the sweep, and under a low sun (`lab
// village --only cullsUnderLowSun`).
import { Box3, boundsOf, type Geometry, type InstancedMesh, Mesh, Node, Plane, Vec3 } from '../engine/api/index.ts';
import { type ShadowFall, withShadow } from './shadowFall.ts';

/** what hides what's behind it: a convex solid */
export interface Behind {
  /** its faces, each facing out of it: a point is in it where it's behind every one */
  faces: readonly Plane[];
  /** the box round it: a part meeting it is never hidden */
  bounds: Box3;
  /** its top may be open (the hall's roof thins while its walls stand whole): only what's lower than it is hidden */
  openTop: boolean;
  /** whether it's drawn whole now, none of it cut away or thinned (but for an open top) */
  whole(): boolean;
}

/** how deep the village's groups are gone into for a part wholly behind */
const BEHIND_DEPTH = 2;
/** how near the eye may stand to a solid for it to hide anything (m): nearer, the view's near edge may cut into it */
const EYE_CLEAR = 0.3;
/** the fewest triangles of a part worth asking a cottage about: the village has nine cottages and some hundred parts,
 *  and the heavy ones are what's worth leaving out */
const WORTH = 400;

/** A part of the village as it's asked about: its box from the ground up, how many of the list after it hang under
 *  it, and whether it may be left out at all (it holds a light, or something always drawn). */
interface Part { part: Node; box: Box3; under: number; triangles: number; kept: boolean }

/** `solid` a box's walls: what lies in `box`. */
export function boxFaces(box: Box3): Plane[] {
  return [
    new Plane(new Vec3(1, 0, 0), -box.max.x), new Plane(new Vec3(-1, 0, 0), box.min.x),
    new Plane(new Vec3(0, 1, 0), -box.max.y), new Plane(new Vec3(0, -1, 0), box.min.y),
    new Plane(new Vec3(0, 0, 1), -box.max.z), new Plane(new Vec3(0, 0, -1), box.min.z),
  ];
}

/** The triangles drawn of `part` itself, none where it's no mesh. */
function trianglesOf(part: Node): number {
  const mesh = part as Mesh;
  if (!mesh.isMesh) return 0;
  const { index, attributes } = mesh.geometry as Geometry;
  const count = (index ?? attributes.position)?.count ?? 0;
  return (count / 3) * ((mesh as InstancedMesh).isInstancedMesh ? (mesh as InstancedMesh).count : 1);
}

/** each part's box from the ground up and its triangles, kept as first read: what the village builds stands still, and
 *  what moves says so (`onTheMove`, `standsElsewhere`; `lab village --only cullBoxesHold`) */
interface ReadPart { box: Box3; full: Box3; triangles: number }
const readKept = new WeakMap<Node, ReadPart>();
/** what moves now, and is never left out */
const moving = new WeakSet<Node>();
const EVERYWHERE = new Box3(new Vec3(-Infinity, 0, -Infinity), new Vec3(Infinity, Infinity, Infinity));
/** how many times a part was said to move or to stand elsewhere: what was read of the village before is read again */
let moves = 0;
export const movesTold = (): number => moves;
/** told each part whose place, or that of what it holds, is to be read again */
const forgetting: ((part: Node) => void)[] = [];
/** `forget` told from now on of each part that moved, was moved, or holds one that did. */
export function whenMoved(forget: (part: Node) => void): void {
  forgetting.push(forget);
}

/** `part` and what hangs under it read, a group by what it holds, so each mesh's corners are read once. */
function readOf(part: Node): ReadPart {
  let read = readKept.get(part);
  if (read) return read;
  const full = new Box3();
  let triangles = trianglesOf(part);
  if (moving.has(part)) full.copy(EVERYWHERE);
  else if ((part as Mesh).isMesh) boundsOf(part, full, true);
  for (const child of part.children) {
    const held = readOf(child);
    triangles += held.triangles;
    if (!held.full.isEmpty()) full.union(held.full);
  }
  // Clamping after the union gives the same above-ground box. Only parts below the floor need two.
  const box = full.min.y < 0 ? full.clone() : full;
  if (box !== full) {
    box.min.y = 0;
    box.max.y = Math.max(box.max.y, 0);
  }
  readKept.set(part, read = { box, full, triangles });
  return read;
}

/** Doorways use the full height, including sunken parts. A moving subtree has a sentinel box for
 *  the wall test alone, so take its current bounds directly, as before. */
export function doorwayBounds(part: Node, out: Box3): Box3 {
  const { full } = readOf(part);
  return full.max.x === Infinity ? boundsOf(part, out, true) : out.copy(full);
}

/** The boxes of `part`, of what hangs under it and of the groups it's in let go, to be read again: theirs alone, as
 *  reading a box asks for every corner under it. */
function forgetBoxes(part: Node): void {
  part.traverse((object) => forgetBox(object));
  for (let over = part.parent; over; over = over.parent) forgetBox(over);
  moves++;
}

function forgetBox(part: Node): void {
  readKept.delete(part);
  for (const forget of forgetting) forget(part);
}

/** `part` and all under it set moving: drawn wherever the eye stands till it stands still again. */
export function onTheMove(part: Node): void {
  part.traverse((object) => moving.add(object));
  forgetBoxes(part);
}

/** `part` and all under it standing still again, elsewhere: where it stands is read again. */
export function standsElsewhere(part: Node): void {
  part.traverse((object) => moving.delete(object));
  forgetBoxes(part);
}

/** Whether `part` moves now (`onTheMove`). */
export const isMoving = (part: Node): boolean => moving.has(part);

/** Every part of `village` that may be left out, down to its groups' groups, each group before what it holds
 *  (`kept`: whether a part must always be drawn). */
export function partsBehind(village: Node, kept: (part: Node) => boolean): Part[] {
  const parts: Part[] = [];
  const visit = (group: Node, deep: number): void => {
    for (const part of group.children) {
      const { box, triangles } = readOf(part);
      if (box.isEmpty()) continue;
      const read = { part, box, under: 0, triangles, kept: kept(part) };
      const from = parts.push(read);
      if (deep < BEHIND_DEPTH && !(part as Mesh).isMesh) visit(part, deep + 1);
      read.under = parts.length - from;
    }
  };
  visit(village, 0);
  return parts;
}

/** how far out of each of the solid's faces the eye stands (m), as `hidden` reads them */
const eyeOut: number[] = [];

/** The eye at `eye` read against `solid`'s faces, and whether it stands clear of it. */
function eyeClear(solid: Behind, eye: Vec3): boolean {
  let most = -Infinity;
  solid.faces.forEach((face, at) => {
    eyeOut[at] = face.distanceToPoint(eye);
    most = Math.max(most, eyeOut[at]);
  });
  return most > EYE_CLEAR;
}

/** Whether the line from the eye (`eyeOut`) to (x, y, z) goes through the solid of `faces`. */
function lineThrough(faces: readonly Plane[], x: number, y: number, z: number): boolean {
  let enters = 0, leaves = 1;
  for (let at = 0; at < faces.length; at++) {
    const { normal, constant } = faces[at];
    const from = eyeOut[at], to = normal.x * x + normal.y * y + normal.z * z + constant;
    if (from > 0) {
      if (to > 0) return false;
      enters = Math.max(enters, from / (from - to));
    } else if (to > 0) {
      leaves = Math.min(leaves, from / (from - to));
    }
    if (enters > leaves) return false;
  }
  return true;
}

/** Whether every line from the eye to `box` goes through the solid of `faces`: its middle asked first, which most fail
 *  at. */
function wholeBehind(faces: readonly Plane[], { min, max }: Box3): boolean {
  if (!lineThrough(faces, (min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2)) return false;
  for (let k = 0; k < 8; k++) {
    if (!lineThrough(faces, k & 1 ? max.x : min.x, k & 2 ? max.y : min.y, k & 4 ? max.z : min.z)) return false;
  }
  return true;
}

/** Whether every line from the eye to where `box`'s top corners cast their shadows on the ground goes through the solid
 *  of `faces`. */
function shadowBehind(faces: readonly Plane[], { min, max }: Box3, fall: ShadowFall): boolean {
  const east = fall.x * max.y, south = fall.z * max.y;
  for (let k = 0; k < 4; k++) {
    if (!lineThrough(faces, (k & 1 ? max.x : min.x) + east, 0, (k & 2 ? max.z : min.z) + south)) return false;
  }
  return true;
}

const _shaded = new Box3();

/** Whether an opening of `solid` shows `box` or what it shades: `seen` of the two, or its shadow falling into the
 *  building, whose floor shows through an opening facing the eye. */
function shownThrough(solid: Behind, box: Box3, fall: ShadowFall | null, seen: (box: Box3) => boolean): boolean {
  withShadow(box, fall, _shaded);
  return seen(_shaded) || _shaded.intersectsBox(solid.bounds);
}

/** What a solid is asked with: its openings' cones, where it has any (none: a closed solid, asked about the heavy parts
 *  alone), and how shadows fall (none: nothing casts one). */
export interface Asked { seen?: (box: Box3) => boolean; fall?: ShadowFall | null }

/**
 * Adds to `out` each of `parts` wholly behind `solid` from `eye`, its shadow with it, unless one of the solid's
 * openings shows it. Whether a part is shown isn't read, so the list may be kept while the eye and the light stand
 * still.
 */
export function collectBehind(solid: Behind, eye: Vec3, parts: readonly Part[], out: Set<Node>,
  { seen, fall = null }: Asked = {}): void {
  if (!eyeClear(solid, eye)) return;
  for (let at = 0; at < parts.length; at++) {
    const { part, box, under, triangles, kept } = parts[at];
    if (!seen && triangles < WORTH) {
      at += under;
      continue;
    }
    // (a part meeting the building is never hidden, but what it holds may be: the ruins reach round the hall's back
    // corners, their cells behind it)
    if (kept || (solid.openTop && box.max.y >= solid.bounds.max.y) || box.intersectsBox(solid.bounds)) continue;
    if (!wholeBehind(solid.faces, box) || (fall && !shadowBehind(solid.faces, box, fall))) continue;
    if (seen && shownThrough(solid, box, fall, seen)) continue;
    out.add(part);
    at += under;
  }
}
