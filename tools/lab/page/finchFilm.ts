// A normal-speed shot of the actual room. Record the calls on the game clock,
// then render the same voices at those times, independent of readback speed.
import { playInto } from '../../../src/core/audio';
import { hearthfinch } from '../../../src/core/sounds/hearthfinch';
import { filmFrame, type Aim } from './decorShots';
import { type Node, Quat, Vec3 } from './sceneApi.ts';
import type { Lab, Report } from './lab';
import { wavBytes } from './soundMeasure';
import { base64Of } from './sound';
import { stand } from './houses';

type Cue = { frame: number; args: Parameters<typeof hearthfinch.sing> };
const FPS = 30, RATE = 48000, DURATION = 8;

/** A reveal from the room, a close portrait inside the rail, then both
 * footholds in one frame for take-off and landing. */
function camera(t: number, cage: Node): Aim {
  function view(x: number, y: number, angle: number, high: number, distance: number, fov: number): Aim {
    const at = cage.localToWorld(new Vec3(x, y, 0));
    const from = new Vec3(Math.sin(angle), high, Math.cos(angle)).applyQuaternion(cage.getWorldQuaternion(new Quat()));
    return { at, from, distance, fov };
  }
  if (t < 2.2) {
    const u = 0.5 - 0.5 * Math.cos(Math.PI * t / 2.2);
    return view(0, 0.37 + 0.104 * u, -0.47 + 0.47 * u, 0.14 - u * 0.07, 2.24 - 0.92 * u, 52 - 3 * u);
  }
  if (t < 3.82) return view(-0.11, 0.39, 0.32 - 0.36 * (t - 2.2), 0.17, 0.257, 79);
  if (t < 5.45) return view(0, 0.42, 0, 0.078, 0.96, 38);
  if (t < 7) return view(0.109, 0.393, -0.78 + 0.44 * (t - 5.45), 0.25, 0.268, 78);
  return view(0, 0.47, 0.06 * (t - 7), 0.05, 1.28 + (t - 7) * 0.16, 51);
}

async function soundtrack(cues: Cue[]): Promise<string> {
  const c = new OfflineAudioContext(2, RATE * DURATION, RATE);
  const restore = playInto(c);
  try {
    for (const { frame, args } of cues) {
      void c.suspend((frame + 1) / FPS).then(() => {
        hearthfinch.sing(...args);
        return c.resume();
      });
    }
    const buffer = await c.startRendering();
    return base64Of(wavBytes([buffer.getChannelData(0), buffer.getChannelData(1)], RATE));
  } finally {
    restore();
  }
}

/** Record the finch in its room at normal speed. */
export async function finchFilm(
  lab: Lab,
  room: Node
): Promise<Report & { frames: string[]; fps: number; wav: string }> {
  const cage = room.getObjectByName('Hearthfinch cage'),
    pip = cage?.getObjectByName('Pip');
  if (!cage || !pip) throw new Error('dressing: missing hearthfinch');
  await stand(lab, [3.51, 3.45], 1.54);
  const frames: string[] = [], cues: Cue[] = [], problems: string[] = [];
  const old = hearthfinch.sing, drawing = lab.drawing;
  lab.drawing = false;
  const left = pip.position.x;
  let height = pip.position.y;
  try {
    hearthfinch.sing = (...args) => { cues.push({ frame: frames.length - 1, args }); };
    for (let frame = 0; frame < DURATION * FPS; frame++) {
      height = Math.max(height, pip.position.y);
      frames.push(filmFrame(lab, camera(frame / FPS, cage)));
      await lab.step(60 / FPS);
    }
  } finally {
    lab.drawing = drawing;
    hearthfinch.sing = old;
  }
  if (height - pip.position.y < 0.06 || pip.position.x - left < 0.2) problems.push('missed the hop');
  for (const kind of ['chirp', 'wings', 'feet']) {
    if (!cues.some(cue => cue.args[0] === kind)) problems.push('missing ' + kind);
  }
  return { text: `${frames.length} frames, ${cues.length} sounds`, problems, moments: [],
    frames, fps: FPS, wav: await soundtrack(cues) };
}
