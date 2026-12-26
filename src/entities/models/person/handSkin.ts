// The skin of a hand of a man's own body, as points on its bones: read against what he lays the hand on or reaches past,
// so it lies on it, not in it.
import { type Bone, type Mat4, Vec3 } from '../../../engine/api/index.ts';
import type { GrownBody } from './growing';

/** The points of a hand's skin one bone moves most, in its frame, the ball they're all in, and which digit's they are (1
 *  his thumb to 5 his little finger; 0 his palm's). */
export interface SkinOn { bone: Bone; at: Vec3[]; middle: Vec3; reach: number; digit: number }

/** The skin of `body`'s hand on `side`, about one point every `apart` (its own metres) on each bone: placed by their
 *  bones alone, they're the skin as drawn where one bone moves it (the pads, the palm), to a millimetre at a knuckle. */
export function handSkin(body: GrownBody, bones: readonly Bone[], inverses: readonly Mat4[], side: 'L' | 'R', apart: number): SkinOn[] {
  const { names, parts } = body;
  const digits = names.map((name) => (name === `hand.${side}` ? 0 : Number(new RegExp(`^finger(\\d)-\\d\\.${side}$`).exec(name)?.[1] ?? -1)));
  const found = new Map<number, { on: SkinOn; cells: Set<string> }>(), point = new Vec3();
  for (const { mesh: { positions }, joints, weights } of parts) {
    for (let vertex = 0; vertex < positions.length / 3; vertex++) {
      let most = 4 * vertex;
      for (let k = most + 1; k < 4 * vertex + 4; k++) if (weights[k] > weights[most]) most = k;
      const joint = joints[most];
      if (!(digits[joint] >= 0)) continue;
      let kept = found.get(joint);
      if (!kept) {
        const on = { bone: bones[joint], at: [], middle: new Vec3(), reach: 0, digit: digits[joint] };
        found.set(joint, kept = { on, cells: new Set() });
      }
      point.fromArray(positions, 3 * vertex).applyMatrix4(inverses[joint]);
      const cell = `${Math.floor(point.x / apart)},${Math.floor(point.y / apart)},${Math.floor(point.z / apart)}`;
      if (kept.cells.has(cell)) continue;
      kept.cells.add(cell);
      kept.on.at.push(point.clone());
    }
  }
  return [...found.values()].map(({ on }) => {
    for (const at of on.at) on.middle.addScaledVector(at, 1 / on.at.length);
    for (const at of on.at) on.reach = Math.max(on.reach, at.distanceTo(on.middle));
    return on;
  });
}
