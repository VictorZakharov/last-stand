// `lab village --only cameraStaysInHall`: over the shoulder in the hall with his back to a window, zoomed all the way
// out, the camera stays inside the room. The window's glass is see-through, so the wall left it out, and the camera's
// boom backed out through the window and showed him from outside (from play, "it should not zoom out outside the
// window in 3rd person"). Its glass is in the wall as what's flown into now (`hallSideWall` in world/village.ts).
// At the front, check the building's dimensions directly. A wall missing from the collision data also went
// undetected by a second cast against that data. The canary lets the boom through the walls and glass.
import { Vec3 } from './sceneApi.ts';

import type { Lab } from './lab';
import { G } from '../../../src/state';
import { boomStandsBehind, cameraTargetBoom, faceCamera, lookBy, viewMode, zoomBy } from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import { CHEST, CHRONICLE, HALL, TERRACE } from '../../../src/data/village';
import { groundHeight } from '../../../src/world/ground';
import * as world_ from '../../../src/world/village';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';

/** how far in from the window he stands (m), and the frames the camera is given to settle: 4 m in, the boom zoomed
 *  out rises to the window's height as it reaches the wall (nearer, it meets the wall under the window: 1.2 m in,
 *  the canary's camera stood inside with the glass let out) */
const IN_FROM_WINDOW = 4;
const SETTLE = 90;
/** where the east windows' glass stands, in the wall's middle (`hallSideWall` in world/village.ts) */
const GLASS_X = TERRACE.x + (HALL.half + HALL.inHalf) / 2;

/** The hall's windows as this commit has them (an A/B's other side may have none). */
type HallWindows = () => { sill: Vec3; out: Vec3; half: number; high: number }[];
const hallWindows = (world_ as { hallWindows?: HallWindows }).hallWindows;

/** On either side of the doorway the boom runs diagonally out through the stone. From the porch it runs in.
 *  In the middle, look down enough for the boom to meet the lintel above the open passage. */
const FRONT = [
  { name: 'Save Slots', x: CHRONICLE.x, z: HALL.inFront - 0.6, facing: Math.PI - 0.68, down: 0.08 },
  { name: 'stash', x: CHEST.x, z: HALL.inFront - 0.6, facing: Math.PI + 0.5, down: 0.08 },
  { name: 'portico', x: TERRACE.x - 4.4, z: HALL.door + 1.5, facing: 0, down: 0.1 },
  { name: 'lintel', x: TERRACE.x, z: HALL.inFront - 2.5, facing: Math.PI, down: 0.8 },
];

/** The camera stays on his side of the front wall and the window. */
export async function cameraStaysInHall(lab: Lab, canary: boolean): Promise<LightsChecked> {
  if (!hallWindows) {
    return { lines: ['camera in the hall: this commit has no windows'], problems: [], caught: null, moments: [] };
  }
  const east = hallWindows().filter((window) => window.out.x > 0);
  const window = east[Math.floor(east.length / 2)];
  const at = window.sill.clone().addScaledVector(window.out, -IN_FROM_WINDOW - (HALL.half - HALL.inHalf));
  at.y = groundHeight(at.x, at.z);
  const boom = cameraTargetBoom();
  const view = viewMode();
  boomStandsBehind(canary);
  try {
    G.player.walkTo = null;
    // (his back to the window: the camera behind him, toward it)
    const way = Math.atan2(-window.out.x, -window.out.z);
    G.player.place(at, way);
    await viewBy(lab, 'third');
    zoomBy(Math.log(CAMERA.third.maxBoom / cameraTargetBoom()) / Math.log(CAMERA.zoomStep));
    faceCamera(way);
    await lab.step(SETTLE);
    const past = G.camera.position.x - GLASS_X;
    const where = past > 0 ? `${past.toFixed(2)} m past` : `${(-past).toFixed(2)} m inside`;
    const line = `camera in the hall, his back to a window zoomed out: ${where} the window's glass`;
    const problems = past > 0 ? [`${line}: it backed out through the window`] : [];
    const lines = [line];
    const moments = canary ? [] : [await lab.screen('camera in the hall', [line])];
    zoomBy(Math.log(CAMERA.third.boom / cameraTargetBoom()) / Math.log(CAMERA.zoomStep));
    for (const { name, x, z, facing, down } of FRONT) {
      G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
      faceCamera(facing);
      lookBy(0, -Math.PI / CAMERA.lookSpeed);
      lookBy(0, (down - CAMERA.third.minPitch) / CAMERA.lookSpeed);
      await lab.step(SETTLE);
      if (Math.hypot(G.player.pos.x - x, G.player.pos.z - z) > 0.1) throw new Error(`lab: moved off the spot at ${name}`);
      const eye = G.camera.position.z;
      const gap = z < HALL.inFront ? HALL.inFront - eye : eye - HALL.door;
      const said = `camera at ${name}: ${gap.toFixed(2)} m clear of the Hall's front wall`;
      lines.push(said);
      if (!(gap > 0)) problems.push(said);
      if (!canary) moments.push(await lab.screen(`Hall by ${name}`, [said]));
    }
    if (canary) return { lines, problems: [], caught: problems.length === FRONT.length + 1, moments: [] };
    return { lines, problems, caught: null, moments };
  } finally {
    boomStandsBehind(false);
    zoomBy(Math.log(boom / cameraTargetBoom()) / Math.log(CAMERA.zoomStep));
    await viewBy(lab, view);
  }
}
