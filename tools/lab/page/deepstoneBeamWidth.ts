// The Deepstone Guardian's beam as wide as it hurts (`lab trialfight`'s;
// round 18, Kenneth of 366.png: "lasers narrower and
// dimmer, the telegraph matches the hit width"): a beam begun at the hero, its warning's lane read once its aim is
// locked and its glow read as it burns, each as drawn (the meshes' widths the engine is handed), held to the width the
// beam hurts (`DEEPSTONE.beam.width`), and its haze and core to within it
// or just past it. The beam's look is the game's
// own module's (`src/entities/deepstone.ts`), reached through its namespace: an A/B's commit before has no `BEAM_LOOK`.
import type { Lab } from './lab';
import type { Node } from './sceneApi.ts';
import { G } from '../../../src/state';
import { DEEPSTONE } from '../../../src/data/foes/deepstone';
import * as deepstoneFx from '../../../src/entities/deepstone';
import type { Enemy } from '../../../src/entities/enemy';

/** how far a drawn width may stand off the width it hurts (a share of it) */
const MATCH = 0.05;
/** how far past the width it hurts its haze may reach (a share of it, its breath of 1.08 in it): the haze before
 *  reached 1.45 of it, 1.57 breathing */
const HAZE_MOST = 1.2;

/** What the beam's widths read, and what's wrong with them. */
export interface BeamWidths { line: string; problems: string[] }

/** A width the engine is handed for a mesh named `name` (its scale across), the widest if several. */
function widthOf(name: string): number {
  let widest = 0;
  G.scene.traverse((n: Node) => {
    if (n.name === name && n.visible) widest = Math.max(widest, n.scale.x);
  });
  return widest;
}

/** The widths of the beam's glow meshes stretched along it (the rings and the flare are round), narrowest first. */
function stretchedWidths(): number[] {
  const widths: number[] = [];
  G.scene.traverse((n: Node) => {
    if (n.name === 'deepstone beam glow' && n.scale.z > 2) widths.push(n.scale.x);
  });
  return widths.sort((a, b) => a - b);
}

/** The haze's width: the widest of the beam's glow meshes stretched along it. */
const hazeWidth = (): number => stretchedWidths().at(-1) ?? 0;

/** The glow's width: its mesh named so, or before round 18 (no such name) the narrowest stretched glow. */
const glowWidth = (): number => widthOf('deepstone beam width') || (stretchedWidths()[0] ?? 0);

/** The old beam drawn (the canary), or the beam as it is: where the commit has it. */
export function holdOldBeam(on: boolean): void {
  const hold = (deepstoneFx as { holdOldBeam?: (on: boolean) => void }).holdOldBeam;
  hold?.(on);
}

/** A beam begun at the hero and read: its warning's lane once locked, its glow, haze and core as it burns. `steps`
 *  steps the fight a frame at a time with the Guardian held where it stands (the command's own). */
export async function beamWidths(lab: Lab, deepstone: Enemy, steps: () => { keys: string[] },
  canary: boolean): Promise<BeamWidths> {
  const fps = 60, b = DEEPSTONE.beam, problems: string[] = [];
  holdOldBeam(canary);
  try {
    deepstone.cancelAction();
    Object.assign(deepstone.brain, { turn: 0, close: 2 });
    deepstone.cd = 0;
    await lab.until(() => deepstone.action?.name === 'beam', 3 * fps, 'the Guardian never began its beam', steps);
    let lane = 0, glow = 0, haze = 0, core = 0;
    await lab.until(() => {
      lane = Math.max(lane, widthOf('deepstone aim lane'));
      return widthOf('deepstone beam') > 0;
    }, 4 * fps, 'its beam never burned', steps);
    // (read once it has swelled to its whole width)
    await lab.step(Math.round(0.3 * fps), steps);
    glow = glowWidth();
    haze = hazeWidth();
    core = widthOf('deepstone beam');
    const share = (w: number): string => `${w.toFixed(2)} m (${(w / b.width).toFixed(2)})`;
    const line = `its beam hurts ${b.width.toFixed(2)} m wide: its warning's lane ${share(lane)}, its glow `
      + `${share(glow)}, its haze ${share(haze)}, its core ${share(core)}`;
    const off = (w: number): boolean => Math.abs(w / b.width - 1) > MATCH;
    if (off(lane)) problems.push(`its warning's lane ${lane.toFixed(2)} m wide, its hurt ${b.width} m`);
    if (off(glow)) problems.push(`its glow ${glow.toFixed(2)} m wide, its hurt ${b.width} m`);
    if (haze > b.width * HAZE_MOST) problems.push(`its haze ${haze.toFixed(2)} m wide, past ${HAZE_MOST} of its hurt`);
    if (core >= glow) problems.push(`its core ${core.toFixed(2)} m as wide as its glow`);
    deepstone.cd = 99;
    await lab.step(Math.round((b.life + 0.5) * fps), steps);
    return { line, problems };
  } finally {
    holdOldBeam(false);
  }
}
