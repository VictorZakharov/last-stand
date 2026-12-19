// The chair field's shadows (PR 1537): its own sun, its box the whole field (world/houses/chairs.ts), and the engine
// cutting the chairs again for the sun's map (Bulwark's gpu/cut_sun.rs). Seen from overhead, the picture with the
// sun casting must be darker than with it casting none over a share of it: the chairs' shadows on the floor. Before
// the engine cut clustered meshes for the sun none were drawn, and the place's shared sun's box reached 34 m from the
// village's middle, the field 74 m. Its canary: the sun casts none either way, which must be caught.
import { fieldSun } from '../../../src/world/houses/chairs';
import { readOpaque } from './pixels';

/** the least share of the overhead picture the chairs' shadows must darken, and by how much a pixel (its three
 *  channels' sum) */
const SHADOWED = { least: 0.08, by: 24 };

/** The share of the picture `drawn` draws that the field's sun's shadow darkens: its line, and a problem if too
 *  little. `drawn` draws the frame last of all, as it's read at once after it. */
export async function shadowProbe(drawn: () => Promise<void>, canary: boolean): Promise<{
  line: string; problem?: string;
}> {
  const sun = fieldSun();
  if (!sun) return { line: '  its shadows: no sun of its own', problem: 'the chair field: no sun of its own' };
  const read = async (casts: boolean): Promise<Uint8ClampedArray> => {
    sun.castShadow = casts;
    await drawn();
    return readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight }).data;
  };
  try {
    const lit = await read(!canary), bare = await read(false);
    let darker = 0;
    for (let k = 0; k < lit.length; k += 4) {
      const by = bare[k] + bare[k + 1] + bare[k + 2] - lit[k] - lit[k + 1] - lit[k + 2];
      if (by > SHADOWED.by) darker++;
    }
    const share = darker / (lit.length / 4);
    const line = `  its shadows, overhead: ${(share * 100).toFixed(1)}% of the picture darker with its sun casting`;
    return share < SHADOWED.least
      ? { line, problem: `the chairs' shadows: ${(share * 100).toFixed(1)}% of the overhead picture darkened` }
      : { line };
  } finally {
    sun.castShadow = true;
  }
}
