// The village's places of their own, each built by its file in world/places/ (its `build`, given the village as
// placeKit.ts says; its object, what the hero uses there, is its file in data/places/): a new place is a file in each
// folder, and touches neither world/village.ts nor a list. Built in their files' order where the village builds them,
// everything they add standing still but lights (world/village.ts `stillBuilt`).
import { offered, type BetaFeature } from '../core/betaFeatures';
import type { PlaceKit } from './placeKit';

interface PlaceModule {
  /** the beta feature it's part of (core/betaFeatures.ts): not built while that's off */
  beta?: BetaFeature;
  build: (kit: PlaceKit) => void;
  buildSteps?: (kit: PlaceKit) => Generator<void | PromiseLike<unknown>, void, undefined>;
}

/** each place's builder, by its file's name */
const PLACES = import.meta.glob<PlaceModule>('./places/*.ts', { eager: true });

/** Every place built into the village, yielding between places (and within large ones) so the loading screen stays responsive. */
export function* buildPlacesSteps(kit: PlaceKit): Generator<void | PromiseLike<unknown>, void, undefined> {
  for (const place of Object.values(PLACES).filter(offered)) {
    if (place.buildSteps) yield* place.buildSteps(kit);
    else place.build(kit);
    yield;
  }
}

/** Every place built into the village. */
export function buildPlaces(kit: PlaceKit): void {
  for (const _ of buildPlacesSteps(kit)) { /* run synchronously */ }
}
