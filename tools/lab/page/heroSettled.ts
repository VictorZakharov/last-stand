// A hero drawn as he stays, before a frame of him is read. A slot of his merged body (`heroAsOne.ts`) isn't drawn one
// way from the start: merged, it draws a rung of the ladder; its fewer triangles are made over the next frames; then a
// worker cuts them into clusters, and once its answer comes the engine's pool draws the slot, at a level it picks
// itself (`heroClusters.ts`). The answer comes only as the browser is let go, which a stepped frame never does, so
// two frames of one moment showed him one way and the other by what had let the browser go between them: the checks
// run before (`village --only heroKeptThroughSwap`), or a pipeline compiled on a loaded PC (`herolooks --brims`).
import type { Lab } from './lab';
import { CLUSTERS_SAID } from '../../../src/entities/models/heroClusters';
import { engineWorkDone } from '../../../src/engine/pipelinesAside';
import { G } from '../../../src/state';
import { drawNow } from './light';
import { Mesh, type Geometry } from './sceneApi.ts';
import { RUST } from '../../../src/engine';

/** Body pieces sewn by the people worker. They go directly to the cluster pool outside heroAsOne.
 *  Keep mesh and geometry identity so a gear swap that rebuilds either is counted as work. */
export function dressedInPool(): Map<Mesh, Geometry> {
  const pieces = new Map<Mesh, Geometry>();
  G.player.obj.traverseVisible(piece => {
    if (piece instanceof Mesh && / dressed \d+$/.test(piece.name) && RUST.bridge?.clustersDrawn(piece.geometry)) {
      pieces.set(piece, piece.geometry);
    }
  });
  return pieces;
}

/** the most frames he's given to settle, the browser let go after each */
const SETTLED_WITHIN = 600;
/** The frames drawn once he has. The lamps' maps of what moves are drawn again every 12th frame while all of it stands
 *  still (`moved` in src/engine/lampShadows.ts), so by night a frame read sooner has the shadow, on his own chest, of
 *  how he was drawn before. */
const LANDED_FRAMES = 14;

/** What of a hero's merged body says how it's drawn (his own say of it is private to him). */
interface MergedSaid {
  merged: boolean;
  /** every slot's fewer triangles made, or none worth making */
  detailSettled: boolean;
  /** every slot the pool can draw drawn by it */
  clustersSettled: boolean;
}

/** Whether nothing of how he's drawn is still to come: merged, his rungs made, and no clusters still being cut. */
function isSettled(lab: Lab): boolean {
  const hero = lab.player.heroAsOne as unknown as MergedSaid;
  const cut = CLUSTERS_SAID.asked === CLUSTERS_SAID.answered;
  return hero.merged && hero.detailSettled && hero.clustersSettled && cut;
}

/** How he's drawn now, for a line: his merged slots drawn by the pool, of how many. */
export function poolSaidOf(lab: Lab): string {
  const hero = lab.player.heroAsOne;
  return `${hero.clusteredMeshes().length} of ${hero.drawnMeshes().length}`;
}

/** How far the game's camera is from him (m). */
const offTheCamera = (lab: Lab): number => G.camera.position.distanceTo(lab.player.obj.position);

/** Frames drawn at this moment by `draw` (the game's camera's, unless it's given), the browser let go after each, till
 *  he's drawn as he stays: his pieces drawn on their own as one `distance` metres off is (the game's camera's). */
export async function heroSettled(lab: Lab, draw: () => unknown = () => drawNow(lab),
  distance = offTheCamera(lab)): Promise<void> {
  let landed = 0;
  for (let frame = 0; frame < SETTLED_WITHIN; frame++) {
    // (his pieces drawn on their own ask for their clusters as he updates, which a frame drawn at one moment doesn't)
    lab.player.farDetail.update(distance);
    await draw();
    await engineWorkDone();
    await window.__labClock.realFrame();
    landed = isSettled(lab) ? landed + 1 : 0;
    if (landed > LANDED_FRAMES) return;
  }
  throw new Error(`lab: the hero never came to be drawn as he stays within ${SETTLED_WITHIN} frames: `
    + `${poolSaidOf(lab)} slots by the pool, ${JSON.stringify(CLUSTERS_SAID)}`);
}
