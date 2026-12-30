// What a hands item covers of a hero's gear (his bracers, his gloves), apart from the rest of it: a part of its own over the
// same points, so it glows as that item does. Split where he's grown: the engine's pool draws each part by its own clusters.
import type { GrownBody, GrownBodyPart } from './growing';

const CLOTHES = 2;
const CUFFS = /^(forearm|hand|finger)/;

/** `body`'s parts with its gear (its second in cloth's kind) in two, where any of it is on his forearms (their twists' bones are
 *  numbered from `twists` on). */
export function cuffsApart({ parts, names }: GrownBody, twists: number): GrownBodyPart[] {
  const gear = parts.filter(({ kind }) => kind === CLOTHES)[1];
  if (!gear) return parts;
  const { mesh, joints, weights } = gear, { indices } = mesh, cuffs: number[] = [], rest: number[] = [];
  const share = (point: number): number => {
    let sum = 0;
    for (let at = 4 * point; at < 4 * point + 4; at++) {
      if (joints[at] >= twists || CUFFS.test(names[joints[at]] ?? '')) sum += weights[at];
    }
    return sum;
  };
  for (let at = 0; at < indices.length; at += 3) {
    const corners = [indices[at], indices[at + 1], indices[at + 2]];
    (corners.every((point) => share(point) > 0.5) ? cuffs : rest).push(...corners);
  }
  if (!cuffs.length) return parts;
  const over = (index: number[]): GrownBodyPart => ({ ...gear, mesh: { ...mesh, indices: Uint32Array.from(index) } });
  return parts.flatMap((part) => (part === gear ? [...(rest.length ? [over(rest)] : []), { ...over(cuffs), slot: 'hands' as const }] : [part]));
}
