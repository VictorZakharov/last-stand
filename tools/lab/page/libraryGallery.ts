// `lab librarygallery`: Hollis's library inside as a player meets it (src/world/libraryTower.ts; from Kenneth: "window
// shapes should match, and add the tower too, to match the outside, remake inside for Hollis"). Walked: from the door
// through the tower's arch, up its winding stair and round the gallery to both ends, back down, and to every thing in
// the room there is to use; walked at the gallery's rail and at the tower's closed walls (stopped short). Pictured: the
// room, the tower, the gallery, both floors from above. `--canary` lays the gallery flat on the room's floor.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { putAway } from '../../../src/perf/consent';
import { G } from '../../../src/state';
import { enterRoom } from '../../../src/game/rooms';
import { HOUSE_OBJECTS } from '../../../src/data/houses';
import { LIBRARY_GALLERY, LIBRARY_TOWER } from '../../../src/data/houses/library';
import { reliefNow, setAloft } from '../../../src/world/ground';
import { stand as stood, viewAs } from './houses';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { shot } from './decorShots';
import { toVillage } from './village';
import { builtRoom } from './roomFrame';
import { countedFrame } from './villageHallCull';
import { walkFloors, type FloorWalk } from './floorWalks';
import { floorsRead, floorsCanaries } from './libraryFloors';

const { top, back, side } = LIBRARY_GALLERY;
const TOWER = LIBRARY_TOWER;
/** the ends of the gallery: over the study corner, and by the tower; and the middle of its back */
const EAST_END: [number, number] = [4.4, 2.2];
const WEST_END: [number, number] = [-4.5, 0.6];
const BACK_MIDDLE: [number, number] = [0, -3.2];

/** The things of the library to use, each walked to from the door. */
function toUse(): FloorWalk[] {
  const things = HOUSE_OBJECTS.filter((object) => object.room === 'library' && object.stand);
  return things.map((object) => ({
    name: `from the door to ${object.id}`,
    from: [0, 2.6],
    to: [object.stand![0], object.stand![1]],
    floor: 0,
  }));
}

const WALKS: readonly FloorWalk[] = [
  { name: 'from the door up the tower to the gallery', from: [0, 2.6], to: WEST_END, floor: top },
  { name: 'round the gallery to its east end', from: WEST_END, up: true, to: EAST_END, floor: top },
  { name: 'back to the middle', from: EAST_END, up: true, to: BACK_MIDDLE, floor: top },
  { name: 'down from the gallery to the rug', from: WEST_END, up: true, to: [0.6, 1.0], floor: 0 },
  { name: 'under the gallery along the back', from: [-2.6, -2.2], to: [2.6, -2.2], floor: 0 },
  { name: "at the gallery's rail", from: [0, -3], up: true, to: [0, 0], floor: top, straight: (end) => end.z > back },
  { name: "at the gallery's side rail", from: [4.6, 1], up: true, to: [2, 1], floor: top,
    straight: (end) => end.x < side },
  {
    name: "at the tower's wall from inside", from: [-4, 3.9], to: [-1, 3.9], floor: -1,
    straight: (end) => end.x > TOWER.x + TOWER.out,
  },
];

/** The hero stood at `at`, the camera turned behind him to look his way. */
async function stand(lab: Lab, at: readonly [number, number], facing: number): Promise<void> {
  await stood(lab, at, facing);
  faceCamera(facing);
  settleCamera(G.player.pos);
  // (the slow-boot report's question, over the pictures: the lab's boot is always slow)
  putAway();
  await lab.step(20);
}

/** Pictures of the room from below: the door, each wall with its windows, the tower's arch and stair. */
async function belowShots(lab: Lab, lines: string[]): Promise<Pictured[]> {
  setAloft(false);
  await stand(lab, [0.2, 2.9], Math.PI);
  const moments = [await lab.screen('library from the door')];
  await stand(lab, [0, -0.6], 0);
  moments.push(await lab.screen('library toward the door'));
  await stand(lab, [-1.4, 1.2], -Math.PI / 2 + 0.5);
  moments.push(await lab.screen('library toward the tower'));
  await stand(lab, [0.2, 2.9], Math.PI);
  const seen = countedFrame(lab);
  lines.push(`the room from the door: ${seen.draws} draws, ${seen.triangles} triangles`);
  moments.push(shot(lab, 'library walls', [], {
    back: { at: new Vec3(0, 2.4, -2), from: new Vec3(0, 0.05, 1), distance: 5.6, fov: 80 },
    west: { at: new Vec3(-3, 2.2, -0.5), from: new Vec3(1, 0.05, -0.1), distance: 6.2, fov: 80 },
    east: { at: new Vec3(3, 2.2, 0), from: new Vec3(-1, 0.05, 0.1), distance: 6, fov: 80 },
    front: { at: new Vec3(0, 2, 2.4), from: new Vec3(0.1, 0.05, -1), distance: 4.2, fov: 80 },
  }));
  moments.push(shot(lab, 'library tower', [], {
    arch: { at: new Vec3(-3.9, 1.5, 2.5), from: new Vec3(0.9, 0.05, -0.5), distance: 3.2, fov: 70 },
    stair: { at: new Vec3(TOWER.x + 1.3, 2.4, TOWER.z - 1.3), from: new Vec3(0.6, -0.1, -0.8), distance: 0.5, fov: 95 },
    'windows and roof': { at: new Vec3(TOWER.x, 5, TOWER.z), from: new Vec3(0.55, -0.35, -0.75), distance: 1.9,
      fov: 95 },
  }));
  return moments;
}

/** Pictures from the gallery, on the shoulder and in the hero's own eyes. */
async function aloftShots(lab: Lab, lines: string[]): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  setAloft(true);
  await stand(lab, WEST_END, Math.PI);
  await lab.step(40);
  moments.push(await lab.screen('library gallery by the tower'));
  await stand(lab, BACK_MIDDLE, 0);
  moments.push(await lab.screen('library gallery over the room'));
  const seen = countedFrame(lab);
  lines.push(`the gallery: ${seen.draws} draws, ${seen.triangles} triangles`);
  await stand(lab, [4.6, 1], 0);
  moments.push(await lab.screen('library gallery east side'));
  return moments;
}

/** Pictures from above of both floors. */
async function topShots(lab: Lab): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  await viewAs(lab, 'top');
  setAloft(true);
  await stand(lab, BACK_MIDDLE, 0);
  await lab.step(60);
  moments.push(await lab.screen('library from above, the gallery'));
  setAloft(false);
  for (const [name, at] of [['the room', [0, 1.6]], ['by the hearth', [3.6, -0.9]], ['by the tower', [-2.4,
    1.6]]] as const) {
    await stand(lab, [...at], Math.PI);
    await lab.step(60);
    moments.push(await lab.screen(`library from above, ${name}`));
  }
  return moments;
}

/** What `lab librarygallery` is asked for. */
export interface GalleryOptions {
  canary: boolean;
  pictures: boolean;
  /** the floors read alone, nobody walked */
  floors: boolean;
  /** each floor printed as text, where he walks and where he's held off */
  map: boolean;
}

/** The library walked and pictured. */
export async function libraryGallery(lab: Lab, options: GalleryOptions): Promise<Report> {
  await toVillage(lab);
  lab.drawing = true;
  enterRoom('library');
  await lab.until(() => G.arena.room === 'library', 600, 'librarygallery: the library never opened');
  await viewAs(lab, 'third');
  builtRoom('library').group.updateMatrixWorld(true);
  const upper = reliefNow()?.upper;
  if (!upper) return { text: '', problems: ['librarygallery: the library has one floor'] };
  const floors = options.canary ? floorsCanaries() : floorsRead(options.map);
  if (options.floors) return { text: floors.lines.join('\n'), problems: floors.problems };
  // (the walks' own fault, planted once the floors' are read)
  if (options.canary) upper.heights.fill(0);
  const { lines, problems } = await walkFloors(lab, 'librarygallery', options.canary ? WALKS : [...WALKS, ...toUse()]);
  if (options.canary) {
    const caught = problems.length > 0;
    const text = [...floors.lines, ...lines, `canary: ${caught ? 'caught' : 'missed'}`].join('\n');
    return { text, problems: [...floors.problems, ...(caught ? [] : ['librarygallery: the canary was missed'])] };
  }
  lines.unshift(...floors.lines);
  problems.unshift(...floors.problems);
  if (!options.pictures) return { text: lines.join('\n'), problems };
  const moments = [...await belowShots(lab, lines), ...await aloftShots(lab, lines), ...await topShots(lab)];
  return { text: lines.join('\n'), problems, moments };
}
