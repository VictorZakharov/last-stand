// A room's own folk looked at on the pose studio's page: from a side of him, whole or a part of him close up, what
// stands between the eye and him cut away. The tavern's keeper (keeper.ts) and the library's scholar (scholar.ts) are
// pictured by it.
import { HemisphereLight, PerspectiveCamera, Vec3, type Node } from '../../src/engine/api/index.ts';
import { G } from '../../src/state';
import type { Lab } from '../lab/page/lab';
import { studioPicture } from '../lab/page/studio';

/** how he's looked at: a turn from the way he faces (rad), how high the eye is over his middle and how far off (m) */
interface Side {
  turn: number;
  up: number;
  far: number;
  /** what's looked at instead of his middle: his hands at work, so high and so far ahead of him, and how near them the
   *  picture begins (a case or a desk beside him is nearer the eye than he is; m) */
  hands?: { high: number; ahead: number; cleared: number };
}
const HANDS = { high: 1.32, ahead: 0.35, cleared: 0.8 };
const SIDES: Record<string, Side> = {
  front: { turn: 0, up: 0.25, far: 2.9 },
  left: { turn: Math.PI / 2, up: 0.25, far: 2.9 },
  right: { turn: -Math.PI / 2, up: 0.25, far: 2.9 },
  back: { turn: Math.PI, up: 0.25, far: 2.9 },
  above: { turn: Math.PI, up: 2.6, far: 1.1 },
  beside: { turn: 1.9, up: 0.3, far: 1.7, hands: HANDS },
  across: { turn: -1.9, up: 0.3, far: 1.7, hands: HANDS },
  over: { turn: 2.6, up: 0.75, far: 1.5, hands: HANDS },
};
/** Whether `view` looks at his hands past his shoulder, so it's to turn with him wherever he works. */
export const atHisHands = (view: string): boolean => !!SIDES[view]?.hands;
/** his middle over the floor (m), the lens (degrees), and how near him the picture begins: what stands between the eye
 *  and him (the bar, a barrel) is cut away (m) */
const MIDDLE = 0.92;
const LENS = 40;
const CLEARED = 1.15;
/** a part looked at close up: how far off the eye is, how near it the picture begins, and how high it is (m) */
const NEAR = { far: 0.75, cleared: 0.42, up: 0.12 };
const SHAPE = 0.72;
/** how much fuller the room's sky lights him here: by the tavern's own evening his apron and legs were black */
const FULLER = 3.5;
const FRAME_QUALITY = 0.9;

/** Who's pictured, and in which room. */
export interface Looked {
  root: Node;
  room: { cutAway: (eye: Vec3, whole: boolean) => void };
}

/** A part of his looked at close up: its joint, how far over it, and, where they aren't `NEAR`'s,
 *  how far off the eye is
 *  and how near the part the picture begins (m). */
export interface Part { joint: Node; up: number; far?: number; cleared?: number }

/** A module by its plain address: an import of a name in a variable is given a query by Vite, and the page had a second
 *  copy of each module, the game's state among them. */
export const load = new Function('id', 'return import(id)') as (id: string) => Promise<any>;

/** The room `id` alone, lit fuller than the game lights it, its folk in it, and how long a frame of it is (s). */
export async function roomAlone(id: string): Promise<{ room: any; frame: number }> {
  // (before the room: the overlay's glyphs and its layer import each other, and only this way round do they load)
  await load('/src/ui/overlay/glyphs.ts');
  const began = performance.now();
  const { stageRoom, FRAME_S } = await load('/tools/lab/headless/stage.mjs');
  const { room } = await stageRoom(load, id);
  const stood = performance.now();
  for (const wait of room.seatFolk()) if (wait) await wait;
  console.info(`the room ${Math.round(stood - began)} ms, its folk ${Math.round(performance.now() - stood)} ms`);
  G.scene.traverse((light) => { if (light instanceof HemisphereLight) light.intensity *= FULLER; });
  return { room, frame: FRAME_S };
}

/** The way `root` faces (rad, the world's). */
export function facingOf(root: Node): number {
  const ahead = new Vec3(0, 0, 1).transformDirection(root.matrixWorld);
  return Math.atan2(ahead.x, ahead.z);
}

/** Him from `view`, or a part of him `near`, the sides taken from `facing` (rad), so a turn of his is seen as one: a
 *  JPEG's `data:` address. */
export async function shoot({ root, room }: Looked, view: string, facing: number, near?: Part): Promise<string> {
  const side = SIDES[view];
  if (!side) throw new Error(`no view ${view} (the views: ${Object.keys(SIDES).join(', ')})`);
  const middle = (near?.joint ?? root).getWorldPosition(new Vec3());
  middle.y += near?.up ?? side.hands?.high ?? MIDDLE;
  if (side.hands && !near) {
    middle.x += Math.sin(facing) * side.hands.ahead;
    middle.z += Math.cos(facing) * side.hands.ahead;
  }
  const far = near ? near.far ?? NEAR.far : side.far;
  const turn = facing + side.turn;
  const camera = new PerspectiveCamera(LENS, 1, 0.05, 60);
  camera.position.set(
    middle.x + Math.sin(turn) * far, middle.y + (near ? NEAR.up : side.up), middle.z + Math.cos(turn) * far,
  );
  const cleared = near ? near.cleared ?? NEAR.cleared : side.hands?.cleared ?? CLEARED;
  camera.near = Math.max(0.05, camera.position.distanceTo(middle) - cleared);
  camera.lookAt(middle);
  camera.updateMatrixWorld();
  room.cutAway(camera.position, true);
  const image = await studioPicture({ drawing: false } as Lab, G.scene, camera, SHAPE);
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return canvas.toDataURL('image/jpeg', FRAME_QUALITY);
}
