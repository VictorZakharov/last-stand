// `lab village --only handsFromAllSides`: the hero's bare hands stay drawn whichever way the camera looks (from play,
// "hands appear and disappear depending on looking angle"). The engine's pool judged a hand by where it was bound, the
// world's origin, so far from there his hands were drawn only while the camera happened to face it. The camera is
// turned round him at places apart; at each turn his hands' pixels (a frame with them against one without) drawn by
// the pool are held to those drawn without it. `canary` keeps his hands hidden through the pool's turn.
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { faceCamera, viewMode } from '../../../src/core/renderer';
import { HERO_CLUSTERS } from '../../../src/entities/models/heroClusters';
import { drawFrame } from './light';
import { viewBy } from './villageHallCull';
import type { LightsChecked } from './villageLights';

/** the turns a circle is read at, and the frames given to each */
const TURNS = 12;
const SETTLE = 12;
/** the frames given him and the camera before a round, facing its first turn: each round is read at the same angles in
 *  the same pose (turned by the mouse's pixels, a round was no whole circle, and the next read at other angles) */
const ARRIVE = 60;
/** how far a pixel must move, of red and green together, to be his hands' */
const APART = 0.06;
/** the turn pictured: his front to the camera, both hands in sight */
const PICTURED = 5;
/** the fewest pixels of his hands worth judging, and the least share of them the pool must draw */
const JUDGED = 60;
const LEAST_SHARE = 0.5;
/** where he stands: by the sunken stair (where it was seen) and on the square */
const PLACES = [{ name: 'the sunken stair', x: -1.5, z: -36.3 }, { name: 'the square', x: 0, z: 6 }];

type Hands = NonNullable<typeof G.player.model.hands>;

/** Shows or hides both his hands. */
function showHands(hands: Hands, shown: boolean): void {
  hands.L.vis.visible = shown;
  hands.R.vis.visible = shown;
}

/** How many of the frame's pixels are his hands', the game standing still. */
function handPixels(lab: Lab, hands: Hands, gone: boolean): number {
  showHands(hands, !gone);
  drawFrame(lab);
  const shown = drawFrame(lab).pixels.slice();
  showHands(hands, false);
  drawFrame(lab);
  const hidden = drawFrame(lab).pixels;
  showHands(hands, true);
  let count = 0;
  for (let at = 0; at < shown.length; at += 4) {
    const apart = Math.abs(shown[at] - hidden[at]) + Math.abs(shown[at + 1] - hidden[at + 1]);
    if (apart > APART) count++;
  }
  return count;
}

/** His hands' pixels at each turn of a whole circle, drawn by the pool or not. */
async function round(
  lab: Lab, hands: Hands, pooled: boolean, gone: boolean, pictured?: (turn: number) => Promise<void>,
): Promise<number[]> {
  HERO_CLUSTERS.pieces = pooled ? 1 : 0;
  const counts: number[] = [];
  faceCamera(0);
  await lab.step(ARRIVE);
  for (let turn = 0; turn < TURNS; turn++) {
    faceCamera((2 * Math.PI * turn) / TURNS);
    for (let frame = 0; frame < SETTLE; frame++) {
      await lab.step(1);
      await window.__labClock.realFrame();
    }
    counts.push(handPixels(lab, hands, gone));
    await pictured?.(turn);
  }
  return counts;
}

/** His hands from every side at each of `PLACES`. */
export async function handsFromAllSides(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const kept = viewMode();
  const pieces = HERO_CLUSTERS.pieces;
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const hands = G.player.model.hands;
  if (!hands) throw new Error('lab: village: handsFromAllSides: this hero has no hands to read');
  await viewBy(lab, 'third');
  try {
    for (const place of PLACES) {
      G.player.pos.set(place.x, G.player.pos.y, place.z);
      const pool = await round(lab, hands, true, canary, async (turn) => {
        if (!canary && turn === PICTURED) moments.push(await lab.screen(`hands at ${place.name}`, []));
      });
      const without = await round(lab, hands, false, false);
      const judged = without.map((_count, turn) => turn).filter((turn) => without[turn] >= JUDGED);
      const lost = judged.filter((turn) => pool[turn] < without[turn] * LEAST_SHARE);
      lines.push(`${place.name}: his hands' pixels by the pool ${pool.join(' ')}; without it ${without.join(' ')}`);
      if (!judged.length) problems.push(`${place.name}: his hands were seen from no side, nothing read`);
      if (lost.length) problems.push(`${place.name}: his hands gone at ${lost.length} of ${judged.length} turns`);
    }
  } finally {
    HERO_CLUSTERS.pieces = pieces;
    await viewBy(lab, kept);
  }
  if (canary) return { lines, problems: [], caught: problems.length > 0, moments: [] };
  return { lines, problems, caught: null, moments };
}
