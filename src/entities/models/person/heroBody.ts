// A dressed hero's body (dressed.ts) as his look has it (heroLook.ts): his head's place on it, what's seen of him through
// his own eyes, and what the game hangs on his head (a hat, where he drinks) moved to where that head is.
import { Attribute, Geometry, type LookMaterial, Mat4, type Material, Node, SkinnedMesh } from '../../../engine/api/index.ts';
import type { RustShader } from '../../../engine/custom';
import type { LegsReach } from '../../sitOffLegs';
import type { HeadPlace } from '../head';
import type { Joints } from '../rig';
import { drawnOn } from './bodyDrawn';
import { DressedBody } from './dressed';
import type { GrownBody } from './growing';
import { groupOf, SHADERS } from './realHead';
import { glowOn } from './wornGlow';
import type { Grows } from './who';

/** which slot's item a piece of his clothes is, by the kind it's drawn as; `gear` is worn over them */
const CLOTHES = 2;
/** the joints whose skin and cloth are his arms' */
const ARMS = /^(arm|forearm|hand|finger)/;

/** how far his boots and trousers stand off his legs' bones (m, at the rig's size: `ten/legs.js`), for what he sets down by them */
const LEGS: LegsReach = { thigh: 0.1, shin: 0.11, foot: 0.06, coat: 0.145 };

/** The body each rig wears, once it's on (heroHead.ts). */
export const BODIES = new WeakMap<Joints, HeroBody>();

export class HeroBody {
  readonly body: DressedBody;
  /** what hangs on his body's head, in the frame his head was grown in */
  readonly head = Object.assign(new Node(), { name: 'hero grown head' });
  /** his arms alone, for his own eyes */
  readonly arms = Object.assign(new Node(), { name: 'hero grown arms' });
  private readonly fromGroup = new Mat4();
  private readonly at = new Mat4();
  private readonly joints: Joints;
  private readonly armBones: ReadonlySet<number>;
  private readonly glowing = new Set<Material>();

  /** `onGroup`: where the grown head's frame is in its place's group, as on a body of the game's. */
  constructor(grown: GrownBody, private readonly place: HeadPlace, private readonly headJoint: Node, who: Grows, onGroup: Mat4) {
    this.body = new DressedBody(grown, place.body!, who);
    const { headFrom, head, skeleton, place: stands } = this.body;
    headFrom.decompose(this.head.position, this.head.quaternion, this.head.scale);
    head.add(this.head);
    stands.add(this.arms);
    stands.userData.unposed = true;
    stands.visible = this.arms.visible = false;
    this.fromGroup.copy(onGroup).invert();
    const named = (which: RegExp): Set<number> =>
      new Set(skeleton.bones.flatMap((bone, at) => (which.test(bone.name.slice(8)) || bone.name.includes('twist') ? [at] : [])));
    this.armBones = named(ARMS);
    this.joints = place.body!.joints;
  }

  /** whether a worker stands him now, as it poses his rig (entities/poseApart.ts) */
  private away = false;
  /** Him stood as a worker had him with the pose now laid on his rig; none: he's the page's again. */
  standBy(numbers: Float32Array | null): void {
    if (numbers) this.body.standBy(numbers);
    else if (this.away) this.body.hangAnew();
    this.away = !!numbers;
  }

  /** Him stood as his rig stands, and what's worn on his head with it. */
  frame(dt: number): void {
    if (!this.away) this.body.frame(dt);
    this.head.updateWorldMatrix(true, false);
    const { group } = this.place;
    this.at.copy(this.headJoint.matrixWorld).invert().multiply(this.head.matrixWorld).multiply(this.fromGroup);
    this.at.decompose(group.position, group.quaternion, group.scale);
  }

  /** `grown`'s parts in what they're drawn with, each glowing as the item it is of: his coat and what's over it, and on his
   *  forearms his bracers. */
  drawn(grown: GrownBody, who: string): SkinnedMesh[] {
    const shaderOf = (kind: number): RustShader => SHADERS[groupOf(kind)];
    const all = drawnOn(this.body, grown.parts, shaderOf, who);
    for (const [at, piece] of all.entries()) {
      const { kind, numbers, slot } = grown.parts[at];
      if (kind === CLOTHES) this.glows(piece, slot ?? 'chest', numbers);
    }
    return all;
  }
  private glows(piece: SkinnedMesh, slot: 'chest' | 'hands', numbers: readonly number[]): void {
    const material = piece.material as LookMaterial;
    piece.userData.wornSlot = slot;
    this.place.body!.glows.join(slot, material, glowOn(material, SHADERS[groupOf(CLOTHES)], numbers));
    this.glowing.add(material);
  }

  /** his pieces whose arms are still to be made */
  private armsOwed: SkinnedMesh[] = [];
  /** `piece`'s arms, for his own eyes: made once it's he who looks (`giveArms`). */
  armsFrom(piece: SkinnedMesh): void { this.armsOwed.push(piece); }
  /** Those made, a piece at a time or `all` now. */
  giveArms(all: boolean): void {
    while (this.armsOwed.length) {
      const arms = this.armsOf(this.armsOwed.shift()!);
      if (arms) this.arms.add(arms);
      if (!all) return;
    }
  }

  /** What of `mesh` is his arms', drawn as it is. */
  private armsOf(mesh: SkinnedMesh): SkinnedMesh | null {
    const bones = this.armBones;
    const { skinIndex, skinWeight } = mesh.geometry.attributes, index = mesh.geometry.index!.array, kept: number[] = [];
    const share = (point: number): number => {
      let sum = 0;
      for (let n = 0; n < 4; n++) if (bones.has(skinIndex.getComponent(point, n))) sum += skinWeight.getComponent(point, n);
      return sum;
    };
    for (let at = 0; at < index.length; at += 3) {
      const [a, b, c] = [index[at], index[at + 1], index[at + 2]];
      if ((share(a) > 0.5 && share(b) > 0.5 && share(c) > 0.5)) kept.push(a, b, c);
    }
    if (!kept.length) return null;
    const geometry = new Geometry();
    Object.assign(geometry.attributes, mesh.geometry.attributes);
    geometry.setIndex(new Attribute(Uint32Array.from(kept), 1));
    const arms = new SkinnedMesh(geometry, mesh.material);
    arms.bind(this.body.skeleton, new Mat4());
    arms.name = `${mesh.name}'s arms`;
    arms.frustumCulled = false;
    arms.receiveShadow = true;
    // (all of it, always: fewer triangles were made for each man's, 20 ms of the page's, and never drawn)
    arms.userData.ownDetail = true;
    return arms;
  }

  /** On him from now on. */
  puts(): void {
    this.body.place.visible = true;
    BODIES.set(this.joints, this);
    this.joints.root.userData.legsReach = LEGS;
    this.frame(0);
  }

  dispose(): void {
    if (BODIES.get(this.joints) === this) {
      BODIES.delete(this.joints);
      delete this.joints.root.userData.legsReach;
    }
    this.body.place.removeFromParent();
    this.place.body!.glows.leave(this.glowing);
  }
}
