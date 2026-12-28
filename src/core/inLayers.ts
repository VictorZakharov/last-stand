// What lies in layers when it's seen through: a ghost of rock, a fade's blended copy of a part, any blended stand-in
// for a solid thing. Blended whole, every face of it the eye's line crosses is laid over the last, and seen along it
// (an arch's ghost from above along the tunnel, its voussoirs and spandrels one behind another) it reads as a stack of
// glass panes (from play, "also wth is this?"). A material marked here is drawn as the hall's roof is: of its layers
// the nearest alone at each pixel, at its own opacity (Bulwark's `ONE_LAYER`, `flagsOf` in engine/seeKinds.ts). Mark
// any blended stand-in for a solid thing, in any place: it needs no kind of see-through of its own. Loaded by a room's
// builder, which may run in a worker: it names nothing of the page.
import type { Material, Node } from '../engine/api/index.ts';

/** `material` marked as lying in layers: of what's drawn in it, the nearest layer alone is drawn at each pixel. */
export function inLayers<M extends Material>(material: M): M {
  material.userData.inLayers = true;
  return material;
}

/** The parts that are ghosts now (`Fading.show`). While one is in the frame the layers are drawn last of all, over the
 *  flames behind them (`SeeKinds.write`, which lets go of one that's no longer shown): a layer writes its depth before what
 *  blends is drawn, and the watch-fire behind the keep's ghost was coals alone. */
export const GHOSTS = new Set<Node>();

/** Whether `material` is marked as lying in layers (`inLayers`). */
export function liesInLayers(material: { userData?: Record<string, unknown> }): boolean {
  return material.userData?.inLayers === true;
}
