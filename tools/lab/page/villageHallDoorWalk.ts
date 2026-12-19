// Walk through the open Hall of Heroes door under the player's own control, including from rest near each leaf.
import { cameraYaw, faceCamera, viewMode } from '../../../src/core/renderer';
import { HALL, TERRACE } from '../../../src/data/village';
import { G } from '../../../src/state';
import { stand } from './houses';
import type { Lab } from './lab';
import { unposed } from './unposed';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';

/** Metres from the sill (positive outside) and from the aisle's centre. */
const WALKS = [
  { outside: 1.6, across: [-0.55, 0, 0.55] },
  { outside: 0.05, across: [-0.55, 0.45, 0.55] },
  { outside: -0.45, across: [-0.45, 0.45] },
  { outside: -2, across: [-0.35, 0, 0.35], leaving: true },
];

/** Hold W through the entrance and back out. The canary walks into the right leaf on one restart. */
export async function hallDoorWalk(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const view = viewMode();
  const facing = cameraYaw() - Math.PI;
  const lines: string[] = [];
  const problems: string[] = [];
  let caught = false;
  try {
    await viewBy(lab, 'third');
    await unposed(async () => {
      for (const { outside, across, leaving } of WALKS) {
        const direction = leaving ? 0 : Math.PI;
        for (const offset of across) {
          const x = TERRACE.x + offset;
          const z = HALL.door + outside;
          await stand(lab, [x, z], direction);
          faceCamera(direction);
          if (Math.hypot(G.player.pos.x - x, G.player.pos.z - z) > 0.05) {
            throw new Error('lab: hero did not start at the hall door as placed');
          }
          const plant = canary && !leaving && outside < 0 && offset > 0;
          const key = plant ? 'd' : 'w';
          await lab.step(60, () => ({ keys: [key] }));
          const past = (HALL.door - G.player.pos.z) * (leaving ? -1 : 1);
          const line = `${key.toUpperCase()} ${leaving ? 'out' : 'in'} from (${x.toFixed(2)}, ${z.toFixed(2)}), `
            + `${past.toFixed(2)} m past the sill`;
          lines.push(line);
          if (!(past >= 1.5)) {
            if (plant) caught = true;
            else problems.push(line);
          }
        }
      }
      // A straight approach beside the stash can slide around the post. Walk across the aisle at the wood itself.
      for (const key of ['a', 'd']) {
        await stand(lab, [TERRACE.x, HALL.door - 0.7], Math.PI);
        faceCamera(Math.PI);
        await lab.step(30, () => ({ keys: [key] }));
        const across = (G.player.pos.x - TERRACE.x) * (key === 'a' ? -1 : 1);
        const line = `${key.toUpperCase()} against the door, ${across.toFixed(2)} m from the centre`;
        lines.push(line);
        if (!(across > 0.25 && across < HALL.doorHalf - G.player.radius)) problems.push(line);
      }
    });
  } finally {
    await viewBy(lab, view);
    faceCamera(facing);
  }
  return { lines, problems, caught: canary ? caught && !problems.length : null, moments: [] };
}
