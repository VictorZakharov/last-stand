// `lab legturns --film`: each of a hero's moves (legMoves.ts) filmed close from his side and his front at the game's
// own speed, the two beside each other in one picture, a clip a move (node/sceneFilm.mjs), so a change to how the
// leg IK takes a leg back from the pose is judged moving. Nothing is measured here; with `--ab` the other side's
// clips stand beside this one's by their names.
import type { CaptureOptions, Fixture, Lab, Pictured, ViewName } from './lab';
import { setTunes } from './tunes';
import { showOverlays, showPanels } from '../../../src/core/renderer';
import type { LegBody } from './legShares';
import { follow, movesAsked } from './legTurns';
import { Vec3 } from './sceneApi.ts';
import { standsRound, withHidden } from './sit';

/** a frame in this many is kept: 30 a second of the game's 60 */
const EVERY = 2;
/** each view's size in the picture (px), a close-up's own shape, so his feet are in it; a JPEG: whole and as PNGs, a
 *  move's pictures were too large to hand back */
const WIDE = 432;
const TALL = 720;
const QUALITY = 0.9;

/** how another body than the hero is framed: on its middle, this high, from this far off (m, times its size) */
const FRAMED = { high: 0.85, off: 3.6 };

/** How a body is framed: the hero as every close-up of him is, another from its own side and front. */
function framing(lab: Lab, { root }: LegBody): CaptureOptions {
  if (root === lab.model.root) return {};
  const ahead = new Vec3(0, 0, 1).transformDirection(root.matrixWorld);
  const size = root.getWorldScale(new Vec3()).y;
  const at = root.getWorldPosition(new Vec3());
  at.y += FRAMED.high * size;
  return { at, facing: Math.atan2(ahead.x, ahead.z), distance: FRAMED.off * size };
}

/** The frame's views drawn side by side, each cut to the middle of its picture, and which frame of the move it is. */
function beside(frames: HTMLCanvasElement[], frame: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WIDE * frames.length;
  canvas.height = TALL;
  const context = canvas.getContext('2d')!;
  frames.forEach((view, i) => {
    const scale = Math.max(WIDE / view.width, TALL / view.height);
    const wide = WIDE / scale;
    const tall = TALL / scale;
    const from = [(view.width - wide) / 2, (view.height - tall) / 2] as const;
    context.drawImage(view, ...from, wide, tall, i * WIDE, 0, WIDE, TALL);
  });
  context.font = '16px system-ui, sans-serif';
  context.fillStyle = '#fff';
  context.fillText(String(frame), 8, TALL - 10);
  return canvas;
}

/** The hero's moves by name (all of them when none is given) filmed in `views`, left to right in the picture, a
 *  picture a kept frame. */
export async function filmLegTurns(lab: Lab, fixture: Fixture, names: string[] | undefined,
  views: ViewName[]): Promise<Pictured[]> {
  const kept: Pictured[] = [];
  // (before he's built, as the measure does: his solver is chosen then)
  setTunes(fixture.tune ?? {});
  // (the interface left out: his feet are under the skill bar)
  showPanels(false);
  showOverlays(false);
  try {
    for (const move of movesAsked(names)) {
      await follow(lab, move, fixture, (frame, { body }) => {
        if (frame % EVERY !== 0) return;
        // (the fire, the plants and the rocks round him hidden: sat by a fire, he was behind them in both views)
        const drawn = withHidden(standsRound, () => lab.drawn(views, framing(lab, body)));
        const canvas = beside(drawn.map((view) => view.canvas), frame);
        const png = canvas.toDataURL('image/jpeg', QUALITY);
        const tile = { view: views[0], png, width: canvas.width, height: canvas.height };
        kept.push({ label: `${move.name}-${frame}`, tiles: [tile], notes: [] });
      });
    }
  } finally {
    showPanels(true);
    showOverlays(true);
  }
  return kept;
}
