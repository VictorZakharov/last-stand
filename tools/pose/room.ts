// A house's room on the pose studio's page: staged alone, as the lab's headless host stages it, and pictured from its
// named eyes (`tools/lab/page/roomEyes/<room>.ts`), graded as the game grades it. A change to a room is looked at in
// seconds from a save; `lab roomviews` pictures the same eyes in the whole game, this tree's beside another commit's.
import { Vec3 } from '../../src/engine/api/index.ts';
import { PIPELINES } from '../../src/engine/pipelinesAside';
import { G } from '../../src/state';
import type { ViewMode } from '../../src/core/renderer';
import type { RoomId } from '../../src/data/houses';
import type { Eye } from '../lab/page/roomViews';

/** the frames the room runs before it's pictured: its flames up, its lamps' shadows drawn */
const SETTLES = 40;
/** the frames drawn at an eye before the one that's read: the eye's adaptation to it, its shadows */
const DRAWN = 24;
/** how long an eye's pipelines may take to compile (ms) */
const COMPILES = 40_000;
const FOV = 60;
const QUALITY = 0.92;

/** A module by its plain address (keeper.ts says why). */
const load = new Function('id', 'return import(id)') as (id: string) => Promise<any>;

interface Staged {
  room: {
    relief?: { upper?: { top: number } };
    update: (dt: number, t: number) => void;
    cutAway: (eye: Vec3, whole: boolean) => void;
  };
  /** its upper floor's height (m), 0 where it has none */
  upper: number;
  frame: number;
  render: () => void;
}

let staged: Promise<Staged> | null = null;

/** Room `id` alone, lit as the game lights it (once a page), and graded as it is in `view`: each view has the eye
 *  adapt to light of its own, and a close picture graded as the top-down view showed its brightest parts darker than
 *  their surroundings. */
async function stage(id: RoomId, view: ViewMode): Promise<Staged> {
  // (before the room: the overlay's glyphs and its layer import each other, and only this way round do they load)
  await load('/src/ui/overlay/glyphs.ts');
  const { stageRoom, FRAME_S } = await load('/tools/lab/headless/stage.mjs');
  const { room, renderer } = await stageRoom(load, id);
  renderer.setView(view);
  while (!renderer.viewSettled()) renderer.updateCamera(FRAME_S, G.player.pos, G.player.framedHeight(), 0);
  // (its own update, not the stage's whole frame: that reads the village's sights, which isn't built here)
  for (let k = 0; k < SETTLES; k++) {
    G.time += FRAME_S;
    room.update(FRAME_S, G.time);
  }
  return { room, upper: room.relief?.upper?.top ?? 0, frame: FRAME_S, render: renderer.render };
}

/** The game's camera at `eye`, the walls between cut away, the hero (drawn nowhere) stood under it on the eye's floor:
 *  the room shows its upper floor only to someone on it. */
function look({ room, upper }: Staged, { from, to, fov, up }: Eye): void {
  G.player.place(new Vec3(from[0], up ? upper : 0, from[2]), 0);
  const { camera } = G;
  camera.position.set(...from);
  camera.fov = fov ?? FOV;
  camera.near = 0.02;
  camera.updateProjectionMatrix();
  camera.lookAt(new Vec3(...to));
  camera.updateMatrixWorld();
  room.cutAway(camera.position, true);
}

/** The frame drawn till no draw is left out for a pipeline still compiling, then on till it's steady. */
async function drawnWhole({ room, frame, render }: Staged): Promise<void> {
  const began = performance.now();
  for (let steady = 0; steady < DRAWN;) {
    const unready = PIPELINES.unready;
    G.time += frame;
    room.update(frame, G.time);
    // (each frame, as the game does: the gallery's fade is set off by it, and asked once it stood hidden from upstairs)
    room.cutAway(G.camera.position, true);
    render();
    steady = PIPELINES.unready === unready ? steady + 1 : 0;
    if (performance.now() - began > COMPILES) throw new Error('the room\'s pipelines never came');
    if (!steady) await new Promise((done) => setTimeout(done, 4));
  }
}

/** Room `id` pictured from those of its eyes whose names start with one of `views` (all, asked for none), graded as
 *  the game's `view` is. */
export async function roomPictures(id: RoomId, eyes: Record<string, Eye>, views: string[] | null, view: ViewMode):
  Promise<{ name: string; picture: string }[]> {
  staged ??= stage(id, view);
  const set = await staged;
  const names = Object.keys(eyes).filter((name) => !views || views.some((view) => name.startsWith(view)));
  if (!names.length) throw new Error(`no eye of the ${id} starts with ${views}: ${Object.keys(eyes).join(', ')}`);
  const pictures = [];
  for (const name of names) {
    look(set, eyes[name]);
    await drawnWhole(set);
    // (read in the task that drew it)
    set.render();
    pictures.push({ name, picture: G.renderer.domElement.toDataURL('image/jpeg', QUALITY) });
  }
  return pictures;
}
