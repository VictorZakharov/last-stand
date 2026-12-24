// `lab ruinswake`'s reading of the seal's breaking (shot 5 of the ruins' waking, wide from behind him): its sparks
// burst at the lock, three metres down the stair, and must be seen there. Read from the frame drawn with the glowing
// particles shown and hidden, `BURST_FRAMES` after the seal breaks: how far up or down the screen from the lock the
// middle of their light is, in metres at the lock's distance (`OFF_MOST`), and how much of it hangs over the door
// (`OVER_MOST`). Bounced off one ground for every particle, the village's own, the sparks were all held up at the
// stair's head: a flat row of white dots above the door, none at the lock (from the owner, of a clip: "bug?").
import type { Mesh } from '../../../src/engine/api/index.ts';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { TUNE } from '../../../src/engine/globals';
import { particles } from '../../../src/fx/particles';
import * as wake from '../../../src/game/ruinsWake';
import { holdWake } from '../../../src/game/ruinsWake';
import { G } from '../../../src/state';
import type { Lab, Pictured } from './lab';
import { drawFrame, type Canvas } from './light';
import { lightAt, sealNode } from './sealLit';

/** the shot the seal breaks in (its index in `SHOTS`) */
export const BREAK_SHOT = 4;
/** the clock (s on the song) held in the shot before the break, and just past it */
const BEFORE = 12.7;
const BROKEN = 13.02;
/** frames stepped before the break (what glowed before it gone), and after it, its sparks out and still bright */
const SETTLED = 60;
const BURST_FRAMES = 20;
/** how far round the lock the sparks are looked for (m at its distance) */
const ROUND = 3.5;
/** how much lighter a pixel must be with the particles for a spark to be on it, and the fewest such pixels */
const ON_SPARK = 0.02;
const PIXELS_LEAST = 200;
/** the furthest the sparks' middle may stand from the lock, up or down (m) */
const OFF_MOST = 1;
/** how far over the lock is over the door (m), and the most of the sparks' light that may hang there (a share) */
const OVER_DOOR = 1.7;
const OVER_MOST = 0.1;

/** The floor the seal's sparks fall to, where the tree has it (read through the namespace: main hasn't got it). */
const sealBreak = (): { ground: number } | undefined => (wake as { SEAL_BREAK?: { ground: number } }).SEAL_BREAK;

/** Where the lock is in the frame (pixels, from its foot up), and how many pixels a metre is at its distance. */
interface LockSeen { x: number; y: number; metre: number }

function lockSeen(node: Mesh, frame: Canvas): LockSeen {
  const lock = node.getWorldPosition(new Vec3());
  const inFrame = (point: Vec3): { x: number; y: number } => {
    const at = point.project(G.camera);
    return { x: (at.x + 1) / 2 * frame.width, y: (at.y + 1) / 2 * frame.height };
  };
  const up = new Vec3(0, 1, 0).applyQuaternion(G.camera.quaternion);
  const over = inFrame(lock.clone().add(up));
  const at = inFrame(lock);
  return { ...at, metre: over.y - at.y };
}

/** The sparks as seen: their pixels, the height over the lock their light is half over and half under (m), and the
 *  share of it over the door. */
interface SparksSeen { pixels: number; middle: number; over: number }

function sparksIn(shown: Canvas, hidden: Canvas, lock: LockSeen): SparksSeen {
  const reach = ROUND * lock.metre;
  const fromX = Math.max(0, Math.floor(lock.x - reach)), toX = Math.min(shown.width, Math.ceil(lock.x + reach));
  const fromY = Math.max(0, Math.floor(lock.y - reach)), toY = Math.min(shown.height, Math.ceil(lock.y + reach));
  const rows: { height: number; light: number }[] = [];
  let pixels = 0;
  let whole = 0;
  for (let y = fromY; y < toY; y++) {
    let light = 0;
    for (let x = fromX; x < toX; x++) {
      const gain = lightAt(shown, x, y) - lightAt(hidden, x, y);
      if (gain < ON_SPARK) continue;
      light += gain;
      pixels++;
    }
    rows.push({ height: (y - lock.y) / lock.metre, light });
    whole += light;
  }
  let under = 0;
  let middle = 0;
  let over = 0;
  for (const { height, light } of rows) {
    if (under < whole / 2) middle = height;
    under += light;
    if (height > OVER_DOOR) over += light;
  }
  return { pixels, middle, over: whole > 0 ? over / whole : 0 };
}

/** The frame drawn with the glowing particles shown or hidden (read a frame after, as the engine shows them). */
function drawnWith(lab: Lab, shown: boolean): Canvas {
  const { points } = particles.glow;
  const before = points.visible;
  points.visible = shown;
  try {
    drawFrame(lab);
    return drawFrame(lab);
  } finally {
    points.visible = before;
  }
}

/** The clock's frames stepped and drawn: the engine moves the particles by each frame it draws. */
async function stepDrawn(lab: Lab, frames: number): Promise<void> {
  const { drawing } = lab;
  lab.drawing = true;
  try {
    await lab.step(frames);
  } finally {
    lab.drawing = drawing;
  }
}

/** The seal broken by the waking's clock and its sparks read, before anything later in the shot is held (it breaks
 *  once a waking); pictured as the player sees them. */
export async function breakCheck(lab: Lab, lines: string[], problems: string[]): Promise<Pictured> {
  holdWake(BEFORE);
  await stepDrawn(lab, SETTLED);
  holdWake(BROKEN);
  await stepDrawn(lab, BURST_FRAMES);
  const { bloom } = TUNE;
  TUNE.bloom = 0;
  try {
    const hidden = drawnWith(lab, false);
    const shown = drawnWith(lab, true);
    const seen = sparksIn(shown, hidden, lockSeen(sealNode(), shown));
    judged(seen, lines, problems);
  } finally {
    TUNE.bloom = bloom;
  }
  return lab.screen('ruinswake-break', [`${BROKEN.toFixed(1)} s: the seal breaks, its sparks at the lock`]);
}

/** What was seen of the sparks, said and judged. */
function judged(seen: SparksSeen, lines: string[], problems: string[]): void {
  const over = `${(seen.over * 100).toFixed(1)}%`;
  const side = seen.middle < 0 ? 'under' : 'over';
  const off = `${Math.abs(seen.middle).toFixed(2)} m ${side} the lock`;
  lines.push(`  the seal's sparks: ${seen.pixels} pixels lit, their middle ${off}, `
    + `${over} of their light over the door`);
  if (seen.pixels < PIXELS_LEAST) problems.push(`the seal's sparks: only ${seen.pixels} pixels lit as it breaks`);
  if (Math.abs(seen.middle) > OFF_MOST) problems.push(`the seal's sparks: their middle ${off}`);
  if (seen.over > OVER_MOST) problems.push(`the seal's sparks: ${over} of their light over the door`);
}

/** what the canary must be found by, and the words of the problem that finds it */
const PLANTED = [['off the lock', 'their middle'], ['held up over the door', 'over the door']] as const;

/** The sparks falling to the village's ground, as they did: each reading must find it. */
export async function breakCanary(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  const now = sealBreak();
  if (!now) throw new Error('lab: ruinswake: this tree has no SEAL_BREAK to plant the canary in');
  const { ground } = now;
  const wrong: string[] = [];
  now.ground = 0;
  try {
    await breakCheck(lab, lines, wrong);
  } finally {
    now.ground = ground;
  }
  for (const [what, says] of PLANTED) {
    const caught = wrong.some((problem) => problem.includes(says));
    lines.push(`canary: the sparks held up at the village's ground, ${what}: ${caught ? 'caught' : 'missed'}`);
    if (!caught) problems.push(`canary missed: the sparks held up at the village's ground, ${what}`);
  }
}
