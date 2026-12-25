// The studio's cameras on each regular foe, the same for `lab foelook` and the sculpting studio (tools/foes): each by
// the foe's own fixed measures, never by its model's bounds (foeLook.ts says why).
import { Box3, Vec3, type Vec3Tuple } from './sceneApi.ts';
import type { Model } from '../../../src/types';
import { cameraOn, type Shot } from './studio';

/** A foe's fixed frame in the studio (m): how wide and how high it stands, the middle of its head from the ground and
 *  how far ahead of its middle, and how much of it the head's close-up takes in. */
export interface Frame {
  wide: number;
  high: number;
  head: [number, number];
  headSize: number;
  /** the middle of its left hand as it stands (across, up, ahead) and how much of it a close-up takes in, for a foe
   *  with hands to judge */
  hand?: [number, number, number, number];
}

export const FRAMES: Record<string, Frame> = {
  husk: { wide: 1.15, high: 1.9, head: [1.66, 0.3], headSize: 0.46, hand: [0.24, 0.84, 0.36, 0.36] },
  imp: { wide: 1.1, high: 1.5, head: [1.04, 0.22], headSize: 0.62 },
  brute: { wide: 2.6, high: 3.1, head: [2.3, 0.55], headSize: 1.0 },
  witch: { wide: 1.5, high: 2.5, head: [2.05, 0.1], headSize: 0.6 },
  barkhulk: { wide: 2.8, high: 3.4, head: [2.4, 0.5], headSize: 1.1 },
  mossback: { wide: 1.7, high: 1.9, head: [1.32, 0.45], headSize: 0.8 },
  sporecaller: { wide: 1.4, high: 2.1, head: [1.42, 0.15], headSize: 0.8 },
  sandnip: { wide: 1.1, high: 1.45, head: [1.05, 0.24], headSize: 0.66 },
  linenbound: { wide: 1.3, high: 2.1, head: [1.72, 0.25], headSize: 0.62 },
  dustdjinn: { wide: 1.7, high: 2.6, head: [2.05, 0.1], headSize: 0.72 },
  dunestinger: { wide: 2.9, high: 3.6, head: [1.95, 0.6], headSize: 1.1 },
  thornling: { wide: 1.0, high: 1.2, head: [1.02, 0.15], headSize: 0.62 },
};

/** The bosses, pictured only where they're asked for by name: `foelook --foes colossus,thornheart --shots studio
 *  --ab` after changing the Brute's rig or the Hulk's. */
export const BOSS_FRAMES: Record<string, Frame> = {
  // sorted
  bellwarden: { wide: 4.2, high: 6.2, head: [3.6, 1], headSize: 2.6 },
  cantor: { wide: 4.2, high: 8.1, head: [5.9, 0.35], headSize: 1.7 },
  colossus: { wide: 3.7, high: 5.2, head: [3.95, 0.7], headSize: 1.7 },
  deepstone: { wide: 4, high: 6.7, head: [5.5, 0.35], headSize: 1.7 },
  rootmother: { wide: 6.6, high: 8.4, head: [5.8, 0.15], headSize: 1.6 },
  sentinel: { wide: 2.1, high: 3.2, head: [2.68, 0.15], headSize: 0.85 },
  stag: { wide: 7, high: 9.6, head: [5.4, 2.6], headSize: 2 },
  thornheart: { wide: 3.9, high: 6.2, head: [4, 0.7], headSize: 1.9 },
  twinreliquary: { wide: 3.4, high: 6.1, head: [5.15, 0.2], headSize: 1.3 },
  twinslab: { wide: 4.4, high: 5.8, head: [4.85, 0.25], headSize: 1.3 },
};

/** A side the studio's camera looks from (a foe faces +z, its left +x) and what it frames. */
interface View {
  name: string;
  from: Vec3Tuple;
  frames: 'body' | 'head' | 'hand';
}

const VIEWS: readonly View[] = [
  { name: 'front', from: [0, 0.08, 1], frames: 'body' },
  { name: 'quarter', from: [0.72, 0.12, 0.72], frames: 'body' },
  { name: 'side', from: [1, 0.05, 0], frames: 'body' },
  { name: 'back', from: [-0.35, 0.12, -1], frames: 'body' },
  { name: 'above', from: [0.25, 1.25, 1], frames: 'body' },
  { name: 'head', from: [0.35, 0.05, 1], frames: 'head' },
  { name: 'headside', from: [1, 0.05, 0.12], frames: 'head' },
  { name: 'hand', from: [0.6, 0.25, 1], frames: 'hand' },
  { name: 'handside', from: [1, 0.05, 0.05], frames: 'hand' },
];

/** the frames of idle a studio's foe is posed by before its pictures */
const POSED = { from: 0.4, step: 0.1, frames: 3 };

/** The box a view frames round a foe standing at the studio's middle. */
function boxOf(frame: Frame, view: View): Box3 {
  if (view.frames === 'body') {
    const half = frame.wide / 2;
    return new Box3(new Vec3(-half, 0, -half), new Vec3(half, frame.high, half));
  }
  const [across, up, ahead, size] = view.frames === 'hand' ? frame.hand! : [0, ...frame.head, frame.headSize];
  const half = size / 2;
  const least = new Vec3(across - half * 0.62, up - half, ahead - half * 0.62);
  return new Box3(least, new Vec3(across + half * 0.62, up + half, ahead + half * 0.62));
}

/** The views of a foe framed so: a hand's only where it has one to judge. */
export const viewsOf = (frame: Frame): View[] => VIEWS.filter((view) => view.frames !== 'hand' || frame.hand);

/** A picture's camera for each of a foe's views. */
export const framedFrom = (frame: Frame): Shot[] => viewsOf(frame)
  .map((view) => ({ name: view.name, camera: cameraOn(boxOf(frame, view), view.from) }));

/** `model` standing at rest, a moment into its idle, facing +z. */
export function atEase(model: Model): Model {
  for (let k = 0; k < POSED.frames; k++) {
    const t = POSED.from + k * POSED.step;
    model.animate({ t, dt: POSED.step, phase: 0, move: 0, action: null, hit: 0, dead: -1 });
  }
  model.root.updateMatrixWorld(true);
  return model;
}
