// Worker-safe. Build the blended copy after merging the scene, then drive its opacity on the page.
// A cut part shares geometry with its twin and keeps the original solid materials for the settled view.
import type { Material, Mesh, Node } from '../engine/api/index.ts';
import { GHOSTS, inLayers } from './inLayers';

/** Default share of a part revealed or hidden per second. */
const FADE_RATE = 2.2;

/** whether every part is shown or cut at once, as before (a harness's: tools/lab reads its stills settled) */
let atOnce = false;

/** For a harness (tools/lab): every part of the room shown or cut at once (`held`), or eased as the game eases it. */
export function holdCutFades(held: boolean): void {
  atOnce = held;
}

/** Whether a harness has every part shown or cut at once. */
export const cutFadesHeld = (): boolean => atOnce;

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

/** Show the solid at full strength and its blended twin during the fade. A ghost has only a twin. */
export class Fading {
  shown = 1;
  wanted = 1;
  private materials: ReturnType<typeof fadingMaterials>;
  private applied = -1;
  /** its share isn't its materials' opacity: something else thins them by it (the castle's keep, opened round him) */
  thinnedElsewhere = false;

  constructor(private readonly solid: readonly Node[], readonly twin: Node, private readonly rate = FADE_RATE) {
    this.materials = fadingMaterials(twin);
    if (!solid.length) this.now(0);
  }

  step(dt: number): void {
    if (this.shown === this.wanted) return;
    const most = this.rate * dt;
    this.shown += Math.max(-most, Math.min(most, this.wanted - this.shown));
  }

  materialsSwapped(): void {
    this.materials = fadingMaterials(this.twin);
    this.applied = -1;
  }

  want(share: number): void {
    this.wanted = share;
    if (atOnce) this.shown = share;
  }

  now(share: number): void {
    this.shown = this.wanted = share;
  }

  show(): void {
    // The area can override visibility between frames. Only the opacity belongs to this fade alone.
    const whole = this.shown >= 1 && this.solid.length > 0;
    for (const part of this.solid) part.visible = whole;
    this.twin.visible = !whole && this.shown > 0;
    if (this.twin.visible) GHOSTS.add(this.twin);
    if (this.applied === this.shown || this.thinnedElsewhere) return;
    this.applied = this.shown;
    for (const { material, base } of this.materials) material.opacity = base * this.shown;
  }
}
