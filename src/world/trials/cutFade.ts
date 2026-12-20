// What the Trials' room cuts away from above eased out and back over a moment, never shown or hidden in a frame (from
// play: "we seem to have different thinning rules... when I move forward, the area opens like fades in over time...
// but the arch shows/hides instantly... can we make all geometry show/thin like a fade?"). A part that fades has a
// twin built beside it (`fadeTwin`): its meshes again, their geometry shared, in blended copies of their materials,
// drawn in its place while it's on its way between shown and gone (`Fading`).
import type { Material, Mesh, Node } from '../../engine/api/index.ts';
import { inLayers } from '../../core/inLayers';

/** how fast a part fades (its share a second: the chamber's own reveal's pace, `REVEAL.rate`, a little quicker, as a
 *  part is cut as the camera turns and the chamber as he walks) */
export const CUT_FADE = { rate: 2.2 } as const;

/** whether every part is shown or cut at once, as before (a harness's: tools/lab reads its stills settled) */
let atOnce = false;

/** For a harness (tools/lab): every part of the room shown or cut at once (`held`), or eased as the game eases it. */
export function holdCutFades(held: boolean): void {
  atOnce = held;
}

/** A material's blended copy for a twin, its own opacity at full in `userData.fadeBase`. */
function fadingCopy(material: Material): Material {
  const copy = material.clone();
  copy.name = `${material.name} fade`;
  copy.userData.fadeBase = material.transparent ? material.opacity : 1;
  // (a solid part's copy lies in layers as it fades: blended whole, the rock's faces along the eye's line stacked)
  if (!material.transparent) inLayers(copy);
  copy.transparent = true;
  copy.depthWrite = false;
  return copy;
}

/**
 * The twin of `solid`, added beside it: its meshes again in blended copies of their materials (one copy a material, its
 * own to this twin, so each part fades by itself), named apart (a part found by its name or its material's never
 * finds the twin's). Shown as built, so the room's warm-up makes its pipelines (a hidden mesh compiles nothing).
 */
export function fadeTwin(solid: Node): Node {
  const twin = solid.clone(true);
  const copies = new Map<Material, Material>();
  const copyOf = (material: Material): Material => {
    let copy = copies.get(material);
    if (!copy) copies.set(material, copy = fadingCopy(material));
    return copy;
  };
  twin.traverse((node) => {
    node.name = `${node.name} fade`;
    node.userData.noMerge = node.userData.noBake = true;
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false;
    const material = mesh.material as Material | Material[];
    mesh.material = (Array.isArray(material) ? material.map(copyOf) : copyOf(material)) as Mesh['material'];
  });
  solid.parent?.add(twin);
  return twin;
}

/** The blended materials under `twin`, each with its opacity at full. */
function fadingMaterials(twin: Node): { material: Material; base: number }[] {
  const found = new Map<Material, number>();
  twin.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const material = mesh.material as Material | Material[];
    for (const one of Array.isArray(material) ? material : [material]) {
      found.set(one, (one.userData.fadeBase as number | undefined) ?? one.opacity);
    }
  });
  return [...found].map(([material, base]) => ({ material, base }));
}

/**
 * A part of the room eased between shown (1) and gone (0), or held at a share between (the arch's ghost): whole, its
 * own parts drawn (`solid`); on its way or held between, its twin at that share; gone, neither.
 */
export class Fading {
  /** its share shown now, and the share it's going to */
  shown = 1;
  wanted = 1;
  private materials: { material: Material; base: number }[];

  constructor(private readonly solid: readonly Node[], private readonly twin: Node) {
    this.materials = fadingMaterials(twin);
  }

  /** `dt` s more of its way to the share wanted. */
  step(dt: number): void {
    const most = CUT_FADE.rate * dt;
    this.shown += Math.max(-most, Math.min(most, this.wanted - this.shown));
  }
  /** Its twin's materials read again, once they've been swapped (the houses' rule's covers and back). */
  materialsSwapped(): void {
    this.materials = fadingMaterials(this.twin);
  }

  /** The share it goes to; at once under a harness's hold. */
  want(share: number): void {
    this.wanted = share;
    if (atOnce) this.shown = share;
  }

  /** Shown and gone at once, as a whole view or a warm-up asks. */
  whole(): void {
    this.shown = this.wanted = 1;
  }

  /** At `share` at once: what the houses' rule opens, which its twin, a plain blended copy, wouldn't. */
  now(share: number): void {
    this.shown = this.wanted = share;
  }

  /** Its parts shown as its share stands. */
  show(): void {
    const whole = this.shown >= 1;
    const gone = this.shown <= 0;
    for (const part of this.solid) part.visible = whole;
    this.twin.visible = !whole && !gone;
    for (const { material, base } of this.materials) material.opacity = base * this.shown;
  }
}

/** A ghost eased in and out as its part is cut away (a cut slice's foot): shown at its share of its own opacity. */
export class FadingGhost {
  shown = 0;
  wanted = 0;
  private readonly base: number;

  constructor(private readonly ghost: Mesh) {
    this.base = (ghost.material as Material).opacity;
  }

  /** `dt` s more of its way. */
  step(dt: number): void {
    const most = CUT_FADE.rate * dt;
    this.shown += Math.max(-most, Math.min(most, this.wanted - this.shown));
  }

  /** The share it goes to; at once under a harness's hold. */
  want(share: number): void {
    this.wanted = share;
    if (atOnce) this.shown = share;
  }

  /** Shown as its share stands. */
  show(): void {
    this.ghost.visible = this.shown > 0;
    (this.ghost.material as Material).opacity = this.base * this.shown;
  }
}
