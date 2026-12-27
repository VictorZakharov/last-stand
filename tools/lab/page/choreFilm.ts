// Film Bertram's tools on the surfaces they touch, including a clean sweep starting before the first ring.
import { type InstancedMesh, type Node, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { BAR, PLACES } from '../../../src/data/tavern';
import { particles } from '../../../src/fx/particles';
import { filmFrame, type Aim } from './decorShots';
import { framesUntil } from './keeperKit';
import type { Film } from './keeperWorkFilm';

const FPS = 20;
const EVERY = 60 / FPS;

/** Count only live particles born in the hearth or on the boards in front of the counter. */
function around(points: number[], room: Node, fire: boolean): number {
  const p = new Vec3();
  let hits = 0;
  for (let i = 0; i < points.length; i += 3) {
    room.worldToLocal(p.set(points[i], points[i + 1], points[i + 2]));
    if (fire && Math.abs(p.x - 0.6) < 0.58 && p.z < -3.13 && p.y < 0.65) hits++;
    if (!fire && p.x > 0.8 && p.x < 2.7 && p.z < 1.5 && Math.abs(p.y) < 0.08) hits++;
  }
  return hits;
}

/** Match chore starts across revisions. Older builds have no ring mesh, so record those as zero. */
export async function choreFilm(lab: Lab, tv: TavernKeeper, room: Node): Promise<Film> {
  const frames: string[] = [];
  const problems: string[] = [];
  const marks = room.getObjectByName('ale rings') as InstancedMesh | undefined;
  const rag = room.getObjectByName('keeper rag flat');
  if (!rag) throw new Error('missing flat towel');
  const before = marks?.count ?? 0;
  let after = before;
  let motes = 0;
  let sparks = 0;
  const drawing = lab.drawing;
  lab.drawing = false;
  async function start(task: string, step: string) {
    tv.setTask(task);
    if (!await framesUntil(lab, () => tv.doing().step === step)) throw new Error('missed ' + step);
  }
  async function frame(shot: Aim) {
    shot.at = room.localToWorld(shot.at);
    frames.push(filmFrame(lab, shot));
    await lab.step(EVERY);
  }
  try {
    await start('wipeBar', 'wipe bar');
    const target = PLACES.tap.z - 0.15;
    const direction = Math.sign(target - tv.workPlace()!.z);
    if (!await framesUntil(lab, () => direction * (target - tv.workPlace()!.z) < 0.78, 520)) {
      throw new Error('the towel never approached the tap');
    }
    for (let i = 0; i < 4 * FPS; i++) {
      const at = new Vec3(BAR.x + 0.06, BAR.top, target + direction * 0.12 * (i / FPS - 2));
      await frame({ at, from: new Vec3(-0.45, 1, 0.09), distance: 0.88, fov: 47 });
    }
    after = marks?.count ?? 0;
    if (marks && after >= before) problems.push('the rag took up no rings');
    await start('sweep', 'sweep');
    for (let i = 0; i < 3 * FPS; i++) {
      const at = new Vec3(1.67, 0.26, tv.workPlace()!.z - 0.79);
      await frame({ at, from: new Vec3(0.23, 0.75, -1), distance: 1.31, fov: 58 });
      motes = Math.max(motes, around(particles.smoke.born(), room, false));
    }
    if (marks && !motes) problems.push('no dust came off the boards');
    await start('stoke', 'stoke fire');
    for (let i = 0; i < 5 * FPS; i++) {
      const at = new Vec3(0.63, 0.59, -3.13);
      await frame({ at, from: new Vec3(1, 0.13, 0.69), distance: 1.8, fov: 54 });
      sparks = Math.max(sparks, around(particles.glow.born(), room, true));
    }
  } finally {
    lab.drawing = drawing;
  }
  const text = `rings ${before} to ${after}, peak particles near bristles ${motes} and fire ${sparks}`;
  return { text, problems, frames, fps: FPS };
}
