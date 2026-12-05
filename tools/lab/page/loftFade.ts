// The Homestead's loft thinning for the hero as he walks under it, eased in and back out (world/homeLoft.ts
// `LOFT_FADE`; from Victor's review of #1076: "not instantly, that looks like a bug"). Read from above, as the loft
// thins: how long it takes from the first frame it starts to thin to the frame it's thinned whole, and back as he
// walks out. The canary thins it at once (`LOFT_FADE_HELD`), which must read as too quick.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { groundHeight } from '../../../src/world/ground';
import { routing } from '../../../src/world/walkPath';
import { LOFT_FADE, LOFT_FADE_HELD, loftThinned } from '../../../src/world/homeLoft';

/** the shortest a fade may take, as a share of `LOFT_FADE` (the lab's frames are whole steps of its clock) */
const FADE_LEAST = 0.75;
/** the frames given to each walk, and the share counted as begun and as done */
const FADE_WALK = { frames: 240, begun: 0.01, done: 0.99 } as const;

/** What the fade read: its lines, its problems, and a picture taken halfway in. */
export interface FadeRead {
  lines: string[];
  problems: string[];
  moments: Pictured[];
}

/** How long one walk took to take the loft's share from one end to the other (s), or null if it never did. */
async function fadeOf(lab: Lab, to: readonly [number, number], into: boolean,
  halfway: ((lab: Lab) => Promise<void>) | null): Promise<number | null> {
  G.player.walkTo = new Vec3(to[0], 0, to[1]);
  routing.on = false;
  let begun: number | null = null;
  let tookHalf = false;
  try {
    for (let f = 0; f < FADE_WALK.frames; f++) {
      await lab.step(1);
      const share = loftThinned().share;
      const moved = into ? share : 1 - share;
      if (begun === null && moved >= FADE_WALK.begun) begun = performance.now();
      if (halfway && !tookHalf && moved >= 0.5) {
        tookHalf = true;
        await halfway(lab);
      }
      if (begun !== null && moved >= FADE_WALK.done) return (performance.now() - begun) / 1000;
    }
  } finally {
    routing.on = true;
    G.player.walkTo = null;
  }
  return null;
}

/**
 * The hero walked from `outside` (the room's floor clear of the loft) to `under` (beneath it) and back, seen from
 * above: each fade's time, and a picture halfway into the first (`shoot`). `atOnce`: the canary's fault.
 */
export async function loftFade(lab: Lab, outside: readonly [number, number], under: readonly [number, number],
  shoot: (lab: Lab) => Promise<Pictured> | null, atOnce = false): Promise<FadeRead> {
  LOFT_FADE_HELD.atOnce = atOnce;
  const moments: Pictured[] = [];
  const lines: string[] = [];
  const problems: string[] = [];
  try {
    G.player.place(new Vec3(outside[0], groundHeight(outside[0], outside[1]), outside[1]), Math.PI);
    await lab.step(60);
    if (loftThinned().share > 0) problems.push('loft fade: thinned before he walked under it');
    const halfway = async (at: Lab): Promise<void> => {
      const picture = shoot(at);
      if (picture) moments.push(await picture);
    };
    const into = await fadeOf(lab, under, true, atOnce ? null : halfway);
    const back = await fadeOf(lab, outside, false, null);
    const least = LOFT_FADE * FADE_LEAST;
    for (const [name, took] of [['in', into], ['out', back]] as const) {
      if (took === null) problems.push(`loft fade ${name}: never thinned whole and back (the state never happened)`);
      else if (took < least) problems.push(`loft fade ${name}: took ${took.toFixed(2)} s, under ${least.toFixed(2)}`);
    }
    const said = (took: number | null): string => (took === null ? 'never' : `${took.toFixed(2)} s`);
    lines.push(`loft fade from above: thinning in ${said(into)}, back whole in ${said(back)} (${LOFT_FADE} s asked)`);
  } finally {
    LOFT_FADE_HELD.atOnce = false;
  }
  return { lines, problems, moments };
}
