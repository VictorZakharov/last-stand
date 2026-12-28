// The page entry point for `lab levelswitch`.
import type { Lab, Report } from '../lab';
import { setTunes } from '../tunes';
import type { LevelSwitchOptions } from '../levelSwitch';

/** A quality level and a Resolution switched in play, each frame's draws left out counted till it draws whole. */
export async function levelSwitch(
  lab: Lab,
  options: LevelSwitchOptions & { tune?: Record<string, number[]> },
): Promise<Report> {
  // (set before the first stop: the engine's makings by `rust.plainShader` and `rust.direct` compared so)
  setTunes(options.tune ?? {});
  const { measureLevelSwitch } = await import('../levelSwitch');
  return measureLevelSwitch(lab, options);
}
