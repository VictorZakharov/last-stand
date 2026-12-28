// The two roller ways have a common follower under the chest. Released of
// its weight, it rises until the iron ways line up, then the stops drop.
// All movement is read from the load positions, including seeking a film.
import { InstancedMesh, Mat4, Node, Quat, Vec3 } from '../../engine/api/index.ts';
import { cylinder } from '../../engine/api/shapes/index.ts';
import { clamp } from '../../util';
import { mergeRoom } from '../rooms';
import { board, framed } from './joinery';
import { pole } from './kit';
import type { CastleMats } from './mats';
import { atTail, easeIn } from './unload';

const end = atTail('sack', 65), back = atTail('sack', 0);
const slope = (back.y - end.y) / (end.z - back.z);
const up = (z: number) => end.y + (end.z - z) * slope;
const R = 0.0124, pitch = (end.z - back.z) / 10;
const first = back.z - pitch * 12, count = 26;
const pivot = first + 16.5 * pitch;
const low = first - 0.016, high = first + (count - 1) * pitch + 0.016;
const along = new Vec3(1, 0, 0);
const plane = Math.hypot(1, slope);

/** Only a roller under a parcel turns. The cask is itself rolling on its
 * hoops, so the surface touching a roller under it is stationary. */
function under(z: number, start: number, now: number, span: number): number {
  return Math.max(0, Math.min(now, z + span) - Math.max(start, z - span));
}

/** The last bank and its bearing rails rise together under the two skids. */
export function rollerWays(bed: Node, m: CastleMats, floor: number) {
  const rollers = new InstancedMesh(cylinder(R, R, 0.322, 12).rotateZ(Math.PI / 2), m.planks, 2 * count);
  rollers.name = 'ash rollers';
  rollers.castShadow = rollers.receiveShadow = true;
  rollers.frustumCulled = false;
  bed.add(rollers);
  const frame = framed(bed, 0, 0, 0);
  const follower = framed(bed, 0, 0, 0);
  follower.name = 'rear roller frame';
  const stops = framed(bed, 0, 0, 0);
  const brake = framed(bed, 0, 0, 0);
  const upper = (pivot + low) / 2, lower = (pivot + high) / 2;
  const pin = lower - high - 0.0008;
  for (const x of [-end.x, end.x]) {
    for (const edge of [x - 0.17, x + 0.17]) {
      // A long bearing strip on each side takes the ends of the rollers.
      const way = framed(frame, edge, up(upper), -upper);
      way.rotation.x = -Math.atan(slope);
      board(way, 0.019, 0.021, (pivot - low) * plane - 0.002, 0, -0.025, 0, m.timber, { ease: 0.002 });
      board(follower, 0.019, 0.021, high - pivot - 0.002, edge, -0.025, 0, m.timber, { ease: 0.002 });
      for (const z of [low + 0.04, upper, pivot - 0.04]) {
        board(frame, 0.016, up(z) - floor + 0.006, 0.028, edge, floor - 0.027, -z, m.iron);
      }
      for (const z of [lower - 0.109, lower + 0.109]) {
        board(follower, 0.013, 0.048, 0.021, edge, -0.069, lower - z, m.iron);
      }
    }
    // The pivots sit between the last roller and the tail trim. The plates
    // lie flat under the chest skids until the frame comes up.
    pole(follower, new Vec3(x - 0.174, -0.009, pin), new Vec3(x + 0.174, -0.009, pin), 0.0042, m.iron);
    board(stops, 0.158, 0.078, 0.012, x, -0.008, -(back.z + 3.5 * pitch), m.iron);
  }
  board(brake, 0.151, 0.071, 0.012, -end.x, -0.01, -(back.z - 5.5 * pitch), m.iron);
  mergeRoom(frame);
  mergeRoom(follower);
  mergeRoom(stops);
  const chock = (x: number, length: number, name: string) => {
    const leaf = framed(follower, x, -0.009, pin);
    board(leaf, 0.294, length, 0.007, 0, 0, 0, m.iron, { ease: 0.0005 }).name = name;
    return leaf;
  };
  const cask = chock(end.x, 0.0693, 'cask stop');
  const parcel = chock(-end.x, 0.055, 'parcel stop');
  const mat = new Mat4(), q = new Quat(), p = new Vec3(), size = new Vec3(1, 1, 1);
  let previous = NaN;
  return (time: number) => {
    // No instance uploads while stationary, including the full journey.
    const at = clamp(time, 59.85, 124);
    if (at === previous || (previous >= 64 && previous <= 120 && at >= 64 && at <= 120)) return;
    previous = at;
    const raised = easeIn(at, 59.85, 61.5);
    follower.position.set(0, floor + raised * (up(lower) - floor), -lower);
    follower.rotation.x = -Math.atan(slope * raised);
    // The cask bears on both hoops. The short plate tips further forward
    // when the second brake releases the narrower bottle basket.
    cask.rotation.x = -Math.PI / 2 * (1 - raised) + 0.745 * raised;
    parcel.rotation.x = -Math.PI / 2 * (1 - raised) + 0.217 * raised + 0.168 * easeIn(at, 120, 121);
    stops.position.y = up(back.z + 3.5 * pitch) - 0.086 * easeIn(at, 61.5, 62);
    brake.position.y = up(back.z - 5.5 * pitch) - 0.082 * easeIn(at, 120, 121);
    const sack = atTail('sack', at), basket = atTail('basket', at);
    for (let i = 0; i < count; i++) {
      const z = first + i * pitch;
      const y = z < pivot ? up(z) : floor + raised * (up(z) - floor);
      const distance = under(z, back.z, sack.z, 0.092) + under(z, 1.145, basket.z, 0.11);
      for (let k = 0; k < 2; k++) {
        p.set(k ? end.x : -end.x, y - R * plane, -z);
        const spin = k ? 0 : -distance * plane / R;
        q.setFromAxisAngle(along, spin + i * 0.13);
        rollers.setMatrixAt(i * 2 + k, mat.compose(p, q, size));
      }
    }
    rollers.instanceMatrix.needsUpdate = true;
  };
}
