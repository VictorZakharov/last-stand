// `lab rustcheck`'s checks of what stands still and what the doorways hide. The game says what stands still
// (`standStill` in world/props.ts, `userData.standsStill`), and the stage never writes it again, as it writes only what
// moved (`engine/stage.ts`): such a part hidden must go from the frame, and shown again must give the frame back to
// the pixel. (The engine kept such parts in a cache of its own once, `engine/kept.ts`, checked here against the walk of
// them and by its audit of changes nothing told of; with nothing walked any more the cache is gone, and so are those
// checks, VictorZakharov/last-stand#973.)
// With it, the doorways' cull the engine's frame runs (`doorwaysLeaveTheFrame`).
import { Mesh, type Node } from './sceneApi.ts';
import type { Lab } from './lab';
import { apartBox, apartShare, percent } from './rustPlain';
import { type Checked, failed, heldStill, passed, pixelsIn } from './rustPixels';
import { RUST } from '../../../src/engine';
import type { Bridge } from '../../../src/engine/bridge';
import { G } from '../../../src/state';
import { standAt } from './draws';
import { drawnWhole } from './gpuTurns';
import { drawFrame, drawNow } from './light';
import { drawnCanvas, webGpuPixels } from './pixels';
import { doorwayReport } from '../../../src/world/doorways';
import { inHallLookingOut } from './villageHallCull';

/** the least share of the frame's triangles the doorways' cull must leave out there (the village behind him) */
const CULLED_LEAST = 0.05;
/** the frames a switch is given before the frame is pictured */
const SETTLE_FRAMES = 6;
/** the frames the doorways' switch is given: a frame drawn culled and one whole read 0.10% apart after 6 (fades
 *  still moving), none after `lab village`'s settle */
const DOORWAY_SETTLE = 60;
/** the share of the frame that may be apart between two pictures of it held still (a spark, a mote) */
const STILL_SHARE = 0.0005;
/** the least share of the frame the still meshes must cover: hidden, that much of it changes (the canary) */
const HIDDEN_SHARE = 0.01;

/**
 * The doorways' switch given its frames, and the frame then drawn until it draws whole: a pipeline it asks for is
 * made aside on the browser's time, which the lab's steps never give.
 */
async function doorwaysSettled(lab: Lab): Promise<void> {
  await lab.step(DOORWAY_SETTLE);
  await drawnWhole(() => drawFrame(lab));
}

/**
 * Stood in the hall of heroes turned to its door, seen over his shoulder: what its doorway hides (`cullForEngine` in
 * world/doorways.ts, `rust.doorways`) is left out of the frame, and the frame is drawn as with it all walked. Read
 * by the frame's triangles: the engine leaves a hidden node's records out by its shown byte, so they stay counted,
 * and batches alike things as one instanced draw, which a hidden one leaves with an instance fewer. The canary: with
 * the switch off no fewer are drawn.
 */
export async function doorwaysLeaveTheFrame(lab: Lab, bridge: Bridge): Promise<Checked> {
  const drawing = lab.drawing;
  const paused = G.paused;
  await standAt(lab, { biome: G.arena.biome, view: 'third', village: true, hour: 12 });
  lab.drawing = true;
  // (looking out of its door: before the dais, his back to it, the camera looks out of no doorway and into none)
  await inHallLookingOut(lab);
  G.paused = true;
  try {
    // (the interface hidden once he stands there: getting there presses the pause menu's drawn buttons)
    return await heldStill(() => doorwaysPictured(lab, bridge));
  } finally {
    RUST.tune.doorways = 1;
    G.paused = paused;
    await lab.step(SETTLE_FRAMES);
    lab.drawing = drawing;
  }
}

/** The frame with what the doorway hides left out, with it all walked, and left out once more: whether they're one. */
async function doorwaysPictured(lab: Lab, bridge: Bridge): Promise<Checked> {
  RUST.tune.doorways = 1;
  await doorwaysSettled(lab);
  const few = bridge.stats.triangles;
  const culled = await pixelsIn(lab, undefined, 'doorways: what the doorway hides left out');
  RUST.tune.doorways = 0;
  await doorwaysSettled(lab);
  const all = bridge.stats.triangles;
  const whole = await pixelsIn(lab, undefined, 'doorways: everything walked');
  const apart = apartShare(culled, whole);
  RUST.tune.doorways = 1;
  await doorwaysSettled(lab);
  const again = await pixelsIn(lab, undefined, 'doorways: what the doorway hides left out, again');
  const moved = apartShare(culled, again);
  if (all - few < CULLED_LEAST * all) {
    const left = `${all - few} of ${all} triangles (${percent(CULLED_LEAST)} at least)`;
    const why = doorwayReport(G.camera, G.scene.getObjectByName('village')!);
    return failed(`in the hall the doorway's cull leaves out ${left}: ${why}`);
  }
  if (moved > STILL_SHARE) {
    return failed(`in the hall the frame moved by itself between two pictures of it with what the doorway hides `
      + `left out (${percent(moved)} of its pixels: ${apartBox(culled, again, innerWidth)}), so whether the rest `
      + `is the same can't be told (${percent(apart)} apart: ${apartBox(culled, whole, innerWidth)})`);
  }
  if (apart > STILL_SHARE) {
    return failed(`in the hall what the doorway hides changes ${percent(apart)} of the frame's pixels left out `
      + `(${apartBox(culled, whole, innerWidth)})`);
  }
  return passed(`in the hall what its doorway hides is left out of the frame: ${few} triangles for ${all}, the frame `
    + `the same (${percent(apart)} of its pixels apart)`);
}

/** The shown meshes under the parts of the scene the game says stand still. */
function stillMeshes(scene: Node): Mesh[] {
  const meshes: Mesh[] = [];
  scene.traverseVisible((object) => {
    if (!object.userData.standsStill) return;
    object.traverseVisible((part) => {
      if (part instanceof Mesh) meshes.push(part);
    });
  });
  return [...new Set(meshes)];
}

/**
 * Where the hero stands, the game held still: two pictures of the frame must be one frame, every mesh of what stands
 * still hidden must change it (the canary: hidden, a part that's never written again must still go), and shown again
 * must give it back to the pixel.
 */
export const stillSameFrame = (lab: Lab): Promise<Checked> => heldStill(() => stillPictured(lab));

/** Re-draw the same simulation state at the end of a route. Keep these reads outside
 * the timing window. Three or more draws give the command cache a chance to replay. */
export function instanceParity(lab: Lab, direct: boolean, shared = false): Promise<Checked> {
  return heldStill(async () => {
    const engine = RUST.bridge!.handle;
    const { temporalAA } = RUST.tune;
    // Capture the renderer's own canvas in the same task as the draw. A browser
    // screenshot can still show the preceding composited frame during a busy route.
    const picture = (mode: number) => {
      engine.set_instance_mode(mode);
      for (let i = 0; i < SETTLE_FRAMES; i++) drawNow(lab);
      const { width, height } = drawnCanvas();
      return webGpuPixels({ left: 0, top: 0, width, height }).data;
    };
    RUST.tune.temporalAA = 0;
    try {
      const label = shared ? 'shared' : 'expanded';
      const reference = picture(shared ? 3 : 2);
      const repeated = picture(shared ? 3 : 2);
      const [before] = engine.command_counts();
      const resident = picture(direct ? 1 : 0);
      if (!reference.length || reference.length !== resident.length) return failed('instance comparison frame missing');
      const floor = apartShare(reference, repeated);
      if (floor > STILL_SHARE) return failed(`${label} frame moved by ${percent(floor)} while held still`);
      const difference = apartShare(repeated, resident);
      const [after, , , , , rows, visible] = engine.command_counts();
      const counts = shared ? `${before} to ${after} solid draws, ` : '';
      if (shared && !(before && after)) return failed('no solid draws in the held comparison');
      const line = `${label} and ${shared ? 'separate' : 'resident'} draws ${percent(difference)} apart (`
        + `${counts}${visible} references, ${rows} rows, `
        + `${percent(floor)} between repeats)`;
      return difference > STILL_SHARE ? failed(line) : passed(line);
    } finally {
      RUST.tune.temporalAA = temporalAA;
      engine.set_instance_mode(0);
    }
  });
}

/** The frame held still pictured twice, without its still meshes, and with them again. */
async function stillPictured(lab: Lab): Promise<Checked> {
  const drawing = lab.drawing;
  const paused = G.paused;
  lab.drawing = true;
  G.paused = true;
  const still = stillMeshes(G.scene);
  const { temporalAA } = RUST.tune;
  // Compare the same sample, including when a hidden mesh returns. TAA otherwise
  // jitters the projection and blends a different sequence of preceding frames.
  RUST.tune.temporalAA = 0;
  try {
    if (!still.length) return failed('nothing stands still where the hero stands: no part says it does');
    await lab.step(SETTLE_FRAMES);
    await drawnWhole(() => drawFrame(lab));
    const first = await pixelsIn(lab, undefined, 'still: the frame held still');
    await lab.step(SETTLE_FRAMES);
    const again = await pixelsIn(lab, undefined, 'still: the frame held still again');
    const moved = apartShare(first, again);
    if (moved > STILL_SHARE) {
      return failed(`the frame held still moved between two pictures of it (${percent(moved)} of its pixels)`);
    }
    const engine = RUST.bridge!.handle;
    let parity = '';
    if (engine.backend() !== 'webgl2') {
      engine.set_moving_reuse(false);
      try {
        await lab.step(SETTLE_FRAMES);
        const dense = await pixelsIn(lab, undefined, 'still: dense rows and fixed draw ranges');
        const difference = apartShare(first, dense);
        if (difference > STILL_SHARE) return failed(`fixed and persistent draws differ by ${percent(difference)}`);
        parity = `, fixed and persistent draws ${percent(difference)} apart`;
      } finally {
        engine.set_moving_reuse(true);
      }
    }
    for (const mesh of still) mesh.visible = false;
    await lab.step(SETTLE_FRAMES);
    const without = await pixelsIn(lab, undefined, 'still: every still mesh hidden');
    for (const mesh of still) mesh.visible = true;
    await lab.step(SETTLE_FRAMES);
    const back = await pixelsIn(lab, undefined, 'still: every still mesh shown again');
    const gone = apartShare(first, without);
    const returned = apartShare(first, back);
    if (gone < HIDDEN_SHARE) {
      return failed(`the canary: ${still.length} still meshes hidden changed ${percent(gone)} of the frame, `
        + 'as if still drawn');
    }
    if (returned > STILL_SHARE) {
      return failed(`still meshes hidden and shown again draw ${percent(returned)} of the frame apart from before`);
    }
    return passed(`${still.length} meshes stand still where he stands; two pictures of the frame held still are `
      + `${percent(moved)} apart${parity}, and hidden the still meshes change ${percent(gone)} of it and come back`);
  } finally {
    RUST.tune.temporalAA = temporalAA;
    for (const mesh of still) mesh.visible = true;
    G.paused = paused;
    await lab.step(SETTLE_FRAMES);
    lab.drawing = drawing;
  }
}
