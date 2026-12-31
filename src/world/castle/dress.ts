// What a body of the castle wears, drawn as one: every piece of cloth, leather and plate is a geometry in its colour
// hung on a joint or blended between two, and the lot is one skinned mesh a material (cloth, metal), its colours the
// vertices'. Built a mesh a piece, the ward's fourteen folk would be some 300 draws; so they're two each, and the guards,
// alike, share a geometry and are drawn together.
import {
  Attribute, Bone, Color, floats, Geometry, indexOf, mergeGeometries, mergeVertices, Node, Skeleton, SkinnedMesh, Vec3,
  type LitMaterial, type Mesh,
} from '../../engine/api/index.ts';
import type { Joints } from '../../entities/models/rig';

/** what a piece is made of */
export type Stuff = 'cloth' | 'metal' | 'skin';
const STUFFS = ['cloth', 'metal', 'skin'] as const satisfies readonly Stuff[];
/** which joints a point of a piece follows and by how much, told to `by`; the point's in the body's frame, at rest */
export type Weights = (at: Vec3, by: (joint: Node, share: number) => void) => void;

/** a piece's attribute saying how much of the light comes to each point of it (0 to 1), if any's lost in its folds */
export const FOLD_SHADE = 'foldShade';

/** metres a repeat of the weave covers */
const WEAVE = 0.5;
const REPEATS = 3;

/** Keep a triangle crossing the back seam from interpolating through the entire
 * coat. Only the shared vertices along that seam need a second UV. They carry
 * the same normals and skin weights, including on a bent shoulder. */
function sew(piece: Geometry): Geometry {
  const { index, attributes: { uv } } = piece;
  if (!index) return piece;
  const copies = new Map<number, number>();
  const indices = index.array;
  let joined: Uint32Array | undefined;
  for (let i = 0; i < indices.length; i += 3) {
    const a = uv.getX(indices[i]), b = uv.getX(indices[i + 1]), c = uv.getX(indices[i + 2]);
    if (Math.max(a, b, c) - Math.min(a, b, c) < REPEATS / 2) continue;
    for (let k = i; k < i + 3; k++) {
      const old = indices[k];
      if (uv.getX(old) >= 0) continue;
      if (!copies.has(old)) copies.set(old, uv.count + copies.size);
      (joined ??= new Uint32Array(indices))[k] = copies.get(old)!;
    }
  }
  if (!joined) return piece;
  for (const [name, attr] of Object.entries(piece.attributes)) {
    const size = attr.itemSize;
    const data = new Float32Array((uv.count + copies.size) * size);
    data.set(attr.array);
    for (const [old, copy] of copies) {
      data.copyWithin(copy * size, old * size, (old + 1) * size);
      if (attr === uv) data[copy * size] += REPEATS;
    }
    piece.setAttribute(name, floats(data, size));
  }
  return piece.setIndex(indexOf(joined));
}

export interface Hem { front: Bone; train: Bone; leftFold: Bone; rightFold: Bone }
type Joint = Exclude<keyof Joints, 'P'> | keyof Hem;
export interface Cut {
  joints: Joint[];
  pieces: { stuff: Stuff; index: Attribute['array']; attributes: { name: string; size: number; array: Attribute['array'] }[] }[];
}

/** the geometries of each kind of dress made once (the guards') */
const MADE = new Map<string, { stuff: Stuff; geometry: Geometry }[]>();

const colour = new Color();
const point = new Vec3();

/** The clothes of one body, collected piece by piece (all at once, its joints at rest) and then hung on it. */
export class Dress {
  private readonly pieces: Record<Stuff, Geometry[]> = { cloth: [], metal: [], skin: [] };
  private readonly joints: Node[] = [];
  hem?: Hem;

  constructor(private readonly root: Node) {
    root.updateMatrixWorld(true);
  }

  /** These controls match their hip and knee parents on the level. On
   * steps they let the skirt hang free of the raised shin. */
  skirt(rig: Joints): Hem {
    if (!this.hem) {
      this.hem = { front: new Bone(), train: new Bone(), leftFold: new Bone(), rightFold: new Bone() };
      rig.hips.add(this.hem.front, this.hem.train);
      rig.kneeL.add(this.hem.leftFold);
      rig.kneeR.add(this.hem.rightFold);
    }
    return this.hem;
  }

  private boneOf(joint: Node): number {
    const known = this.joints.indexOf(joint);
    return known >= 0 ? known : this.joints.push(joint) - 1;
  }

  /** `geometry` (in `joint`'s frame) hung on `joint` alone, or by `weights`. */
  add(geometry: Geometry, hex: number, joint: Node, stuff: Stuff = 'cloth', weights?: Weights): this {
    // (its points shared by its faces: taken apart, a body's were three times as many, and none could be thinned from afar)
    const piece = geometry.index ? geometry.clone() : mergeVertices(geometry);
    // (how lit each point is by how deep it lies in a fold: tailoring.ts)
    const folded = piece.attributes[FOLD_SHADE];
    for (const name of Object.keys(piece.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) piece.deleteAttribute(name);
    }
    joint.updateWorldMatrix(true, false);
    piece.applyMatrix4(joint.matrixWorld);
    piece.applyMatrix4(this.root.matrixWorld.clone().invert());
    const { position } = piece.attributes;
    const count = position.count;
    const uv = new Float32Array(count * 2);
    const colours = new Float32Array(count * 3);
    const bones = new Float32Array(count * 4);
    const shares = new Float32Array(count * 4);
    colour.set(hex);
    const own = this.boneOf(joint);
    for (let i = 0; i < count; i++) {
      point.fromBufferAttribute(position, i);
      uv[i * 2] = (Math.atan2(point.x, point.z) * REPEATS * WEAVE / (2 * Math.PI) + point.z * 0.3) / WEAVE;
      uv[i * 2 + 1] = point.y / WEAVE;
      // Soften the underside of cloth folds and darken the hem where it brushes the ground.
      const face = piece.attributes.normal.getY(i);
      const shade = stuff === 'metal' ? 1.12 + 0.13 * face : stuff === 'skin' ? 1 : (0.93 + 0.07 * face) * Math.min(1, 0.77 + point.y * 0.65)
        * (folded ? folded.getX(i) : 1);
      colours[i * 3] = colour.r * shade;
      colours[i * 3 + 1] = colour.g * shade;
      colours[i * 3 + 2] = colour.b * shade;
      if (!weights) {
        bones[i * 4] = own;
        shares[i * 4] = 1;
        continue;
      }
      let k = 0;
      weights(point, (follow, share) => {
        // Dropping even one part in a thousand moves the skinned point by
        // 3 cm at the keep. All four weights together must still total one.
        if (share <= 0 || k > 3) return;
        bones[i * 4 + k] = this.boneOf(follow);
        shares[i * 4 + k++] = share;
      });
    }
    piece.setAttribute('uv', floats(uv, 2));
    piece.setAttribute('color', floats(colours, 3));
    piece.setAttribute('skinIndex', floats(bones, 4));
    piece.setAttribute('skinWeight', floats(shares, 4));
    this.pieces[stuff].push(piece);
    return this;
  }

  /** The clothes hung on the body, a mesh a material; under `kind`, a geometry shared by every body dressed alike. */
  *hang(materials: Record<Stuff, LitMaterial>, kind?: string): Generator<void, Mesh[]> {
    const kept = kind ? MADE.get(kind) : undefined;
    const made = kept ?? [];
    if (!kept) for (const stuff of STUFFS) {
      const pieces = this.pieces[stuff];
      if (!pieces.length) continue;
      const geometry = pieces.length === 1 ? pieces[0] : mergeGeometries(pieces);
      made.push({ stuff, geometry: stuff === 'skin' || this.prepared.has(geometry) ? geometry : sew(geometry) });
      yield;
    }
    if (kind && !kept) MADE.set(kind, made);
    const skeleton = new Skeleton(this.joints as unknown as Bone[]);
    const meshes = made.map(({ stuff, geometry }) => {
      const mesh = new SkinnedMesh(geometry, materials[stuff]);
      mesh.name = `castle ${stuff}`;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      // A skin alone has no moving bound in Bulwark. Bind all outfits to
      // their own feet, including the crew behind the castle gate. As for
      // heroes, reserve room for the pose and a shadow cast into the view.
      mesh.userData.drawnOn = this.root;
      mesh.userData.reach = 2.3 + 1.5 + 8;
      this.root.add(mesh);
      mesh.updateWorldMatrix(true, false);
      mesh.bind(skeleton);
      return mesh;
    });
    for (const list of Object.values(this.pieces)) list.length = 0;
    return meshes;
  }

  /** The body in its rest pose. The page adds hats after it has the actual head. */
  cut(rig: Joints): Cut {
    const names = new Map(Object.entries({ ...rig, ...this.hem }).map(([key, joint]) => [joint, key as Joint]));
    const joints = this.joints.map((joint) => {
      const name = names.get(joint);
      if (!name) throw new Error('Clothing attached outside its rig');
      return name;
    });
    const pieces = STUFFS.filter((stuff) => this.pieces[stuff].length).map((stuff) => {
      const whole = mergeGeometries(this.pieces[stuff]);
      const geometry = stuff === 'skin' ? whole : sew(whole);
      const attributes = Object.entries(geometry.attributes).map(([name, a]) => ({ name, size: a.itemSize, array: a.array }));
      return { stuff, index: geometry.index!.array, attributes };
    });
    return { joints, pieces };
  }

  private readonly prepared = new Set<Geometry>();
  fromCut(rig: Joints, cut: Cut): void {
    for (const name of cut.joints) {
      this.joints.push(name === 'front' || name === 'train' || name === 'leftFold' || name === 'rightFold'
        ? this.skirt(rig)[name] : rig[name]);
    }
    for (const { stuff, index, attributes } of cut.pieces) {
      const geometry = new Geometry().setIndex(new Attribute(index, 1));
      for (const { name, array, size } of attributes) geometry.setAttribute(name, new Attribute(array, size));
      this.prepared.add(geometry);
      this.pieces[stuff].push(geometry);
    }
  }
}
