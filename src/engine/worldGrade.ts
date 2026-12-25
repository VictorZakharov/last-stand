// Only the world's image is graded, before the HUD and labels.
import { Mat3 } from './api/index.ts';
import type { PlaceId } from '../data/biomes';
import type { Grade } from './globals';

const shadows = new Mat3().set(0.92, 0.025, 0, 0, 0.99, 0.01, 0, 0.045, 1.09);
const highlights = new Mat3().set(1.07, 0.015, 0, 0.01, 1, 0, 0, 0.01, 0.89);

// Contrast pivots around middle grey in display space. Lift the moonlit floor enough
// to separate dark armour from the cobbles. Retain the colour of combat cues.
const tones = {
  village: { vignette: 1.26, exposure: 1, contrast: 0.986, saturation: 0.77, filterMix: 0.85 },
  crypt: { vignette: 1.10, exposure: 1.22, contrast: 0.945, saturation: 0.83, filterMix: 0.42 },
  forest: { vignette: 1.18, exposure: 1.04, contrast: 0.988, saturation: 0.8, filterMix: 0.78 },
};

/** The frame's grade with `place`'s own tone on it. Photo mode owns the same controls while open. A place's mood or a
 *  veil owns none: its exposure goes on top. Passed by for any look that was on, the whole tone went out in one frame
 *  as he came within 24 m of the sleeping ruins, which asked for a little less light then, and back as he left. */
export function worldGrade(grade: Grade, place: PlaceId, daylight: number): Grade {
  if (!grade.look || grade.look.photo) return grade;
  const { vignette, ...tone } = tones[place];
  // Ease out the warm moonlight treatment in sunlight. Reduce the intensity of the
  // halo independently of the Bloom option, which still controls its render passes.
  const bloom = grade.look.bloom * (1 - 0.58 * daylight);
  tone.exposure *= (1 - 0.045 * daylight) * (grade.look.on ? grade.look.exposure : 1);
  // Ease contrast just enough to keep the timber visible under the eaves.
  tone.contrast -= 0.013 * daylight;
  tone.saturation += 0.105 * daylight;
  tone.filterMix *= 1 - 0.72 * daylight;
  return {
    ...grade, vignette,
    look: { ...grade.look, on: true, ...tone, bloom, filterLo: shadows, filterHi: highlights },
  };
}
