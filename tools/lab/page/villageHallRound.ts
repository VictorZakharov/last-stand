// `lab village`'s `heroSeenRoundHall`: the hero stood all round the hall of heroes, the view from above zoomed fully in
// and turned right round him, by day and by night: he shows wherever the camera comes down, within the hall's walls
// too, and the camera stays where the zoom and yaw put it (#1665, from a review of #1670: "It should be possible to see
// the hero, no props/walls", "And it needs to work at any angle"). `--canary`: the hall's walls held whole.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { CAMERA } from '../../../src/data/balance';
import { HALL, TERRACE } from '../../../src/data/village';
import { faceCamera, setZoom } from '../../../src/core/renderer';
import { holdHour } from '../../../src/game/clock';
import { holdHallWallsNone } from '../../../src/game/village';
import { groundHeight } from '../../../src/world/ground';
import { drawFrame } from './light';
import { LEAST_OF_HIM, fromAboveAtNoon } from './villageHallOpens';
import { hisPixels, shownOf } from './villageHeroInView';
import type { LightsChecked } from './villageLights';

/** where he stands (from the hall's middle, and z) and how far the wheel is
 * out: behind it, at its corners, beside it... */
const BEHIND = HALL.wall - 1.6;
const ASIDE = HALL.half + 1.2;
/** how far out the wheel is for the last two (the camera over the hall's roof, as in the review's own picture) */
const FURTHER = 0.58;
const STANDS: readonly (readonly [string, number, number, number])[] = [
  ['behind, by the wall', 0, BEHIND, CAMERA.minZoom], ['behind, at the stair', 0, BEHIND - 1.7, CAMERA.minZoom],
  ['the back corner west', -ASIDE, BEHIND, CAMERA.minZoom], ['the back corner east', ASIDE, BEHIND, CAMERA.minZoom],
  ['west of it', -ASIDE, -27, CAMERA.minZoom], ['east of it', ASIDE, -27, CAMERA.minZoom],
  ['on the terrace west', -ASIDE, -18, CAMERA.minZoom],
  ['before the portico', 0, TERRACE.front - 0.8, CAMERA.minZoom],
  ['behind, by the wall, further out', 0, BEHIND, FURTHER], ['east of it, further out', ASIDE, -27, FURTHER],
];
const TURNS = 8;
/** the frames he's given to settle (what thins fades over about a second), and the draws the engine's fades ease on */
const SETTLE = 80;
const DRAWS = 5;
/** the frames a change of the hour is given */
const DUSK = 12;
/** the hours he's read at, and the least of him shown at each. With nothing before him he reads 76% and up at noon (53%
 *  through the stair's thinned pillar), and as little as 17% at midnight, dark on dark ground; behind the stair's whole
 *  pillar, solid, he read 0 at both. */
const HOURS: readonly (readonly [string, number, number])[] = [['noon', 12, LEAST_OF_HIM], ['midnight', 0, 0.12]];
/** how far the camera may stand from where a stand's first turn put it: its height, and its way out from him (m) */
const MOST_MOVED = 0.02;

/** The frame drawn until the engine's own fades have eased. */
async function drawn(lab: Lab): Promise<void> {
  for (let draw = 0; draw < DRAWS; draw++) {
    await lab.step(1);
    drawFrame(lab);
  }
}

/** He shows from every turn at every stand, the camera left alone. */
export async function heroSeenRoundHall(lab: Lab, canary: boolean): Promise<LightsChecked> {
  return fromAboveAtNoon(lab, async () => {
    const wholeWas = RUST.tune.housesWhole;
    holdHallWallsNone(canary);
    if (canary) RUST.tune.housesWhole = 1;
    const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
    let lowest = Infinity;
    try {
      for (const [at, [name, aside, z, zoom]] of (canary ? STANDS.slice(0, 1) : STANDS).entries()) {
        const x = TERRACE.x + aside;
        G.player.walkTo = null;
        G.player.place(new Vec3(x, groundHeight(x, z), z), Math.PI);
        setZoom(zoom);
        const read = HOURS.map(() => [] as number[]);
        let up = NaN, out = NaN, moved = 0, worst = Infinity;
        for (let k = 0; k < TURNS; k++) {
          holdHour(HOURS[0][1]);
          faceCamera((k / TURNS) * 2 * Math.PI);
          await lab.step(SETTLE);
          const eye = G.camera.position, him = G.player.pos;
          const high = eye.y - him.y, away = Math.hypot(eye.x - him.x, eye.z - him.z);
          if (k === 0) {
            up = high;
            out = away;
          }
          moved = Math.max(moved, Math.abs(high - up), Math.abs(away - out));
          let pixels: number[] = [];
          for (const [i, [when, hour, least]] of HOURS.entries()) {
            holdHour(hour);
            if (i > 0) await lab.step(DUSK);
            await drawn(lab);
            // (his outline read once a turn, at noon: the hour moves only the light)
            if (i === 0) pixels = hisPixels(lab);
            if (pixels.length < 100) throw new Error(`lab: village: the hero isn't in the frame ${name}`);
            const shown = shownOf(lab, pixels);
            read[i].push(shown);
            if (shown / least >= worst) continue;
            worst = shown / least;
            if (!canary) moments[at] = await lab.screen(`round the hall: ${name}, the least of him (${when})`, []);
          }
        }
        lowest = Math.min(lowest, worst);
        const shares = HOURS.map(([when, , least], i) =>
          `${read[i].map((r) => (r * 100).toFixed(0)).join(' ')}% at ${when} `
          + `(at least ${least * 100}%)`);
        const line = `${name}: turned round him in ${TURNS}, of him shows ${shares.join(', ')}; the camera's height `
          + `and way off within ${(moved * 100).toFixed(1)} cm`;
        lines.push(line);
        if (worst < 1 || moved > MOST_MOVED) problems.push(line);
      }
      if (canary) return { lines, problems: [], caught: lowest < 1, moments: [] };
      return { lines, problems, caught: null, moments };
    } finally {
      holdHallWallsNone(false);
      RUST.tune.housesWhole = wholeWas;
      holdHour(null);
      setZoom(CAMERA.lobbyZoom);
    }
  });
}
