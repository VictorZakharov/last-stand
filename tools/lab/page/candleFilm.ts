// A fixed-clock orbit around the chess table's candle. Read the tongue's highest point from the drawn mesh.
import { filmFrame } from './decorShots';
import { flamesNow } from './dressingReads';
import { stand } from './houses';
import type { Lab, Report } from './lab';
import { type Node, Vec3 } from './sceneApi.ts';

const FPS = 30;
const SECONDS = 6;
const TABLE = 0.76;
const WICK = TABLE + 0.008 + 0.16;
const MIN_TRAVEL = 0.004;

/** The only flame rising from the chess table. Read its tip's horizontal position, in metres. */
function tip(room: Node, x: number, z: number): number {
  const mesh = flamesNow(room);
  if (!mesh) throw new Error('no visible flames');
  const { at } = mesh;
  let highest = WICK + 0.03;
  let found = NaN;
  for (let i = 0; i < at.length; i += 3) {
    const y = at[i + 1];
    if (y <= highest || y > WICK + 0.1) continue;
    if (Math.hypot(at[i] - x, at[i + 2] - z) > 0.07) continue;
    highest = y;
    found = at[i];
  }
  if (!Number.isFinite(found)) throw new Error('missing chess candle');
  return found;
}

/** Compare the same six seconds before and after a change. A frozen flame must fail the travel check. */
export async function candleFilm(lab: Lab, room: Node, canary: boolean):
  Promise<Report & { frames: string[]; fps: number }> {
  await stand(lab, [1, 1.65], Math.PI);
  // Read the actual flame mesh, even when the room came from a pack rather than a live builder.
  const mesh = flamesNow(room);
  if (!mesh) throw new Error('no candle flames in tavern');
  const candles: Vec3[] = [];
  for (let i = 0; i < mesh.at.length; i += mesh.points * 3) {
    const foot = new Vec3(mesh.at[i], mesh.at[i + 1], mesh.at[i + 2]);
    if (Math.abs(foot.y - WICK) < 0.01 && Math.hypot(foot.x - 0.3, foot.z + 0.2) < 0.5) candles.push(foot);
  }
  if (candles.length !== 1) throw new Error(`found ${candles.length} flames by the chess board`);
  const { x, z } = candles[0];
  const frames: string[] = [];
  const samples: number[] = [];
  const drawing = lab.drawing;
  lab.drawing = false;
  try {
    for (let frame = 0; frame < SECONDS * FPS; frame++) {
      const t = frame / (SECONDS * FPS);
      const angle = -0.8 + 2.1 * t;
      const back = Math.max(0, 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, (t - 0.64) / 0.36)));
      const at = new Vec3(x, WICK - 0.018 - 0.049 * back, z);
      const from = new Vec3(Math.sin(angle), 0.3 + 0.21 * back, Math.cos(angle));
      frames.push(filmFrame(lab, { at, from, distance: 0.245 + 0.25 * back, fov: 43 }));
      samples.push(tip(room, x, z));
      await lab.step(60 / FPS);
    }
  } finally {
    lab.drawing = drawing;
  }
  if (canary) samples.fill(samples[0]);
  const travel = Math.max(...samples) - Math.min(...samples);
  const problems = (travel < MIN_TRAVEL) === canary ? [] : ['unexpected flame motion'];
  const text = `${frames.length} frames, chess candle tip spans ${(travel * 1000).toFixed(1)} mm along x`;
  return { text, problems, moments: [], frames, fps: FPS };
}
