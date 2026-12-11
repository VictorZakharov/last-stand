// `lab trialglow`'s spots (round 27, Kenneth of the stone on its dais and of the stair up out of the tunnel: "this is
// too bright. We have lab for brightness, add something like that", "same thing here, also too bright"): the frame as
// the player sees it from where he stands at each, over his shoulder, the eye's adaptation let settle, read for the
// share of it blown (its brightest channel `BLOWN` of white or more) and its brightest. Each must stay under
// `MOST_BLOWN`: its canary brightens the stone's glow and the mist up the stair, which must be caught.
import type { Lab, Pictured } from './lab';
import { drawFrame, topLight, type Canvas } from './light';
import { stand, viewAs } from './houses';
import { G } from '../../../src/state';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { CLIMB, STONE } from '../../../src/data/houses/trials';
import { GLOW_LIGHT } from '../../../src/world/houses/trials';
import type { Mesh, Node, UnlitMaterial } from '../../../src/engine/api/index.ts';

/** A place the player stands at in the chamber, looking at what glows there. */
interface Spot { name: string; at: readonly [number, number]; toward: readonly [number, number]; glows: string[] }

/** where he stands at the stone (before it, the way he comes up to it, as he presses Begin) and at the stair up's
 *  foot, looking up it into its mist; and what glows there by name (lights and meshes), for the canary */
const SPOTS: readonly Spot[] = [
  { name: 'the stone on its dais', at: [STONE.x + 1.2, STONE.z + 3.6], toward: [STONE.x, STONE.z],
    glows: ['stone glow'] },
  { name: 'the stair up into its mist', at: [CLIMB.stand[0] + 2.4, CLIMB.stand[1]],
    toward: [CLIMB.at[0] - 4, CLIMB.at[1]], glows: ['tunnel mist'] },
];
/** a pixel whose brightest channel is this bright or more (linear light, about 0.77 as shown) is blown: the mist's
 *  white and the altar's cyan alike, which the light of all three channels together read under 0.85 and the brightest
 *  channel at 0.8 read as 0.09% of the stair's frame, its white hole near 0.7 */
const BLOWN = 0.55;
/** the most of the frame that may be blown (round 26 read 3.06% at the stone and 2.90% up the stair; the stone's own
 *  veins and rings, meant to burn, are some 1.6%) */
const MOST_BLOWN = 0.02;
/** the frames he's let stand for the eye to adapt */
const ADAPT_FRAMES = 90;
/** how much the canary brightens what glows */
const CANARY_BRIGHTER = 4;

/** What a frame was read to hold. */
interface Bright { blown: number; brightest: number }

/** The share of the frame blown and its brightest pixel. */
function brightIn(frame: Canvas): Bright {
  let blown = 0, brightest = 0;
  const count = frame.pixels.length / 4;
  for (let at = 0; at < frame.pixels.length; at += 4) {
    const light = topLight(frame, at);
    if (light >= BLOWN) blown++;
    brightest = Math.max(brightest, light);
  }
  return { blown: blown / count, brightest };
}

/** The canary: the stone's glow (its light set every frame from `GLOW_LIGHT`) and each mesh named's colour brighter,
 *  put back by the function returned. */
function brightened(group: Node, names: readonly string[]): () => void {
  const undo: (() => void)[] = [];
  for (const name of names) {
    if (name === 'stone glow') {
      const was = { ...GLOW_LIGHT };
      GLOW_LIGHT.rest *= CANARY_BRIGHTER;
      GLOW_LIGHT.swell *= CANARY_BRIGHTER;
      undo.push(() => Object.assign(GLOW_LIGHT, was));
      continue;
    }
    const found = group.getObjectByName(name);
    if (!found) throw new Error(`lab: trialglow: the chamber has nothing named "${name}"`);
    const look = (found as Mesh).material as UnlitMaterial;
    const was = look.color.clone();
    look.color.multiplyScalar(CANARY_BRIGHTER);
    undo.push(() => look.color.copy(was));
  }
  return () => undo.forEach((put) => put());
}

/** He stands at the spot facing what glows, the camera over his shoulder, and the eye adapts. */
async function standAt(lab: Lab, spot: Spot): Promise<void> {
  const facing = Math.atan2(spot.toward[0] - spot.at[0], spot.toward[1] - spot.at[1]);
  await stand(lab, spot.at, facing);
  await viewAs(lab, 'third');
  faceCamera(facing);
  settleCamera(G.player.pos);
  await lab.step(ADAPT_FRAMES);
}

/** A reading in a line. */
const said = (bright: Bright): string =>
  `${(bright.blown * 100).toFixed(2)}% of the frame blown, the brightest ${bright.brightest.toFixed(2)}`;

/** Each spot read as the player sees it, its line, its problem if blown past its limit, and its picture. */
export async function chamberSpots(lab: Lab, group: Node, canary: boolean, lines: string[], problems: string[],
  moments: Pictured[]): Promise<void> {
  for (const spot of SPOTS) {
    const putBack = canary ? brightened(group, spot.glows) : null;
    try {
      await standAt(lab, spot);
      drawFrame(lab);
      const bright = brightIn(drawFrame(lab));
      lines.push(`${spot.name}${canary ? ' (canary, brightened)' : ''}: ${said(bright)}`);
      const blown = bright.blown > MOST_BLOWN;
      if (blown && !canary) problems.push(`${spot.name}: too bright (${said(bright)})`);
      if (!blown && canary) problems.push(`${spot.name}: canary missed (${said(bright)})`);
      if (!canary) moments.push(await lab.screen(`trialglow-${spot.glows[0].replace(/ /g, '-')}`,
        [`${spot.name}, over his shoulder`]));
    } finally {
      putBack?.();
    }
  }
  await viewAs(lab, 'top');
}
