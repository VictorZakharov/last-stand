// The line a blow leaves on the body it met: where the plane the weapon cuts in crosses the body's front.
import { Vec3 } from '../engine/api/index.ts';

/** how much of its motion must go across the body for that to say the line, and how much of a plane has to be left (0..1) */
const ACROSS = 0.6, TOLD = 0.35;

/**
 * The way a cut runs over a body's front (a unit vector, across `into`): the way the weapon goes over it, or, driven into
 * it, the plane of its length and its motion. By its motion alone, a blade driven straight into the one ahead gave any
 * line at all, and its gash ran from neck to thigh under a cut across; by the plane alone, a blade upright before his eyes,
 * whose plane faces him, split a skull down the middle as it went across.
 * @param way the way the weapon goes where it lands
 * @param into the way from who strikes into the body
 * @param length the weapon's own way, from its grip to its head (none known: its motion tells)
 */
export function cutLine(way: Vec3, into: Vec3, length?: Vec3): Vec3 {
  const line = new Vec3().copy(way).addScaledVector(into, -way.dot(into));
  if (line.length() > ACROSS) return line.normalize();
  const from = (other: Vec3): boolean => {
    const plane = new Vec3().crossVectors(other, way);
    plane.addScaledVector(into, -plane.dot(into));
    if (plane.length() < TOLD) return false;
    line.crossVectors(plane, into).normalize();
    return true;
  };
  // (a thrust goes along its own length, and leaves none: then its motion across the body, else a level line)
  if (!(length && from(length)) && !from(into)) line.set(into.z, 0, -into.x).normalize();
  return line.dot(way) < 0 ? line.negate() : line;
}
