// `lab villagelife --only shadows`: an animal's shadow stays on the ground from frame to frame. Each kind is watched
// as it goes about by itself, the game's own frames drawn one by one with the sun's shadow drawn every other one (a
// fast screen's, and Very low's), and every pixel read that darkens or lightens for one frame and goes back.
import { Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import type { AnimalKind } from '../../../src/data/villageAnimals';
import { setShadowInTurns, shadowInTurnsNow } from '../../../src/core/renderer';
import { animalsNow } from '../../../src/game/villageAnimals';
import type { Creature } from '../../../src/world/animals';
import { G } from '../../../src/state';
import { lastDrawn } from './light';

const KINDS: AnimalKind[] = ['cat', 'cow', 'dog', 'goat', 'hen', 'rooster', 'sheep'];
/** how many frames of each are read, one after another */
const FRAMES = 16;
/** a pixel in so many each way is read */
const EVERY = 6;
/** how far a pixel goes from both its frames to have come and gone (a share of its brightness, and at least so much) */
const JUMP = { share: 0.22, least: 0.02 };
/** the share of the pixels that may, in the worst frame: a leg passing, a blade of grass */
const MOST = 0.004;
/** how far off its place an animal's shadow is drawn for the canary (m) */
const ASIDE = 6;

/** The brightness of the frame last drawn, thinned out. */
function brightness(): Float32Array {
  const { pixels, width, height } = lastDrawn();
  const [across, up] = [Math.floor(width / EVERY), Math.floor(height / EVERY)];
  const out = new Float32Array(across * up);
  for (let y = 0; y < up; y++) {
    for (let x = 0; x < across; x++) {
      const at = (y * EVERY * width + x * EVERY) * 4;
      out[y * across + x] = 0.3 * pixels[at] + 0.6 * pixels[at + 1] + 0.1 * pixels[at + 2];
    }
  }
  return out;
}

/** The share of the pixels of `now` that left both `before` and `after` the same way. */
function cameAndWent(before: Float32Array, now: Float32Array, after: Float32Array): number {
  let gone = 0;
  for (let k = 0; k < now.length; k++) {
    const [from, to] = [now[k] - before[k], now[k] - after[k]];
    const enough = Math.max(JUMP.least, JUMP.share * Math.max(before[k], now[k]));
    if (from * to > 0 && Math.min(Math.abs(from), Math.abs(to)) > enough) gone++;
  }
  return gone / now.length;
}

/** `FRAMES` of the game's own frames of `beast`, the camera held over it; with `aside`, every other one is drawn with
 *  it off its place, as a film's was. */
async function framesOf(lab: Lab, beast: Creature, aside: boolean): Promise<Float32Array[]> {
  const at = beast.root.position.clone();
  const eye = new Vec3(at.x + 1.6, 2.3, at.z + 1.6);
  const frames: Float32Array[] = [];
  const posed = beast.pose.bind(beast);
  let drawn = 0;
  beast.pose = (pose) => {
    posed(pose);
    if (aside && drawn % 2) beast.root.position.x += ASIDE;
  };
  const drawing = lab.drawing;
  const { camera } = G;
  // (set over it as the draw takes its place, after the game has set it behind the hero)
  const placed = camera.updateMatrixWorld.bind(camera);
  camera.updateMatrixWorld = (force?: boolean) => {
    camera.position.copy(eye);
    camera.lookAt(at);
    placed(force);
  };
  try {
    lab.drawing = true;
    for (; drawn < FRAMES; drawn++) {
      await lab.step(1);
      frames.push(brightness());
    }
  } finally {
    lab.drawing = drawing;
    camera.updateMatrixWorld = placed;
    beast.pose = posed;
  }
  return frames;
}

/** Each kind's shadow watched from frame to frame. */
export async function shadowsSteady(lab: Lab, canary: boolean, problems: string[], lines: string[]): Promise<void> {
  const inTurns = shadowInTurnsNow();
  setShadowInTurns(true);
  try {
    for (const kind of KINDS) {
      const { beast } = animalsNow().find(({ animal }) => animal.kind === kind)!;
      const { x, z } = beast.root.position;
      G.player.place(new Vec3(x + 7, 0, z + 4), 0);
      await lab.step(20);
      const frames = await framesOf(lab, beast, canary);
      let worst = 0;
      for (let k = 1; k + 1 < frames.length; k++) {
        worst = Math.max(worst, cameAndWent(frames[k - 1], frames[k], frames[k + 1]));
      }
      const said = `${(worst * 100).toFixed(2)}% of the picture for one frame, at the worst of ${FRAMES}`;
      lines.push(`${kind}: comes and goes: ${said}`);
      if (worst > MOST) problems.push(`villagelife: the ${kind}'s shadow comes and goes (${said})`);
    }
  } finally {
    setShadowInTurns(inTurns);
  }
}
