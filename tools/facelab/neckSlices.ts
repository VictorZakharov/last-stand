// Face harness: slices across a hero's neck (neck.ts), each a ring of rays from outside in toward the neck's own
// axis: the outermost skin each ray meets (the head's, its ears' or the neck's), whether the clothes cover it, and
// whether it has come out through them.
import { type Hit, Mat4, Mesh, Node, Raycaster, SkinnedMesh, Vec3 } from '../../src/engine/api/index.ts';
import type { Model } from '../../src/types';
import { HEAD_MM } from '../../src/entities/models/head';
import { isPaintedSkin, isShown, isUnder, materialOf } from './meshes';

/** What a ray meets: the head's skin, an ear, the neck's skin, or clothes. */
type Kind = 'face' | 'ear' | 'neck' | 'cloth';

/** The skin a ray met: whose, how far from the neck's axis (m), its shading's normal (in the world) and the hit. */
export interface Skin {
  kind: Kind;
  out: number;
  normal: Vec3;
  hit: Hit;
}

/** A slice across the neck at `height` (m up its joint's axis), a value a ray, from the front round by his left. */
export interface Slice {
  height: number;
  /** the outermost skin, null where the ray met none */
  skins: (Skin | null)[];
  /** whether the clothes cover it */
  covered: boolean[];
  /** whether it has come out through the clothes: met before them, their surface just under it */
  through: boolean[];
}

/** How many rays a slice has. */
export const RAYS = 72;
/** Where a slice's ray comes from, round the neck from the front (rad). */
export const angleOf = (ray: number): number => (ray / RAYS) * Math.PI * 2;

/** how far off the axis a ray starts, and how far it goes (m) */
const FROM = 0.3;
const REACH = 0.7;
/** clothes this close under a skin (mm) mean it has come out through them */
const JUST_UNDER = 25;
/** how far along a normal a point is taken to carry it by the bones (m) */
const ALONG = 1e-3;

/** What `mesh` is to the neck's measure, null for what it leaves out (the hair, the beard, the eyes, the arms, what he
 *  holds, his flask). */
function kindOf(mesh: Mesh, model: Model, face: Mesh): Kind | null {
  const joints = model.joints!;
  const held = model.tip?.parent ?? null;
  if (mesh.name === 'hair' || mesh.name === 'beard' || mesh.name === 'flask') return null;
  if (held && isUnder(mesh, held)) return null;
  if (mesh === face) return 'face';
  if (isUnder(mesh, face.parent!)) return isEar(mesh) ? 'ear' : null;
  if (mesh.parent === joints.neck) return 'neck';
  const onArm = isUnder(mesh, joints.shoulderL) || isUnder(mesh, joints.shoulderR);
  return isUnder(mesh, joints.chest) && !onArm ? 'cloth' : null;
}

/** Whether a mesh of the head is an ear: skin-coloured, painted by its vertices alone. */
function isEar(mesh: Mesh): boolean {
  const { color } = materialOf(mesh);
  return isPaintedSkin(mesh) && !!color && color.r > color.b * 1.2;
}

/** The normal the shading has at a hit, in its mesh's own space: its corners' normals across the triangle (a skinned
 *  mesh's as its bones carry them, its own being the bind pose's), or the triangle's where it has none. */
function shadingNormal(hit: Hit): Vec3 {
  const mesh = hit.object as Mesh;
  const face = hit.face!;
  const share = hit.barycoord;
  const { normal } = mesh.geometry.attributes;
  if (!normal || !share) return face.normal.clone();
  const skinned = mesh as SkinnedMesh;
  const corner = (vertex: number): Vec3 =>
    (skinned.isSkinnedMesh ? posedNormal(skinned, vertex) : new Vec3().fromBufferAttribute(normal, vertex));
  return new Vec3(0, 0, 0)
    .addScaledVector(corner(face.a), share.x)
    .addScaledVector(corner(face.b), share.y)
    .addScaledVector(corner(face.c), share.z);
}

/** A skinned vertex's normal as the shader carries it by its bones: a point a little along it, skinned, from the vertex
 *  skinned. */
function posedNormal(mesh: SkinnedMesh, vertex: number): Vec3 {
  const { position, normal } = mesh.geometry.attributes;
  const from = new Vec3().fromBufferAttribute(position, vertex);
  const to = from.clone().addScaledVector(new Vec3().fromBufferAttribute(normal, vertex), ALONG);
  return mesh.applyBoneTransform(vertex, to).sub(mesh.applyBoneTransform(vertex, from)).normalize();
}

/** Slices a model's neck, as it's posed and dressed now. */
export class NeckSlicer {
  private readonly kinds = new Map<Node, Kind>();
  private readonly targets: Mesh[] = [];
  private readonly neck: Node;
  private readonly toNeck: Mat4;
  private readonly rays = new Raycaster();

  constructor(model: Model, face: Mesh) {
    this.neck = model.joints!.neck;
    this.toNeck = this.neck.matrixWorld.clone().invert();
    this.rays.far = REACH;
    model.root.traverse((node) => {
      const mesh = node as Mesh;
      const kind = mesh.isMesh && isShown(mesh) ? kindOf(mesh, model, face) : null;
      if (!kind) return;
      this.kinds.set(mesh, kind);
      this.targets.push(mesh);
    });
  }

  /** a point of the world in the neck joint's own space (m) */
  inNeck(point: Vec3): Vec3 {
    return point.applyMatrix4(this.toNeck);
  }

  /** the slice at `height` (m up the neck's axis) */
  at(height: number): Slice {
    const slice: Slice = { height, skins: [], covered: [], through: [] };
    for (let ray = 0; ray < RAYS; ray++) {
      const hits = this.cast(height, angleOf(ray));
      const skin = hits.find((hit) => !this.isCloth(hit)) ?? null;
      const first = hits[0];
      slice.covered.push(!!first && this.isCloth(first) && (!skin || first.distance < skin.distance));
      slice.through.push(!!skin && this.isThrough(skin, hits));
      slice.skins.push(skin && this.read(skin));
    }
    return slice;
  }

  private isCloth(hit: Hit): boolean {
    return this.kinds.get(hit.object) === 'cloth';
  }

  /** what a ray level with `height` meets, coming in from `angle` round the neck, the nearest first */
  private cast(height: number, angle: number): Hit[] {
    const { matrixWorld } = this.neck;
    const from = new Vec3(Math.sin(angle) * FROM, height, Math.cos(angle) * FROM).applyMatrix4(matrixWorld);
    const inward = new Vec3(-Math.sin(angle), 0, -Math.cos(angle)).transformDirection(matrixWorld);
    this.rays.set(from, inward);
    return this.rays.intersectObjects(this.targets, false);
  }

  /** whether clothes lie just under the skin met */
  private isThrough(skin: Hit, hits: Hit[]): boolean {
    const under = hits.find((hit) => this.isCloth(hit) && hit.distance > skin.distance);
    const scale = this.neck.getWorldScale(new Vec3()).x;
    return !!under && under.distance - skin.distance < JUST_UNDER * HEAD_MM * scale;
  }

  private read(hit: Hit): Skin {
    const at = this.inNeck(hit.point.clone());
    return {
      kind: this.kinds.get(hit.object)!,
      out: Math.hypot(at.x, at.z),
      normal: shadingNormal(hit).transformDirection(hit.object.matrixWorld),
      hit,
    };
  }
}

/** A slice's girth (mm) over the skin `wanted` takes, NaN where a ray met none of it. */
export function girthOf(slice: Slice, wanted: (kind: Kind) => boolean = () => true): number {
  const ring: [number, number][] = [];
  for (const [ray, skin] of slice.skins.entries()) {
    if (!skin || !wanted(skin.kind)) return NaN;
    ring.push([Math.sin(angleOf(ray)) * skin.out, Math.cos(angleOf(ray)) * skin.out]);
  }
  let girth = 0;
  for (const [ray, here] of ring.entries()) {
    const next = ring[(ray + 1) % RAYS];
    girth += Math.hypot(here[0] - next[0], here[1] - next[1]);
  }
  return girth / HEAD_MM;
}
