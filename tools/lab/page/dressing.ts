// `lab dressing`: what dresses the tavern's walls and beams, the hero put straight into the room (no door, no
// village): its mantel's cups, the herbs hung over the bar, the bar's bottles, its counter, its barrels, its stools,
// its lanterns, and its shelves against the wall's posts, pictured close up and as the player stands in the room.
// Read: each shelf's board clear of the wall's posts, what stands on the mantel standing on its top, the candles'
// flames moving, and each table candle in its chamberstick (`candleHolders.ts`). `--canary` slides a board onto
// a post, lifts a thing off the mantel and reads the flames from one
// frame twice, each of which must be found.
import { type InstancedMesh, type Node, Vec3, Vec3Tuple } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { enterRoom } from '../../../src/game/rooms';
import { stand, viewAs } from './houses';
import { shot } from './decorShots';
import { toVillage } from './village';
import { heldCandles, pictureHeld, plantHeld, readHeld } from './candleHolders';
import { boardsIn, flamesNow, mantelIn, onMantel, postsIn, readFlames, readMantel, readPosts } from './dressingReads';
import { builtRoom } from './roomFrame';

/** View settings for inspecting the tavern’s walls and beams. */
export interface DressingOptions {
  candles?: boolean;
  canary: boolean;
  film: boolean;
}

/** A close-up: its label, where it's framed and from how far, the hero's view it's taken in. */
interface CloseUp {
  label: string;
  view: 'back' | 'left' | 'right' | 'above' | 'rightHigh';
  at: Vec3Tuple;
  distance: number;
}

/** the close-ups, taken with the hero facing the back wall square on (they turn with his facing) */
const CLOSE_UPS: readonly CloseUp[] = [
  { label: 'dressing-chess', view: 'rightHigh', at: [0.3, 0.79, -0.2], distance: 1.05 },
  { label: 'dressing-chess-above', view: 'above', at: [0.3, 0.79, -0.2], distance: 1.05 },
  { label: 'dressing-mantel', view: 'back', at: [0.6, 1.6, -3.2], distance: 4.2 },
  { label: 'dressing-mantel-candle', view: 'back', at: [1.22, 1.62, -3.2], distance: 1.0 },
  { label: 'dressing-shelf-by-the-post', view: 'back', at: [3.6, 2.1, -3.85], distance: 5.5 },
  { label: 'dressing-herbs', view: 'back', at: [4.4, 2.5, -2.2], distance: 3.2 },
  { label: 'dressing-bottles', view: 'left', at: [5.2, 1.7, -1.0], distance: 2.8 },
  { label: 'dressing-bottles-close', view: 'left', at: [5.2, 1.95, -1.3], distance: 1.1 },
  { label: 'dressing-bottles-low', view: 'left', at: [5.2, 1.45, -0.9], distance: 1.4 },
  { label: 'dressing-lantern', view: 'left', at: [5.1, 2.45, -2.6], distance: 1.2 },
  { label: 'dressing-bar', view: 'left', at: [3.7, 0.7, -0.9], distance: 3.4 },
  { label: 'dressing-bar-end', view: 'back', at: [4.1, 0.7, 1.0], distance: 4.5 },
  { label: 'dressing-bar-stools', view: 'left', at: [2.95, 0.45, -1.2], distance: 2.6 },
  { label: 'dressing-table-stools', view: 'left', at: [0.92, 0.35, 0.22], distance: 1.8 },
  { label: 'dressing-bar-front', view: 'left', at: [5.0, 0.7, -2.6], distance: 4.5 },
];

/** the frames between the lantern's two pictures */
const LANTERN_LATER = 9;
/** the frames between the flames' two readings */
const FLAME_FRAMES = 6;
/** the canary's plants (m): a thing lifted off the mantel */
const LIFT = 0.01;

/** where the hero stands to see the bar's corner over the shoulder, and the way he faces (0 is +z) */
const IN_THE_ROOM = { label: 'dressing-in-the-room', at: [1.0, -0.4] as const, facing: 2.5 };

/** The dressing pictured: each close-up, and the bar's corner as the player sees it. */
async function pictured(lab: Lab): Promise<Pictured[]> {
  await stand(lab, [1, 1.65], Math.PI); // Outside the chess prompt for the furnishing views.
  // Square frames keep both ends of each table and the full hearth in view.
  const moments = [
    shot(lab, 'dressing-round-table', [], {
      seated: { at: new Vec3(-3.2, 0.67, -1.6), from: new Vec3(1, 0.62, 0.58), distance: 1.94, fov: 48 },
      rim: { at: new Vec3(-3.2, 0.76, -1.6), from: new Vec3(0, 1, 0.01), distance: 2, fov: 46 },
    }),
    shot(lab, 'dressing-supper', [], {
      benches: { at: new Vec3(-2.3, 0.56, 1.15), from: new Vec3(1, 1.1, 0.6), distance: 3, fov: 51 },
      platter: { at: new Vec3(-2.3, 0.8, 1.59), from: new Vec3(0.5, 1.1, 1), distance: 0.85, fov: 44 },
      barrels: { at: new Vec3(1.8, 0.6, 3.4), from: new Vec3(-0.2, 0.3, -1), distance: 3, fov: 51 },
    }),
    shot(lab, 'dressing-hearth', [], {
      fire: { at: new Vec3(0.6, 1.1, -3.3), from: new Vec3(0, 0.12, 1), distance: 2.7, fov: 54 },
      shelves: { at: new Vec3(5.2, 1.65, -1), from: new Vec3(-1, 0.16, 0.1), distance: 2.54, fov: 64 },
    }),
    shot(lab, 'dressing-hearthfinch', [], {
      corner: { at: new Vec3(4.91, 1.4, 3.5), from: new Vec3(-0.87, 0.12, -0.66), distance: 2.42, fov: 55 },
      perch: { at: new Vec3(4.95, 1.67, 3.5), from: new Vec3(-0.745, 0.03, -0.667), distance: 1.05, fov: 40 },
    }),
    shot(lab, 'dressing-bread', [], {
      crust: { at: new Vec3(-3.85, 0.81, 1.82), from: new Vec3(1, 1.36, -0.2), distance: 0.47, fov: 38 },
    }),
  ];
  await stand(lab, [0, -1], Math.PI);
  moments.push(...CLOSE_UPS.map(({ label, view, at, distance }) => lab.picture(label, [view], [], {
    at: new Vec3(...at), distance,
  })));
  // (the lantern again a few frames on: its flame moved, as the reading of the flames says)
  const lantern = CLOSE_UPS.find((closeUp) => closeUp.label === 'dressing-lantern')!;
  await lab.step(LANTERN_LATER);
  moments.push(lab.picture('dressing-lantern-later', [lantern.view], [], {
    at: new Vec3(...lantern.at), distance: lantern.distance,
  }));
  await stand(lab, IN_THE_ROOM.at, IN_THE_ROOM.facing);
  moments.push(await lab.screen(IN_THE_ROOM.label));
  return moments;
}

/** Follow the actual joints after the room's static merge. Keep earlier A/B builds
 * without the cage usable. The first phrase and hop happen within five seconds. */
async function pictureFinch(lab: Lab, room: Node, moments: Pictured[]): Promise<void> {
  const pip = room.getObjectByName('Pip');
  if (!pip) return;
  const bill = pip.getObjectByName('finch bill')!, wing = pip.getObjectByName('finch wing')!;
  const rest = pip.position.clone();
  const close = (action: string) => shot(lab, 'dressing-finch-' + action, [], {
    front: { at: new Vec3(4.95, 1.67, 3.5), from: new Vec3(-0.745, 0.026, -0.667), distance: 0.86, fov: 42 },
    side: { at: new Vec3(4.95, 1.67, 3.5), from: new Vec3(-1, 0.3, 0.12), distance: 0.89, fov: 42 },
  });
  const drawing = lab.drawing;
  lab.drawing = false;
  try {
    await lab.until(() => bill.rotation.x > 0.32, 250, 'finch never opened its bill');
    moments.push(close('sing'));
    await lab.until(
      () => pip.position.y > rest.y + 0.04 && Math.abs(wing.rotation.z) > 0.9,
      120,
      'finch never spread its wings'
    );
    moments.push(close('hop'));
    await lab.until(() => Math.abs(pip.position.x - rest.x) > 0.2 && Math.abs(pip.position.y - rest.y) < 0.001
      && Math.abs(wing.rotation.z) < 0.01, 40, 'finch never settled on the other side of the perch');
    moments.push(close('land'));
  } finally {
    lab.drawing = drawing;
  }
}

/** Room geometry before camera culling. Count repeated geometry at each placement, skipping hidden pools. */
function geometryOf(root: Node): string {
  let meshes = 0, triangles = 0;
  root.traverseVisible(node => {
    const mesh = node as InstancedMesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry;
    triangles += (g.index?.count ?? g.attributes.position.count) / 3 * (mesh.isInstancedMesh ? mesh.count : 1);
    meshes++;
  });
  return `${meshes} visible meshes, ${Math.round(triangles)} triangles before culling`;
}

/** Inspect the tavern decorations from the hero’s position. */
export async function dressing(lab: Lab, options: DressingOptions): Promise<Report> {
  await toVillage(lab);
  lab.drawing = true;
  // Settle the view outside for the film, so we capture Pip's first call and hop.
  if (options.film) await viewAs(lab, 'third');
  enterRoom('tavern');
  await lab.until(() => G.arena.room === 'tavern', 600, 'dressing: the tavern never opened');
  if (!options.film) await viewAs(lab, 'third');
  builtRoom('tavern').group.updateMatrixWorld(true);
  const room = builtRoom('tavern').group;
  if (options.candles) {
    const { candleFilm } = await import('./candleFilm');
    return candleFilm(lab, room, options.canary);
  }
  if (options.film) {
    const { finchFilm } = await import('./finchFilm');
    return finchFilm(lab, room);
  }
  const moments = await pictured(lab);
  moments.push(...await pictureHeld(lab));
  const held = heldCandles(room);
  const lines = [`tavern: ${geometryOf(room)}`];
  const chess = room.getObjectByName('chess board');
  if (chess) lines.push(`chess board and pieces: ${geometryOf(chess)}`);
  const problems: string[] = [];
  const posts = postsIn(room);
  const boards = boardsIn(room);
  const mantel = mantelIn(room);
  const things = onMantel(room, mantel);
  const before = flamesNow(room);
  await lab.step(FLAME_FRAMES);
  const after = flamesNow(room);
  if (!options.canary) {
    readPosts(posts, boards, lines, problems);
    readMantel(mantel, things, lines, problems);
    readFlames(before, after, lines, problems);
    readHeld(held, lines, problems);
    await pictureFinch(lab, room, moments);
    return { text: lines.join('\n'), problems, moments };
  }
  // (a board moved onto the first post, the first thing lifted, the flames read from one frame twice)
  const post = posts[0].getCenter(new Vec3());
  const board = boards[0].getCenter(new Vec3());
  boards[0].translate(new Vec3(post.x - board.x, 0, post.z - board.z));
  things[0].translate(new Vec3(0, LIFT, 0));
  const planted: string[] = [];
  readPosts(posts, boards, lines, planted);
  readMantel(mantel, things, lines, planted);
  readFlames(before, before, lines, planted);
  const found = (word: string): boolean => planted.some((problem) => problem.includes(word));
  const caught = { post: found('through a post'), mantel: found('over its top'), flames: found('stood still') };
  lines.push(`canary: a board on a post ${caught.post ? 'found' : 'unseen'}; a thing lifted ${LIFT * 100} cm off `
    + `the mantel ${caught.mantel ? 'found' : 'unseen'}; the flames read still ${caught.flames ? 'found' : 'unseen'}`);
  if (!caught.post || !caught.mantel || !caught.flames) problems.push('canary: a planted fault went unseen');
  plantHeld(held, lines, problems);
  return { text: lines.join('\n'), problems, moments };
}
