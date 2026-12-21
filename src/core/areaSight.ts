// An area's visibility from above. The area owns its geometry and its choice of fog. The same rays drive
// both the fog and the surfaces that open over visible floors.
import type { Vec4 } from '../engine/api/index.ts';
import { seeFrom, sightWalls, SIGHT, type SightDoor, type SightRoof, type SightWall } from './sight';

/** Keep this object for the area's lifetime. Replace it when its static geometry changes. */
export interface AreaSight {
  walls: readonly SightWall[];
  doors?: readonly SightDoor[];
  roofs?: readonly SightRoof[];
  /** Bounds of a building whose interior stays sealed when the watcher is outside. */
  sealed?: Vec4;
  /** Heights for covers over stairs or uneven floors, in metres. Omit for flat ground. */
  floorAt?: (x: number, z: number) => number;
  /** Grey eases with the camera. Black conceals everything beyond sight throughout a transition. */
  fog?: 'grey' | 'black';
  /** True while a cut is still fading, excluding parts that stay cut in a settled close view. */
  cut?: () => boolean;
}

/** For the lab, reproduce the old reveal during a glide, fog in close views, or grey leakage. */
export const ROOM_FOG = { eased: false, always: false, greys: false };

let active: AreaSight | null = null;
const EASE_RATE = 3;

/** Switch maps only on entry. A black veil must cover the very first frame of a glide and the last
 *  frame of the cut, even when the camera itself has already settled. */
export function updateAreaSight(area: AreaSight, x: number, z: number, top: boolean, share: number, dt: number): void {
  if (active !== area) {
    sightWalls(area.walls, area.sealed ?? null, area.roofs ?? [], area.doors, area.floorAt);
    active = area;
    SIGHT.uSightDoorOn.value = 0;
    SIGHT.uSightShut.value = 0;
  }
  const black = area.fog === 'black';
  SIGHT.uSightHides.value = black && !ROOM_FOG.greys ? 1 : 0;
  if (black && !ROOM_FOG.eased) {
    const hidden = ROOM_FOG.always || top || share > 0 || area.cut?.();
    seeFrom(x, z, hidden ? 1 : 0, 1, dt);
  } else {
    seeFrom(x, z, share, Math.min(1, EASE_RATE * dt), dt);
  }
}
