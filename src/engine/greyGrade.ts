// The world drawn in black and white for a Versus mob player between foes (game/versus.ts: "spawn in black/white"),
// by the grade's saturation alone, a number the engine's grade already takes each frame (`set_look`): nothing compiles
// as it drains or comes back.
import type { Grade } from './globals';

/** how grey the world is drawn (0: as ever, 1: none of its colour), set each frame by whoever wants it */
export const greyView = { share: 0 };

/** The frame's grade with its colour drained by `greyView.share`. */
export function greyed(grade: Grade): Grade {
  const k = greyView.share;
  if (k <= 0) return grade;
  const low = Math.max(grade.low, k);
  if (!grade.look) return { ...grade, low };
  const look = grade.look;
  // (a look not on is passed by: turned on, it's made neutral but for the saturation)
  const base = look.on ? look : { ...look, exposure: 1, contrast: 1, saturation: 1, filterMix: 0, blur: 0 };
  // (and the low-health drain too, which comes after the grade's cool shadows and warm highlights: with the
  // saturation alone the Thornwood's grey stood blue in its shadows and warm in its light, `lab versusviews`)
  return { ...grade, low, look: { ...base, on: true, saturation: base.saturation * (1 - k) } };
}
