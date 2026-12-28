// How the keep is seen through: a ghost strong enough to be a building, opened in a wide soft round about him. Thinned alike all
// over, as a turret or a roof is, one share had to do both: at a third it hung over the yard as a veil, at a sixth the plan on
// its foot read as a ruin with smudges over it (a review; from the owner: "we need better indication that its a keep, visually").
import { Vec3, Vec4, type Material, type Mesh, type Node } from '../../engine/api/index.ts';
import type { SeeThrough } from '../../core/seeThroughMarks';

/** how much of it is left at its faintest, about him, and at its strongest, away from him; and how far from him (m) the one
 *  begins to turn into the other, and has */
const OPENED = { about: 0.015, away: 0.34, from: 7, to: 17 };

/** The share the engine thins a kind like this by for `left` of it to be left: it takes the nearest layer for three, each
 *  thinned by its cube (Bulwark's `see_kept`). */
const thinnedTo = (left: number): number => 1 - Math.cbrt(1 - Math.cbrt(1 - left));

/** less than all of it at any time, so the engine draws it with the ghosts, after the flames behind it */
const GHOSTLY = 0.01;

/** its place in every line of sight: his, set by the camera (`core/seeThrough.ts`); the engine reads that one alone */
const focus = { value: new Vec3() };
// (one for the game: the engine keeps a place for each kind it's ever handed)
const KIND: SeeThrough = {
  focus, k: { value: new Vec4(OPENED.from, OPENED.to, 0, -1000) }, minY: { value: -1000 }, across: { value: 1 },
  whole: { value: 0 }, ramp: { value: 0.5 }, blended: true, oneLayer: true,
};

/** `twin`'s blended materials thinned so. */
export function opensRoundHim(twin: Node): void {
  twin.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    for (const material of [mesh.material].flat() as Material[]) {
      Object.defineProperty(material, 'seeThrough', { value: KIND, configurable: true });
    }
  });
}

/** How far it's opened, 0 (whole) to 1. */
export function openRoundHim(share: number): void {
  KIND.k.value.z = thinnedTo(OPENED.about) * share;
  KIND.whole.value = Math.max(GHOSTLY, thinnedTo(OPENED.away) * share);
}
