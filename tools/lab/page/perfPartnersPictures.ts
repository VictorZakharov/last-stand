// `lab perf --partners k --partners-pictures`: the whole screen with every partner as the player sees them, drawn
// whole (the ladder of detail off, as main draws them) and on the ladder (`heroLadder.ts`), each picture labelled
// with the triangles the frame drew and the heroes' share of them. A table of counts says how many triangles go;
// the pictures say whether the crowd still looks the same at its own size on the screen (from the owner, judging
// #1564's direction: "I need to see 64 characters ... before and after... and mark every pic with tris in scene and
// displayed").
import { HERO_LADDER } from '../../../src/entities/models/heroLadder';
import { countHeroes, type HeroCensus } from './heroCensus';
import type { Lab, Pictured } from './lab';

/** frames stepped after the ladder is switched, so every partner's rung and his merged slots have settled */
const SETTLE_FRAMES = 30;

/** Millions, to two places. */
function millions(value: number): string {
  return `${(value / 1e6).toFixed(2)}M`;
}

/** The label of a picture: which way the heroes are drawn and the triangles the frame drew. */
function labelOf(way: string, census: HeroCensus): string {
  const seen = census.heroes.filter((hero) => hero.seen);
  const onScreen = seen.reduce((sum, hero) => sum + hero.triangles, 0);
  const all = census.heroes.reduce((sum, hero) => sum + hero.triangles, 0);
  return `${way}: scene ${millions(census.sceneTriangles)} triangles drawn; `
    + `heroes ${millions(onScreen)} on the screen (${seen.length} of them), ${millions(all)} in the scene`;
}

/** The whole screen drawn one way, after the ladder is set to `on` and the partners have settled. */
async function picturedWith(lab: Lab, on: boolean, sceneTriangles: () => number): Promise<Pictured> {
  HERO_LADDER.on = on ? 1 : 0;
  await lab.step(SETTLE_FRAMES);
  const way = on ? 'after (the ladder)' : 'before (whole, as main)';
  const census = countHeroes(sceneTriangles());
  const label = labelOf(way, census);
  return lab.screenNow(label, [label]);
}

/** The whole screen before and after: the heroes drawn whole, then on the ladder; the ladder left as it was. */
export async function picturePartners(lab: Lab, sceneTriangles: () => number): Promise<Pictured[]> {
  const was = HERO_LADDER.on;
  try {
    return [await picturedWith(lab, false, sceneTriangles), await picturedWith(lab, true, sceneTriangles)];
  } finally {
    HERO_LADDER.on = was;
  }
}
