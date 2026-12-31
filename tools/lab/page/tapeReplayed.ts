// `lab rust --capture`: the tape the frame was written down as, replayed by an engine of its own on the page (Bulwark's
// `replay_tape`, the same reading its `replay` harness does with no browser) and drawn once, its objects and draws
// held against the frame's. The tape once wrote the page's own records alone, while the game draws mostly through
// the engine's nodes, its crowd and its kept records: a fight's tape of 2,621 meshes held one record, and its replay
// drew nothing (2026-12-08). The tape now writes the frame as the engine drew it (`Engine.drawn_records`).
import { Engine } from '../../../src/engine/pkg/bulwark';
import { RUST } from '../../../src/engine';

/** the least share of the frame's objects the tape's replay must draw (what it can't have: the outline's mask, drawn
 *  from records of its own the tape leaves out, and the particles) */
const LEAST_SHARE = 0.9;

/** What the tape's replay drew against the frame it was written from. */
export interface TapeReplayed {
  lines: string[];
  problems: string[];
}

/** The engine's last frame's counts: objects drawn, draw calls (with the sun's shadow's). */
function countsOf(engine: { stats(): Float32Array }): { objects: number; draws: number } {
  const [draws, shadowDraws, objects] = engine.stats();
  return { objects, draws: draws + shadowDraws };
}

/** `tape` replayed by an engine of its own, at `frame`'s counts' side: what it drew, and whether it drew the frame. */
export async function tapeReplayed(tape: Blob, frame: { objects: number; draws: number }): Promise<TapeReplayed> {
  const canvas = document.createElement('canvas');
  const shown = RUST.bridge ? document.getElementById('rust-canvas') as HTMLCanvasElement | null : null;
  canvas.width = shown?.width ?? 1280;
  canvas.height = shown?.height ?? 720;
  const engine = await Engine.create(canvas, false);
  try {
    const [records, boneFloats, unknown] = engine.replay_tape(new Uint8Array(await tape.arrayBuffer()));
    engine.render_replayed();
    const drawn = countsOf(engine);
    const lines = [
      `  the tape replayed by an engine of its own: ${records} records, ${boneFloats} floats of bones; `
        + `drew ${drawn.objects} objects in ${drawn.draws} draws, the frame ${frame.objects} in ${frame.draws}`,
    ];
    const problems: string[] = [];
    if (unknown > 0)
      problems.push(`the tape's frame names ${unknown} records' meshes, materials or sets it never handed over`);
    if (drawn.objects < frame.objects * LEAST_SHARE) {
      problems.push(`the tape's replay drew ${drawn.objects} objects of the frame's ${frame.objects} `
        + `(under ${LEAST_SHARE * 100}%): the tape misses what the frame drew`);
    }
    return { lines, problems };
  } finally {
    engine.free();
  }
}
