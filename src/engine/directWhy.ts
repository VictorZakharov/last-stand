// Why the scene isn't drawn straight onto the screen, as a profile says it: the page's side (what the frame's settings
// asked: `Levels.tell`) and the engine's (Bulwark's `direct_blocks`). A phone's profiles at Very low (B1MY-40R5,
// NB5J-HF3C) were graded through a frame of light, its grade, its bloom's and areas' passes and the flames at a share
// of the pixels some 2.4 ms of a 19.7 ms frame, where the lab's frame at the phone's screen and level was drawn straight
// onto it, and no report said which of its conditions the phone's frame missed.

/** What the frame's settings last asked of the making, as `Levels.tell` read them. */
export interface DirectTold {
  /** the barest level's (Very low) */
  bare: boolean;
  /** light in the air laid over the frame (Advanced graphics) */
  air: boolean;
  grain: boolean;
  /** the scene's samples a pixel */
  samples: number;
  /** the scene asked for at the screen's size */
  screenSized: boolean;
  /** `rust.direct` on */
  tuned: boolean;
  /** the making it asks for still being made aside (`plainSet.ts`) */
  switching: boolean;
}

/** the engine's bits (Bulwark's post.rs `DIRECT_*`), each said */
const ENGINE_BLOCKS: [bit: number, said: string][] = [
  [1, 'the screen has no sRGB view (the engine\'s)'],
  [2, 'more than one sample a pixel (the engine\'s)'],
  [4, 'the scene not the screen\'s size (the engine\'s)'],
  [8, 'a photo\'s look'],
  [16, 'the grade drawing HDR'],
  [32, 'not asked of the engine'],
];

/** What keeps the scene from being drawn straight onto the screen: none where it is. `blocks`: the engine's bits. */
export function directWhy(told: DirectTold, blocks: number, drawn: boolean): string[] {
  if (drawn) return [];
  const why: string[] = [];
  if (!told.bare) why.push('not the barest level');
  if (told.air) why.push('light in the air');
  if (told.grain) why.push('film grain');
  if (!told.tuned) why.push('rust.direct off');
  if (!told.screenSized) why.push('the scene not the screen\'s size');
  if (told.samples > 1) why.push(`${told.samples} samples a pixel asked`);
  if (told.switching) why.push('its making still being made aside');
  for (const [bit, said] of ENGINE_BLOCKS) if (blocks & bit) why.push(said);
  return why.length ? why : ['nothing named: the engine fits it at its next frame'];
}
