// `lab decor`'s faces: every curio's model (src/world/decor/) read as it's drawn, each part a mesh of its own (built
// unmerged): no part wound inside out on a material that draws one side (it shows its inside, a hole where its front
// should be), and no two parts in different materials lying on each other facing the same way (the depth buffer
// can't tell which is in front: from play, Kenneth's "odd 3d render flicker... faces that are flipped the wrong way,
// overlapping"). Its canary builds a piece with a plate laid on its top in another material and a box wound inside out.
import { boundsOf, DoubleSide, LitMaterial, Material, Mesh, Node, Raycaster, Vec3, shapes } from './sceneApi.ts';
import { DECOR_IDS, type DecorId } from '../../../src/data/decor';
import { unmergedPiece } from '../../../src/world/homeDecor';
import { facingOf, partsOf } from './windingParts';
import { overlapsOf } from './coplanar';
import type { Findings } from './decorStand';

/** the least area two parts may lie on each other before it's a flicker seen (m²: 0.2 mm square) */
const SEEN_AREA = 4e-8;
/** the overlaps named a piece at most */
const NAMED = 4;

/** A piece's parts: their meshes' triangles in its frame (nine numbers each) and each triangle's mesh. */
export interface Drawn {
  meshes: Mesh[];
  triangles: number[];
  owners: number[];
}

/** Every mesh of `root` and its triangles in `root`'s frame. */
export function drawnOf(root: Node): Drawn {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const drawn: Drawn = { meshes: [], triangles: [], owners: [] };
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const owner = drawn.meshes.push(mesh) - 1;
    const toPiece = mesh.matrixWorld.clone().premultiply(toRoot);
    const position = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    const count = index ? index.count : position.count;
    const corner = new Vec3();
    for (let i = 0; i < count; i++) {
      corner.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(toPiece);
      drawn.triangles.push(corner.x, corner.y, corner.z);
      if (i % 3 === 2) drawn.owners.push(owner);
    }
  });
  return drawn;
}

/** A material's name in a line: its colour. */
const nameOf = (material: Material): string => `#${(material as LitMaterial).color?.getHexString() ?? '?'}`;

/** The parts of `drawn` wound inside out on a one-sided material, each named by its colour and where it is. */
function insideOut(drawn: Drawn): string[] {
  const found: string[] = [];
  drawn.meshes.forEach((mesh, owner) => {
    const material = mesh.material as Material;
    if (material.side === DoubleSide) return;
    const corners = drawn.triangles.filter((_, i) => drawn.owners[Math.floor(i / 9)] === owner);
    for (const part of partsOf(corners, null)) {
      if (facingOf(part) !== 'in') continue;
      const at = part.middle.map((v) => (v * 100).toFixed(1)).join(', ');
      found.push(`${nameOf(material)} at ${at} cm`);
    }
  });
  return found;
}

/** a face's samples a part (spread through its triangles), how far off its face a ray starts (m), and the share of a
 *  part's samples that must show their back for it to be named */
const BACK_SAMPLES = 24;
const OFF_FACE = 0.00005;
const BACK_SHARE = 0.5;

/** Whether mesh `owner` of `drawn` has a part that's an open surface. */
function hasOpen(drawn: Drawn, owner: number): boolean {
  const corners = drawn.triangles.filter((_, i) => drawn.owners[Math.floor(i / 9)] === owner);
  return partsOf(corners, null).some((part) => facingOf(part) === 'open');
}

/** Whether a ray from `from` along `way` leaves the piece meeting nothing of it. */
function escapes(root: Node, from: Vec3, way: Vec3): boolean {
  const ray = new Raycaster(from, way, 0, 2);
  return ray.intersectObject(root, true).length === 0;
}

/** The open parts of `drawn` whose back is seen from outside where their front is hidden: a ray out of the back of most
 *  of their sampled faces leaves the piece, and one out of the front meets it. An open surface wound inside out (a
 *  lathe's profile traced from its top down) shows so, where the closed parts' volumes can't judge it. A mesh whose
 *  parts are all closed is left to their volumes (`insideOut`): one-sided, a ray from inside a closed bun foot under a
 *  board passes out through its far wall unmet and its front's ray meets the board, and every chess set's and music
 *  box's foot read inside out. */
function backsShown(root: Node, drawn: Drawn): string[] {
  const found: string[] = [];
  drawn.meshes.forEach((mesh, owner) => {
    const material = mesh.material as Material;
    if (material.side === DoubleSide) return;
    const mine = drawn.owners.flatMap((who, t) => (who === owner ? [t] : []));
    if (!hasOpen(drawn, owner)) return;
    const step = Math.max(1, Math.floor(mine.length / BACK_SAMPLES));
    let read = 0;
    let wrong = 0;
    const at = new Vec3();
    for (let k = 0; k < mine.length; k += step) {
      const corners = [0, 1, 2].map((c) => new Vec3().fromArray(drawn.triangles, mine[k] * 9 + c * 3));
      const normal = corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0]));
      if (normal.length() < 1e-12) continue;
      normal.normalize();
      at.copy(corners[0]).add(corners[1]).add(corners[2]).multiplyScalar(1 / 3);
      const front = escapes(root, at.clone().addScaledVector(normal, OFF_FACE), normal);
      const back = escapes(root, at.clone().addScaledVector(normal, -OFF_FACE), normal.clone().negate());
      read++;
      if (back && !front) wrong++;
    }
    if (read && wrong > read * BACK_SHARE) {
      const box = boundsOf(mesh).getCenter(new Vec3()).multiplyScalar(100);
      found.push(`${nameOf(material)} at ${box.toArray().map((v: number) => v.toFixed(1)).join(', ')} cm`);
    }
  });
  return found;
}

/** The pairs of parts in different materials lying on each other, each named by its colours, area and where. */
function overlapping(drawn: Drawn): string[] {
  const found: string[] = [];
  for (const overlap of overlapsOf(drawn.triangles, drawn.owners)) {
    // (a pair found from the later part's side alone goes unread: 13 curios have some, #1838)
    if (overlap.area < SEEN_AREA || overlap.a > overlap.b) continue;
    const a = drawn.meshes[overlap.a].material as Material;
    const b = drawn.meshes[overlap.b].material as Material;
    if (a === b) continue;
    const at = overlap.at.map((v) => (v * 100).toFixed(1)).join(', ');
    found.push(`${nameOf(a)} on ${nameOf(b)} (${(overlap.area * 1e6).toFixed(1)} mm² at ${at} cm)`);
  }
  return found;
}

/** A piece's faces read: its line, and its problems. */
function pieceFaces(f: Findings, name: string, root: Node): void {
  const drawn = drawnOf(root);
  const inside = [...new Set([...insideOut(drawn), ...backsShown(root, drawn)])];
  const over = overlapping(drawn);
  const triangles = drawn.owners.length;
  f.lines.push(`faces of ${name}: ${triangles} triangles, ${inside.length} parts inside out, ${over.length} overlaps`);
  if (inside.length) f.problems.push(`${name}: parts inside out: ${inside.slice(0, NAMED).join('; ')}`);
  if (over.length) f.problems.push(`${name}: parts drawn over each other: ${over.slice(0, NAMED).join('; ')}`);
}

/** The canary's piece: a box with a plate of another material laid on its top, and a box wound inside out. */
function canaryPiece(): Node {
  const root = new Node();
  const box = new Mesh(shapes.box(0.04, 0.04, 0.04), new LitMaterial({ color: 0x804020 }));
  box.position.set(0, 0.02, 0);
  const plate = new Mesh(shapes.plane(0.03, 0.03).rotateX(-Math.PI / 2), new LitMaterial({ color: 0x2040a0 }));
  plate.position.set(0, 0.04001, 0);
  const turned = shapes.box(0.02, 0.02, 0.02);
  const index = turned.index!;
  for (let i = 0; i < index.count; i += 3) {
    const second = index.getX(i + 1);
    index.setX(i + 1, index.getX(i + 2));
    index.setX(i + 2, second);
  }
  const inverted = new Mesh(turned, new LitMaterial({ color: 0x20a040 }));
  inverted.position.set(0.1, 0.01, 0);
  root.add(box, plate, inverted);
  return root;
}

/** The canary's two faults, each caught or not. */
export function facesCanaries(f: Findings): Record<string, boolean> {
  return {
    'a plate drawn over a box': f.problems.some((p) => p.startsWith('canary piece: parts drawn over')),
    'a box wound inside out': f.problems.some((p) => p.startsWith('canary piece: parts inside out')),
  };
}

/** `lab decor`'s faces: every curio (`ids`, the pool by default), and with `canary` the canary's piece. */
export function piecesFaces(f: Findings, canary: boolean, ids: readonly DecorId[] = DECOR_IDS): void {
  for (const id of ids) {
    const built = unmergedPiece(id);
    if (!built) throw new Error('lab: decor: the house of records has no curios built');
    pieceFaces(f, id, built);
  }
  if (canary) pieceFaces(f, 'canary piece', canaryPiece());
}
