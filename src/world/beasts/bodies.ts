// An animal's bodies on its one skeleton, the one drawn picked by how far it's seen from: its whole sculpt beside him,
// its coarse one across the yard, and one of a couple of thousand triangles across the village, where it's some twenty
// pixels tall. Each casts its shadow from the next one down (`Geometry.userData.caster`): every animal's shadow was
// drawn from the body in view, and the village's sun drew 85 thousand triangles a frame, main's 8 (`lab rust --village`).
import { Mat4, SkinnedMesh, type Geometry, type Material, type Node, type Skeleton } from '../../engine/api/index.ts';
import { coarsened } from '../../entities/models/coarse';
import type { Skin } from './quadruped';

/** how far off each coarser body comes on, and how near the finer one comes back (m): apart, so none flips on a line */
const STEPS = [{ out: 13, back: 12 }, { out: 21, back: 19.5 }, { out: 34, back: 32 }];
/** how fine the third body is (m, `coarsened`) for an animal `tall` in its sculpt: a hen's neck is no wider than a
 *  goat's ear */
const cellFor = (tall: number): number => (tall > 0.5 ? 0.04 : 0.025);

/** how fine the last is (m), across the village: some 2 pixels there, where five birds drew 47 thousand triangles */
const SPECK = 0.055;

const smallest = new WeakMap<Geometry, [Geometry, Geometry]>();
/** The two bodies `skin` is drawn in from far off, across a green and across the village, made once. */
export function distant(skin: Skin): [Geometry, Geometry] {
  let made = smallest.get(skin.far);
  if (!made) {
    skin.far.computeBoundingBox();
    const { min, max } = skin.far.boundingBox!;
    const off = coarsened(skin.far, cellFor(max.y - min.y)) ?? skin.far;
    made = [off, coarsened(skin.far, SPECK) ?? off];
    distantAs(skin, made);
  }
  return made;
}

/** `skin`'s two far bodies as made already, by a worker (skinsAhead.ts), each body casting from the next one down. */
export function distantAs(skin: Skin, made: [Geometry, Geometry]): void {
  const [off, speck] = made;
  smallest.set(skin.far, made);
  skin.near.userData.caster = skin.far;
  if (off !== skin.far) skin.far.userData.caster = off;
  if (speck !== off) off.userData.caster = speck;
}

export class Bodies {
  private readonly meshes: SkinnedMesh[];
  private shown = 0;

  constructor(skin: Skin, material: Material, root: Node, skeleton: Skeleton) {
    this.meshes = [skin.near, skin.far, ...distant(skin)].map((geometry, k) => {
      const mesh = new SkinnedMesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.visible = k === 0;
      root.add(mesh);
      mesh.bind(skeleton, new Mat4());
      return mesh;
    });
  }

  /** Drawn as it's seen from `metres` off. */
  seenFrom(metres: number): void {
    while (this.shown < STEPS.length && metres > STEPS[this.shown].out) this.shown++;
    while (this.shown > 0 && metres < STEPS[this.shown - 1].back) this.shown--;
    this.meshes.forEach((mesh, k) => { mesh.visible = k === this.shown; });
  }
}
