// What lies in layers when it's seen through: a ghost of rock, a fade's blended copy of a part, any blended stand-in
// for a solid thing. Blended whole, every face of it the eye's line crosses is laid over the last, and seen along it
// (an arch's ghost from above along the tunnel, its voussoirs and spandrels one behind another) it reads as a stack of
// glass panes (from play, "also wth is this?"). A material marked here is drawn as the hall's roof is: of its layers
// the nearest alone at each pixel, at its own opacity (Bulwark's `ONE_LAYER`, `flagsOf` in engine/seeKinds.ts). Mark
// any blended stand-in for a solid thing, in any place: it needs no kind of see-through of its own. Loaded by a room's
// builder, which may run in a worker: it names nothing of the page.
import type { Material } from '../engine/api/index.ts';

/** `material` marked as lying in layers: of what's drawn in it, the nearest layer alone is drawn at each pixel. */
export function inLayers<M extends Material>(material: M): M {
  material.userData.inLayers = true;
  return material;
}

/** Whether `material` is marked as lying in layers (`inLayers`). */
export function liesInLayers(material: { userData?: Record<string, unknown> }): boolean {
  return material.userData?.inLayers === true;
}
