// Where the village's name is measured (`lab wind`, `lab crest`): the hero stood so only the square's still paving lies
// behind it. The boot stands him anywhere (the fountain, the campfire, a gate), and `wind` failed by where: a flame
// behind the W moved between its two pictures, 0.9 to 1.1% of the logo's pixels, the logo itself the same.
import { standAt } from './decorStand';
import type { Lab } from './lab';

/** south of the square looking north, the fountain's rim above the name and the campfire well off to the left */
const QUIET = { x: 0, z: 9, facing: Math.PI };

/** The hero stood where nothing behind the village's name moves. */
export async function standQuiet(lab: Lab): Promise<void> {
  await standAt(lab, QUIET.x, QUIET.z, QUIET.facing);
}
