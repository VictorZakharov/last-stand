// What any of the keep's floors does with its shell (keepRoom.ts, floorPlace.ts): its windows lit by the hour, its walls
// met by a body, and which of its outer walls the camera stands past.
import { INSIDE } from '../../data/castleKeep';
import { Color, Maths, type LitMaterial } from '../../engine/api/index.ts';
import { hourNow } from '../../game/clock';
import { hullOf } from '../hull';
import type { BiomeLook } from '../props';
import { ROOM_LOOK } from '../rooms';
import { dayness } from '../villageSky';
import type { Wall } from '../wall';
import type { Solid } from './innerWalls';
import type { Side } from './outerWalls';

/** the lancets' glass by night and by day */
const GLASS = { night: new Color(0x0a1226), dim: 0.34, bright: 0.4 };
/** how far past a wall's inner face the eye stands before it's cut away (m) */
const OUTSIDE = 0.05;

/** A floor's light at the hour it is: its glass by the day outside, and the sky's light that comes in with it. */
export function byTheHour(glass: readonly { material: LitMaterial; day: Color }[], sky: { night: number; day: number }): BiomeLook {
  const day = dayness(hourNow());
  for (const { material, day: bright } of glass) {
    material.emissive.lerpColors(GLASS.night, bright, day);
    material.emissiveIntensity = Maths.lerp(GLASS.dim, GLASS.bright, day);
  }
  return {
    ...ROOM_LOOK, fog: { color: ROOM_LOOK.background, near: 34, far: 70 },
    hemi: { sky: 0xb4b4b8, ground: 0x9a7a60, intensity: Maths.lerp(sky.night, sky.day, day) },
    // (lit by its fires and candles at any hour: held to a dark night's targets, the hall lost a third of its light to his eyes.
    // A little past the shoulder's: the library's windows fill more of his frame through his eyes, and it lost 16% there)
    eyes: 1.15,
  };
}

/** `solids` met by a body. The outer walls bound the floor; an inner one is stood round by its own outline, by its hull. What
 *  bounds the floor is read by rays from the middle of the place, so an inner wall among it shut off all the floor it hides
 *  from there: half of each side room. */
export function meetWalls(wall: Wall, solids: readonly Solid[]): void {
  for (const { geometry, at, name, inner, aloft } of solids) {
    const hull = inner ? hullOf(geometry) : null;
    wall.addGeometry(hull?.geometry ?? geometry, at, false, aloft ? 'keep' : 'wall', hull?.planes, name, aloft);
  }
}

/** The outer walls an eye stands past. */
export function sidesPast(eye: Readonly<{ x: number; z: number }>): Record<Side, boolean> {
  return {
    north: -eye.z > INSIDE.z + OUTSIDE, south: eye.z > INSIDE.z + OUTSIDE,
    west: -eye.x > INSIDE.x + OUTSIDE, east: eye.x > INSIDE.x + OUTSIDE,
  };
}
