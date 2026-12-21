// The world drawn in black and white for a Versus mob player between foes (game/versus.ts: "spawn in black/white"),
// by the grade's saturation alone, a number the engine's grade already takes each frame (`set_look`): nothing compiles
// as it drains or comes back. The heroes and foes keep their colour in it (from play: "lets highlight all foes and hero in
// their natural color, to make it easier to see, but keep environment greyscale"): their records are flagged
// `KEEPS_COLOUR` while it's grey (`draws.ts`), and the engine's grade leaves their pixels' colour.
import type { Grade } from './globals';

/** how grey the world is drawn (0: as ever, 1: none of its colour), set each frame by whoever wants it, and whether
 *  the heroes and foes keep their colour in it (`lab versusviews`'s canary turns that off) */
export const greyView = { share: 0, bodiesKept: true };

/** Whether a body's records keep their colour now: the world grey, and its bodies kept. */
export const bodiesKeptColour = (): boolean => greyView.share > 0 && greyView.bodiesKept;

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
