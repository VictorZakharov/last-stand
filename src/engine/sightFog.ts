// The village's fog over what the hero can't see (core/sight.ts), handed to the engine each frame: the numbers of
// his sight, the rays cast round him while any of it is on, and the roofs' map when it changes. The engine fogs each
// surface by its own place as it's lit (Bulwark's gpu/sight.rs), where the game's own pass reads the scene's depth
// back: no pass of its own, and what's blended is fogged by where it is, not by what's behind it.
import type { DataTexture } from './api/index.ts';
import { mistView } from '../core/mist';
import { SIGHT, floorsPaintedNow, seenWithin } from '../core/sight';
import type { Core } from './core';
import { TUNE } from './globals';

/** how many floats the engine takes of it (Bulwark's `SIGHT_FLOATS`) */
const FLOATS = 16;

export class SightFog {
  private readonly numbers = new Float32Array(FLOATS);
  private readonly none = new Uint16Array(0);
  /** One stream per engine. Starting a tape needs a full snapshot even if the player hasn't moved. */
  private recipient: Core['engine'] | null = null;
  private cast = -1;
  private roofs = -1;
  /** the roofs' map with the floors' heights, two bytes a texel (Bulwark's `set_sight_roofs`) */
  private both: Uint8Array | null = null;

  constructor(private readonly core: Core) {}

  /** The frame's sight told; with `few`, a level's, the rays are read three times a surface where nine. */
  tell(few: boolean): void {
    // At eye level surfaces already fade into the air. A full-strength sight mask
    // would paint a dark band across that fade at the six-metre contour.
    // (a room's that hides whole, whole: at the village's share a black fog left a third of what it hides)
    const hides = SIGHT.uSightHides.value;
    const mix = seenWithin() !== null ? 1 - 0.9 * mistView.depth : TUNE.sightFog + (1 - TUNE.sightFog) * hides;
    const n = this.numbers, on = TUNE.sightFog > 0 ? SIGHT.uSightOn.value * mix : 0;
    const from = SIGHT.uSightFrom.value, door = SIGHT.uSightDoor.value;
    n[0] = from.x; n[1] = from.y; n[2] = on; n[3] = SIGHT.uSightShut.value;
    SIGHT.uSightSealed.value.toArray(n, 4);
    n[8] = door.x; n[9] = door.y; n[10] = door.z; n[11] = door.w;
    n[12] = SIGHT.uSightDoorOn.value; n[13] = few ? 1 : 0;
    // (a face turned to him read this far off itself: on it, the wall he stands against greyed along its length)
    n[14] = TUNE.sightOffFace;
    // (how much of what's unseen goes black, Bulwark's `sight[3].w`)
    n[15] = hides;
    const engine = this.core.engine;
    if (this.recipient !== engine) {
      this.recipient = engine;
      this.cast = this.roofs = -1;
    }
    const roofs = SIGHT.tSightRoofs.value as DataTexture;
    if (on > 0 && roofs.version !== this.roofs) {
      this.roofs = roofs.version;
      engine.set_sight_roofs(this.withFloors(roofs.image.data as Uint8Array), roofs.image.width);
      this.core.freshViews();
    }
    // Bulwark retains both rows for its GPU map and its CPU particle test. Only the numbers (e.g. a
    // doorway still opening) need to cross the bridge while the 16 KiB strip hasn't changed.
    const rays = SIGHT.tSight.value as DataTexture;
    const changed = on > 0 && rays.version !== this.cast;
    engine.set_sight(n, changed ? rays.image.data as Uint16Array : this.none);
    if (changed) {
      this.cast = rays.version;
      this.core.freshViews();
    }
  }

  /** The roofs' map as the engine takes it: alone, or with the floors' heights as each texel's second byte. */
  private withFloors(roofs: Uint8Array): Uint8Array {
    const floors = floorsPaintedNow();
    if (!floors) return roofs;
    const both = this.both ??= new Uint8Array(roofs.length * 2);
    for (let i = 0; i < roofs.length; i++) {
      both[i * 2] = roofs[i];
      both[i * 2 + 1] = floors[i];
    }
    return both;
  }
}
