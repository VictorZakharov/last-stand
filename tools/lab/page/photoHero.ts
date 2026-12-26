// tools/lab `photo`'s reading of the hero himself: whether his body is drawn, place by place on it, as the engine says
// what each pixel shows (seen.ts). Read as photo mode opens, with Hide hero ticked and with it unticked again: his
// meshes' layers said "hidden, and shown again" while most of him was on a layer no camera draws, the hero merged into
// a few meshes (`heroAsOne.ts`) as his pieces' layers were put by. His canary leaves him so.
import { type Mesh, type Node, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { photoCamera, type PhotoCamera } from '../../../src/ui/photo';
import { CROWD_LAYER, WORLD_LAYER } from '../../../src/core/layers';
import { apartBecause } from '../../../src/entities/models/heroAsOne';
import { saidOf, seenNow, type Seen } from './seen';

/** What a reading found: its line, and its problems. */
export interface HeroFound {
  lines: string[];
  problems: string[];
}

/** How he is read as one moment draws him: the pixels he has, and each place of his body no view shows him at, with
 *  what shows there. */
export interface HeroDrawn {
  pixels: number;
  missing: string[];
}

/** what the canary's problem says, as `photo` looks for it */
export const HERO_NOT_DRAWN = 'of him not drawn';

/** the ways he's looked at from (rad round him from his front), a place covered from one read from the next, and how
 *  far off, how high over level (rad) and through what lens (degrees): all of him in the frame */
const LOOKED_FROM = [0, 0.8, -0.8, Math.PI];
const LOOKED_AT = { distance: 3.8, pitch: 0.12, fov: 45 };
/** where on him the camera looks, a share of his height */
const MIDDLE = 0.52;
/** frames for photo mode's camera to be placed */
const CAMERA_FRAMES = 2;
/** how much his pixels may change from before he was hidden to after, a share of them */
const PIXELS_SLACK = 0.02;
/** the middle of his skull over the head's joint (m) */
const SKULL_UP = 0.12;
/** how far before or behind a place of him what shows there may be and still be his (m) */
const HIS_DEPTH = 0.35;

/** A place of his body, in the world. */
interface BodyPlace {
  name: string;
  at: Vec3;
}

/** What is left of him with Hide hero ticked: his pixels, and the places of him that still show. */
export interface HeroLeft {
  pixels: number;
  places: string[];
}

/** The places of his body read, each inside it, in the world. */
function placesOnHim(): BodyPlace[] {
  const { joints } = G.player.model;
  if (!joints) throw new Error('lab: photo: the hero has no joints to be read at');
  const place = (name: string, joint: Node, up = 0): BodyPlace => (
    { name, at: joint.localToWorld(new Vec3(0, up, 0)) }
  );
  return [
    place('head', joints.head, SKULL_UP),
    place('chest', joints.chest),
    place('hips', joints.hips),
    place('left elbow', joints.elbowL),
    place('right elbow', joints.elbowR),
    place('left hand', joints.handL),
    place('right hand', joints.handR),
    place('left knee', joints.kneeL),
    place('right knee', joints.kneeR),
    place('left ankle', joints.ankleL),
    place('right ankle', joints.ankleR),
  ];
}

/** Whether `mesh` is of the hero: one of his own, or one his pieces were merged into. */
function ofHim(mesh: Mesh): boolean {
  if (mesh.userData.bodyOf === G.player.obj) return true;
  let node: Node | null = mesh;
  while (node && node !== G.player.obj) node = node.parent;
  return node !== null;
}

/**
 * Whether what `seen` shows at `place` is his: a mesh of his, or one with a geometry of his at his own distance. His
 * hands' geometry is the village's folk's too, and of several with one geometry the frame names the one standing
 * nearest, which a skinned mesh's own place doesn't say: his hands were told as the scholar's, and as not drawn.
 */
function showsHim(seen: Seen, place: BodyPlace): boolean {
  const there = seen.at(place.at);
  if (!there?.mesh) return false;
  if (ofHim(there.mesh)) return true;
  const { geometry } = there.mesh;
  let shared = false;
  G.player.obj.traverse((node) => {
    if ((node as Mesh).isMesh && (node as Mesh).geometry === geometry) shared = true;
  });
  const depth = -place.at.clone().applyMatrix4(G.camera.matrixWorldInverse).z;
  return shared && Math.abs(there.depth - depth) < HIS_DEPTH;
}

/** Photo mode's camera turned to all of him, `turn` round from his front. */
async function lookAtHim(lab: Lab, turn: number): Promise<void> {
  const camera = photoCamera();
  const { pos, obj, model, facing } = G.player;
  camera.target.set(pos.x, obj.position.y + model.height * MIDDLE, pos.z);
  Object.assign(camera, LOOKED_AT, { yaw: facing + turn, roll: 0 });
  await lab.step(CAMERA_FRAMES);
}

/** `work` done with photo mode's camera moved as it likes, then put back where it stood. */
async function cameraKept<Result>(lab: Lab, work: () => Promise<Result>): Promise<Result> {
  const camera = photoCamera();
  const kept: PhotoCamera = { ...camera, target: camera.target.clone() };
  try {
    return await work();
  } finally {
    camera.target.copy(kept.target);
    Object.assign(camera, { ...kept, target: camera.target });
    await lab.step(CAMERA_FRAMES);
  }
}

/** The hero read as drawn now, in photo mode, from each way round him until every place of him has shown. */
export function heroDrawn(lab: Lab): Promise<HeroDrawn> {
  return cameraKept(lab, async () => {
    const places = placesOnHim();
    const unseen = new Map(places.map(({ name }) => [name, 'nothing']));
    let pixels = 0;
    for (const turn of LOOKED_FROM) {
      if (!unseen.size) break;
      await lookAtHim(lab, turn);
      const seen = await seenNow(lab);
      if (turn === LOOKED_FROM[0]) pixels = seen.shown(ofHim).pixels;
      for (const place of places.filter((one) => unseen.has(one.name))) {
        if (showsHim(seen, place)) unseen.delete(place.name);
        else unseen.set(place.name, saidOf(seen.at(place.at)));
      }
    }
    return { pixels, missing: [...unseen].map(([name, shows]) => `${name} (${shows} there)`) };
  });
}

/** What still shows of him, looked at whole from his front: nothing, with Hide hero ticked. */
export function heroLeft(lab: Lab): Promise<HeroLeft> {
  return cameraKept(lab, async () => {
    await lookAtHim(lab, LOOKED_FROM[0]);
    const seen = await seenNow(lab);
    const places = placesOnHim().filter((place) => showsHim(seen, place)).map(({ name }) => name);
    return { pixels: seen.shown(ofHim).pixels, places };
  });
}

/** This moment's hero pictured whole from his front, as photo mode shows him. */
export function heroPicture(lab: Lab, label: string, note: string): Promise<Pictured> {
  return cameraKept(lab, async () => {
    await lookAtHim(lab, LOOKED_FROM[0]);
    return lab.screen(label, [note]);
  });
}

/** A reading as a line and a problem: `when` it was read, and against how many pixels he had before (none: 0). */
export function heroSaid(where: string, when: string, read: HeroDrawn, before = 0): HeroFound {
  const problems: string[] = [];
  if (read.missing.length) problems.push(`${where}: ${when}, ${HERO_NOT_DRAWN}: ${read.missing.join(', ')}`);
  if (before && Math.abs(read.pixels - before) > before * PIXELS_SLACK) {
    problems.push(`${where}: ${when}, ${HERO_NOT_DRAWN} as before: ${read.pixels} pixels where he had ${before}`);
  }
  const drawn = read.missing.length ? `NOT drawn at ${read.missing.length} places` : 'drawn from head to feet';
  return { lines: [`${where}: ${when}, he is ${drawn}, ${read.pixels} pixels`], problems };
}

/**
 * The canary: his pieces left on the crowd's layer with no merged body in their place, as unticking Hide hero left
 * them. Returns what puts him back.
 */
export function leaveUndrawn(): () => void {
  const { heroAsOne, obj } = G.player;
  heroAsOne.pause();
  const lost: Mesh[] = [];
  obj.traverse((node) => {
    const mesh = node as Mesh;
    if (mesh.isMesh && !apartBecause(mesh)) lost.push(mesh);
  });
  for (const mesh of lost) mesh.layers.set(CROWD_LAYER);
  heroAsOne.resume();
  return () => {
    for (const mesh of lost) mesh.layers.set(WORLD_LAYER);
    heroAsOne.invalidate(false);
  };
}
