// Compare Bulwark's moving shadow layer over a cached village against a full redraw of the same pose.
// The canary omits the hero's shadow while leaving the hero in the picture.
import { Mesh, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { holdHour } from '../../../src/game/clock';
import { faceCamera, render } from '../../../src/core/renderer';
import { groundHeight } from '../../../src/world/ground';
import { RUST } from '../../../src/engine';
import { villageObject } from '../../../src/game/village';
import type { Spot } from '../../../src/data/village';
import { drawFrame } from './light';
import { changedShare, viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';

/** the frames given after a move or a switch, for the map and what's eased to settle */
const SETTLE = 30;
/** the hour the sun's shadow is read at */
const NOON = 12;
/** the most of the frame that may differ between the map kept and redrawn whole */
const MOST_CHANGED = 0.002;
/** the least the canary's left-out hero must change */
const CANARY_LEAST = 0.0005;
/** where he stands: the square, then a walk off it */
const SPOTS: Spot[] = [[2, 3], [-4, 4]];

/** Skip casting on the actual hero meshes, including those that would cast under the castAll switch. */
function omitHeroShadow(): () => void {
  const restore: (() => void)[] = [];
  G.player.obj.traverse(mesh => {
    if (!(mesh instanceof Mesh) || !(mesh.castShadow || mesh.receiveShadow)) return;
    const { castShadow, receiveShadow } = mesh;
    restore.push(() => {
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
    });
    mesh.castShadow = mesh.receiveShadow = false;
  });
  return () => { for (const reset of restore) reset(); };
}

/** The frame at `spot` with the map kept and then redrawn whole, at one moment (the grass and the water move between
 *  frames: two frames apart, 58% of the frame differed with nothing changed): the share of it that changed. */
async function keptAgainstWhole(lab: Lab, [x, z]: Spot, canary: boolean, counts: string[]): Promise<number> {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), Math.PI);
  faceCamera(Math.PI);
  const bridge = RUST.bridge;
  if (!bridge) throw new Error('lab: village: no renderer');
  const drawing = lab.drawing;
  const turns = RUST.tune.shadowTurns;
  const camera = G.arena.moon.shadow.camera;
  const right = camera.right;
  let restore: (() => void) | undefined;
  try {
    lab.drawing = true;
    RUST.tune.shadowTurns = 0;
    if (canary) restore = omitHeroShadow();
    await lab.step(SETTLE);
    const kept = drawFrame(lab);
    const cached = bridge.stats.shadowTriangles;
    restore?.();
    restore = undefined;
    // Bulwark keys the map by its projection. Render once with a different frustum, then
    // restore the original. Nothing in the simulation advances between these three frames.
    camera.right = right + 1;
    render();
    camera.right = right;
    const whole = drawFrame(lab);
    const full = bridge.stats.shadowTriangles;
    counts.push(`${cached}/${full}`);
    if (full <= 0 || cached >= full * 0.6) {
      throw new Error(
        `lab: village: expected cached then full sun shadow at ${x},${z}, saw ${cached}/${full} triangles`
      );
    }
    return changedShare(kept, whole);
  } finally {
    restore?.();
    camera.right = right;
    camera.updateProjectionMatrix();
    RUST.tune.shadowTurns = turns;
    lab.drawing = drawing;
  }
}

/** The map kept and redrawn whole read alike wherever he stands, and with the chest's lid opened. */
export async function sunShadowKept(lab: Lab, canary: boolean): Promise<LightsChecked> {
  holdHour(NOON);
  await viewBy(lab, 'third');
  const read = (share: number): string => `${(share * 100).toFixed(2)}%`;
  const lines: string[] = [];
  const problems: string[] = [];
  try {
    const counts: string[] = [];
    const shares: number[] = [];
    for (const spot of SPOTS) shares.push(await keptAgainstWhole(lab, spot, canary, counts));
    const stand = villageObject('chest')?.stand;
    if (!stand) throw new Error('lab: village: no chest to stand by');
    shares.push(await keptAgainstWhole(lab, stand, canary, counts));
    lines.push(`the sun's shadow kept against redrawn whole, the frame changed: ${shares.map(read).join(', ')}`);
    lines.push(`Sun shadow triangles, cached/full: ${counts.join(', ')}`);
    const most = Math.max(...shares);
    if (canary) return { lines, problems: [], caught: most > CANARY_LEAST, moments: [] };
    if (most > MOST_CHANGED) problems.push(`${lines[0]}: over ${read(MOST_CHANGED)}`);
    return { lines, problems, caught: null, moments: [] };
  } finally {
    holdHour(null);
    await viewBy(lab, 'top');
  }
}
