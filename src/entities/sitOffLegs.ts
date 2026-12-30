// What stands on the ground by him as he sits is held out of his legs. Its motions were posed on the heroes' own rigs, a
// bow's string a finger from a boot; in grown clothes (models/person/heroBody.ts) his boots and trousers are thicker, and
// the string went through his left boot from cuff to sole.
import { Mesh, Vec3, type Node, type Quat } from '../engine/api/index.ts';
import type { Joints } from './models/rig';
import { strapGives } from './models/shieldStrap';

/** How far from its bones each part of his legs reaches as he's dressed (m, at the rig's own size): on his root's
 *  `userData.legsReach`, none on the rigs the motions were posed on. */
export interface LegsReach { thigh: number; shin: number; foot: number; /** his thigh as he stands, his coat hanging over it */ coat: number }

/** `clear`: how far off his legs it's kept, and `eases`: from how far off that it begins to be (m); `most`: the most it's
 *  held out; `apart`: how close along it the places are that are kept so: a string has corners at its ends alone */
const HELD = { clear: 0.012, eases: 0.03, most: 0.2, apart: 0.05 };
/** his foot's line in his ankle's frame, heel to toe (m) */
const FOOT = [new Vec3(0, -0.035, -0.04), new Vec3(0, -0.035, 0.15)] as const;

/** Places all along `node` as drawn, by `own` (what takes the world to its own frame), no two within `apart`. */
export function alongIt(node: Node, own: (world: Vec3) => Vec3): Vec3[] {
  const found = new Map<string, Vec3>(), [a, b, at] = [new Vec3(), new Vec3(), new Vec3()];
  node.traverseVisible((part) => {
    if (!(part instanceof Mesh)) return;
    const { attributes: { position }, index } = part.geometry, corners = index?.count ?? position.count;
    const cornerOf = (k: number, out: Vec3): Vec3 =>
      own(out.fromBufferAttribute(position, index ? index.getX(k) : k).applyMatrix4(part.matrixWorld));
    for (let k = 0; k < corners; k++) {
      cornerOf(k, a);
      cornerOf(k % 3 === 2 ? k - 2 : k + 1, b);
      const steps = Math.max(1, Math.ceil(a.distanceTo(b) / HELD.apart));
      for (let step = 0; step < steps; step++) {
        at.lerpVectors(a, b, step / steps);
        const cell = `${Math.round(at.x / HELD.apart)} ${Math.round(at.y / HELD.apart)} ${Math.round(at.z / HELD.apart)}`;
        if (!found.has(cell)) found.set(cell, at.clone());
      }
    }
  });
  return [...found.values()];
}

interface Leg { a: Vec3; b: Vec3; reach: number }
const _on = new Vec3(), _line = new Vec3(), _off = new Vec3(), _at = new Vec3();

function legsOf(j: Joints, reach: LegsReach): Leg[] {
  const scale = j.root.getWorldScale(_line).x, place = (node: Node): Vec3 => new Vec3().setFromMatrixPosition(node.matrixWorld);
  return ([[j.thighL, j.kneeL, j.ankleL], [j.thighR, j.kneeR, j.ankleR]] as const).flatMap(([thigh, knee, ankle]) => [
    { a: place(thigh), b: place(knee), reach: reach.thigh * scale },
    { a: place(knee), b: place(ankle), reach: reach.shin * scale },
    { a: FOOT[0].clone().applyMatrix4(ankle.matrixWorld), b: FOOT[1].clone().applyMatrix4(ankle.matrixWorld), reach: reach.foot * scale },
  ]);
}

/** How far over the ground (m, the world, into `out`) what's at `at` turned by `turn`, its places `along` it, goes to be
 *  clear of his legs: straight out from the one it's furthest in, then from the next it's in there. */
export function outOfLegs(along: readonly Vec3[], at: Vec3, turn: Quat, j: Joints, reach: LegsReach, out: Vec3): Vec3 {
  out.set(0, 0, 0);
  const legs = legsOf(j, reach);
  for (let round = 0; round < 3; round++) {
    let most = 0;
    const goes = new Vec3();
    for (const own of along) {
      _at.copy(own).applyQuaternion(turn).add(at).add(out);
      for (const { a, b, reach: r } of legs) {
        _line.subVectors(b, a);
        _on.copy(a).addScaledVector(_line, Math.min(1, Math.max(0, _off.subVectors(_at, a).dot(_line) / _line.lengthSq())));
        _off.subVectors(_at, _on);
        const level = Math.hypot(_off.x, _off.z);
        if (level < 1e-4 || Math.abs(_off.y) >= r + HELD.clear) continue;
        // (over the ground alone: up, it would leave it)
        const over = strapGives(Math.sqrt((r + HELD.clear) ** 2 - _off.y ** 2) - level, HELD.eases);
        if (over <= most) continue;
        most = over;
        goes.set(_off.x / level, 0, _off.z / level).multiplyScalar(over);
      }
    }
    if (most < 5e-4) break;
    out.add(goes);
  }
  return out.multiplyScalar(Math.min(1, HELD.most / Math.max(1e-6, out.length())));
}
