// Where `lab castlecamera` stands him on the keep's roof (its plan: src/data/castleRoof.ts): each side of the walk
// round its slates, by the hatch, under the roofed turrets, on the steps up to the open ones and out on those.
import { KEEP } from '../../../src/data/castlePlan';
import { HATCH, OPEN_TOPS, roofAt, topSteps } from '../../../src/data/castleRoof';
import type { Stand } from './castleCamera';

/** The stands about the roof, each a name and how far from the keep's middle, east and south (m). */
export function roofStands(): Stand[] {
  const spots: [string, number, number][] = [
    ['by the hatch', HATCH.x + 1.4, HATCH.z + HATCH.deep + 0.9],
    ['north of the slates', 6, -10.6],
    ['east of the slates', 15.4, 1],
    ['south of the slates', 2, 12],
    ['west of the slates', -15.4, -2],
    ['under the roofed turret by the hatch', -13.6, -11.2],
    ['under the roofed turret over the door', 13.4, 11.4],
  ];
  for (const top of OPEN_TOPS) {
    const name = top.sx < 0 ? 'the south-west turret' : 'the north-east turret';
    const { x, head, foot } = topSteps(top);
    spots.push([`on the steps up to ${name}`, x, (head + foot) / 2]);
    spots.push([`on ${name}`, top.sx * KEEP.turret.x, top.sz * KEEP.turret.z]);
  }
  return spots.map(([name, left, out]) => {
    const [x, z] = [KEEP.x + left, KEEP.z + out];
    const floor = roofAt(x, z);
    if (floor === null) throw new Error(`lab: castlecamera: no roof ${name}`);
    return { name: `on the roof, ${name}`, x, z, floor };
  });
}
