// Look both ways across the Homestead's open span. The two shell faces above it used to fade together when the
// camera crossed the old partition. The Hall's lower ceiling still needs to cut away when the camera rises past it.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { HOUSES, roomAt } from '../../../src/data/houses';
import { faceCamera, lookBy, settleCamera } from '../../../src/core/renderer';
import { CAMERA } from '../../../src/data/balance';
import { groundHeight } from '../../../src/world/ground';
import { PIPELINES_ASKED } from '../../../src/engine/pipelinesAside';
import { builtRoom } from './roomFrame';

/** how far in from the wall between the rooms he stands (m), and the frames the view settles for */
const IN_FROM_WALL = 0.7;
/** Stand beside the war table, which straddles the middle of the opening. */
const BESIDE_TABLE = 2;
const SETTLE = 30;
/** the wheel's notches out to raise the camera over the Hall's ceiling, a notch's turn, and the frames each takes */
const NOTCHES = 12;
const NOTCH = 120;
const NOTCH_FRAMES = 4;

/** What the look through the wall found. */
export interface Through { lines: string[]; problems: string[] }

/** The wheel turned `notches` out (or in, negative) at the window's middle, then let settle. */
async function wheel(lab: Lab, notches: number): Promise<void> {
  const middle = { x: innerWidth / 2, y: innerHeight / 2 };
  for (let notch = 0; notch < Math.abs(notches); notch++) {
    await lab.wheel(middle, Math.sign(notches) * NOTCH);
    await lab.step(NOTCH_FRAMES);
  }
  await lab.step(SETTLE);
}

/** Check the camera actually crossed the opening and neither half started a wall fade. */
function read(view: string, name: string): Through {
  const eye = G.camera.getWorldPosition(new Vec3());
  const ghosts = builtRoom('home').ghostNow();
  const line =
    `home across the opening in ${view}, ${name}: eye at z ${eye.z.toFixed(2)}, hero at z ` +
    `${G.player.pos.z.toFixed(2)}; ` +
    `ghosts ${ghosts.join(', ') || 'none'}`;
  const ceilings = ghosts.filter(side => side.endsWith('ceiling'));
  const problems = ceilings.map(side => `${line}: the ${side} the camera stands over is a ghost, not cut away`);
  const home = roomAt('home') + HOUSES.home.half[1],
    hall = roomAt('records') - HOUSES.records.half[1];
  const z = G.player.pos.z;
  if (!((z < home && eye.z > hall) || (z > hall && eye.z < home)))
    problems.push(`${line}: camera never crossed the opening`);
  if (ghosts.includes('front') || ghosts.includes('records back')) problems.push(`${line}: open span faded`);
  return { lines: [line], problems };
}

/** The living room seen from the Hall of Records, pictured close and drawn out, then the reverse view. */
export async function throughTheWall(lab: Lab, moments: Pictured[], view: string): Promise<Through> {
  const askedBefore = PIPELINES_ASKED.length;
  const z = roomAt('home') + HOUSES.home.half[1] - IN_FROM_WALL;
  G.player.walkTo = null;
  G.player.place(new Vec3(BESIDE_TABLE, groundHeight(BESIDE_TABLE, z), z), Math.PI);
  faceCamera(Math.PI);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
  const close = read(view, 'close');
  moments.push(await lab.screen(`houses-home-through-wall-${view}`));
  await wheel(lab, NOTCHES);
  const out = read(view, 'drawn out');
  moments.push(await lab.screen(`houses-home-through-wall-out-${view}`));
  await wheel(lab, -NOTCHES);
  // (the other way: in the Hall by the same wall, the camera behind him in the living room)
  const hall = roomAt('records') - HOUSES.records.half[1] + IN_FROM_WALL;
  G.player.place(new Vec3(BESIDE_TABLE, groundHeight(BESIDE_TABLE, hall), hall), 0);
  faceCamera(0);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
  const back = read(view, 'from the living room');
  moments.push(await lab.screen(`houses-records-through-wall-${view}`));
  // Look up toward the banners on the living-room side of the beam.
  const tilt = (CAMERA.third.pitch + 0.18) / CAMERA.lookSpeed;
  lookBy(0, -tilt);
  await wheel(lab, 14);
  const banners = read(view, 'looking up at the banners');
  moments.push(await lab.screen('houses-open-span-banners'));
  lookBy(0, tilt);
  await wheel(lab, -14);
  // (back in the living room where he stood, for what the visit does next there)
  G.player.place(new Vec3(BESIDE_TABLE, groundHeight(BESIDE_TABLE, z), z), Math.PI);
  faceCamera(Math.PI);
  settleCamera(G.player.pos);
  await lab.step(SETTLE);
  const asked = PIPELINES_ASKED.slice(askedBefore).map((pipeline) => pipeline.what);
  const made = `home across the opening in ${view}: pipelines asked ${asked.length}`;
  const lines = [...close.lines, ...out.lines, ...back.lines, ...banners.lines, made];
  const problems = [...close.problems, ...out.problems, ...back.problems, ...banners.problems];
  if (asked.length) problems.push(`${made} (${asked.join('; ')})`);
  return { lines, problems };
}
