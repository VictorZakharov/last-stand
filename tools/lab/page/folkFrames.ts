// The studio's cameras on the village's folk (tools/foes): as the foes' (foeFrames.ts), each by the villager's own
// fixed measures, with the face square on and from the three quarters, and as the run's camera and one over the
// shoulder meet them.
import { Box3, Vec3, type Vec3Tuple } from './sceneApi.ts';
import type { Frame } from './foeFrames';
import { cameraOn, type Shot } from './studio';

/** Each villager's frame (m): how wide and high he stands, his head's middle (up, ahead) and how much a close-up of it
 *  takes in, and his left hand. */
export const FOLK_FRAMES: Record<string, Frame> = {
  keeper: { wide: 0.95, high: 1.92, head: [1.68, 0.06], headSize: 0.36, hand: [0.27, 0.8, 0.04, 0.3] },
  scholar: { wide: 0.95, high: 1.92, head: [1.68, 0.06], headSize: 0.42, hand: [0.27, 0.8, 0.04, 0.3] },
};

/** A side a villager is looked at from (he faces +z, his left +x) and what it frames. */
interface View {
  name: string;
  from: Vec3Tuple;
  frames: 'body' | 'chest' | 'head' | 'hand';
}

const VIEWS: readonly View[] = [
  { name: 'front', from: [0, 0.05, 1], frames: 'body' },
  { name: 'quarter', from: [0.6, 0.08, 0.8], frames: 'body' },
  { name: 'side', from: [1, 0.05, 0], frames: 'body' },
  { name: 'back', from: [-0.35, 0.1, -1], frames: 'body' },
  { name: 'above', from: [0.25, 1.25, 1], frames: 'body' },
  { name: 'chest', from: [0.3, 0.12, 1], frames: 'chest' },
  { name: 'face', from: [0, 0.02, 1], frames: 'head' },
  { name: 'head', from: [0.62, 0.05, 0.8], frames: 'head' },
  { name: 'headside', from: [1, 0.03, 0.02], frames: 'head' },
  { name: 'hand', from: [0.9, 0.2, 0.6], frames: 'hand' },
];

/** how much of him from the waist up a view of his chest takes in (m) */
const CHEST_HIGH = 0.95;

/** The box a view frames round a villager standing at the studio's middle. */
function boxOf({ wide, high, head, headSize, hand }: Frame, { frames }: View): Box3 {
  const half = wide / 2;
  if (frames === 'body') return new Box3(new Vec3(-half, 0, -half), new Vec3(half, high, half));
  if (frames === 'chest')
    return new Box3(new Vec3(-half * 0.55, high - CHEST_HIGH, -0.1), new Vec3(half * 0.55, high, 0.1));
  const [across, up, ahead, size] = frames === 'hand' ? hand! : [0, ...head, headSize];
  const reach = new Vec3(size * 0.31, size / 2, size * 0.31);
  const middle = new Vec3(across, up, ahead);
  return new Box3(middle.clone().sub(reach), middle.clone().add(reach));
}

/** A picture's camera for each of a villager's views. */
export const folkFramed = (frame: Frame): Shot[] => VIEWS
  .map((view) => ({ name: view.name, camera: cameraOn(boxOf(frame, view), view.from) }));
