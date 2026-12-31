// `lab perf --partners k --partners-pictures`' check of the engine's pool of clusters (`heroClusters.ts`): one moment
// drawn twice, the heroes' merged slots by the pool at its finest level and then drawn whole as main draws them, the
// game's time held. Their pictures must be alike: the pool's levels are the slots' own indices and its cut leaves out
// only what the view can't hold, so any pixel apart past the frame's grain is a part of a hero the pool lost (a
// cluster cut by a ball its bone didn't carry, a level drawn with the wrong vertices) or drew where none is.
import { HERO_CLUSTERS } from '../../../src/entities/models/heroClusters';
import { HERO_LADDER } from '../../../src/entities/models/heroLadder';
import { RUST } from '../../../src/engine/index';
import { render } from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { changedPixels } from './changedPixels';
import { drawnCanvas, webGpuPixels } from './pixels';
import type { Lab, Pictured } from './lab';

/** the pool's most error a pixel while drawn at its finest: every thing on its level 0 */
const FINEST = 1e-6;
/** the most of the frame's pixels the two drawings may differ in past what the frame drawn whole twice at one
 *  moment differs in by itself (its grain, a flame). Fifteen heroes in the village read 0.15%, specks on their trim,
 *  embroidery, bevels and gems, the pool's pipelines made as the scene's: a draw order of the clusters against the
 *  slots', where two layers lie almost in one plane (not proven). The outlines left out of the mask read 1.12% */
const ALIKE = 0.003;

/** What the check found: the share of the frame apart, the share the frame drawn whole twice parts by itself, and
 *  both drawings pictured. */
export interface PoolAlike {
  share: number;
  floor: number;
  /** the share the pool's drawing parts from itself drawn again at the same moment */
  poolFloor: number;
  pictured: Pictured[];
  problems: string[];
}

/** The frame as drawn now, at the canvas's own pixels. */
function frameNow(): ImageData {
  render();
  const canvas = drawnCanvas();
  return webGpuPixels({ left: 0, top: 0, width: canvas.width, height: canvas.height });
}

/** A share as a percent, to a thousandth. */
function percent(share: number): string {
  return `${(share * 100).toFixed(3)}%`;
}

/** Every hero's slots handed to the pool or taken back, at once, as `HERO_CLUSTERS.on` says, and his pieces drawn
 *  apart told the ladder as it is now (`farDetail`): his merged slots take theirs as the frame is drawn. */
function switchEveryHero(): void {
  for (const hero of G.players) {
    (hero.heroAsOne as { switchClusters?: () => void }).switchClusters?.();
    hero.farDetail.update(G.camera.position.distanceTo(hero.obj.position));
  }
}

/** One moment drawn by the pool at its finest and whole; the pool, its pixels and the ladder left as they were. */
export async function poolAlike(lab: Lab): Promise<PoolAlike> {
  const was = { pool: HERO_CLUSTERS.on, ladder: HERO_LADDER.on };
  const bridge = RUST.bridge;
  if (!bridge)
    return { share: 0, floor: 0, poolFloor: 0, pictured: [], problems: ['the pool alike: no engine to draw with'] };
  try {
    bridge.setPoolPixels(FINEST);
    // (the ladder off for both drawings: with it on, the pieces drawn apart stood on their rungs in the pool's
    // drawing and whole in the other, 0.55% of the frame apart once perf waited the rungs out, #1587)
    HERO_LADDER.on = 0;
    switchEveryHero();
    render();
    const pooled = frameNow();
    const poolAgain = frameNow();
    const byPool = await lab.screenNow('one moment, the heroes by the pool at its finest');
    HERO_CLUSTERS.on = 0;
    switchEveryHero();
    const whole = frameNow();
    const byWhole = await lab.screenNow('the same moment, the heroes drawn whole');
    const pixels = pooled.width * pooled.height;
    const share = changedPixels(pooled, whole) / pixels;
    const floor = changedPixels(whole, frameNow()) / pixels;
    const poolFloor = changedPixels(pooled, poolAgain) / pixels;
    const problems = share > floor + ALIKE
      ? [`the pool at its finest parts from the heroes drawn whole in ${percent(share)} of the frame `
        + `(drawn whole twice, ${percent(floor)})`]
      : [];
    return { share, floor, poolFloor, pictured: [byPool, byWhole], problems };
  } finally {
    bridge.setPoolPixels(1);
    HERO_CLUSTERS.on = was.pool;
    HERO_LADDER.on = was.ladder;
    switchEveryHero();
  }
}
