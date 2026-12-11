// `lab trials`' cavern (`src/world/trials/`): the island over its drop as the player sees it, and its edge held. He is
// walked at the rim from the island's middle the ways it drops away (W held, as a player walks), and must stop short of
// it: on the island, inside its guard. Pictured: through his eyes at the way in, over his shoulder at the rim looking
// out over the drop, and from the developer mode's free camera, across the drop at the island, down over its edge
// to the water, up from its floor at the roof, up across the cavern at it, and from the edge across and down; what
// the engine draws at the first two said (draws, triangles).
// Its canary lets the wall go (its keeping-in a no-op): walked so, he must be found past the rim.
import type { Lab, Pictured } from './lab';
import { Vec3 } from './sceneApi.ts';
import { stand, viewAs } from './houses';
import { G } from '../../../src/state';
import { faceCamera, settleCamera } from '../../../src/core/renderer';
import { freeCamOn, placeFreeCam, setFreeCam } from '../../../src/dev/freeCam';
import { insideOf } from '../../../src/data/houses';
import { STONE } from '../../../src/data/houses/trials';
import { DROP, frontOf, guardReach, islandReach, ROOF } from '../../../src/world/trials/shape';
import { countedFrame } from './villageHallCull';

/** the ways he's walked at the rim (rad about y: 0 the way up, which is the cavern's rock, not a drop) */
const EDGE_WAYS: readonly number[] = [-2.6, -1.9, -1.2, 1.3, 2.0, 2.7, Math.PI];
/** where he starts each walk: the middle of the way in, short of the stone */
const WALK_FROM: readonly [number, number] = [0, STONE.z + 4];
/** the frames W is held: long enough to cross the island at a walk and lean on its edge */
const WALK_FRAMES = 420;
/** how near the rim he may stand (m): any nearer and he's over the drop's lip */
const RIM_KEEP = 0.3;
/** where round the island he stands at its rim to look out across a crevice (rad about y) */
const RIM_STAND = -2.0;
/** the way round the free camera looks down over the drop from (rad about y) */
const DOWN_WAY = -2.2;
/** the way round the island the edge's view looks out across the drop from (rad about y) */
const EDGE_LOOK = 2.4;
/** the frames a stand or a view settles for */
const SETTLE = 20;
/** the frames between looks at whether he's still moving */
const STILL_CHECK = 10;

/** What the cavern's part found. */
export interface CavernFound { lines: string[]; problems: string[]; caught: boolean }

/** The camera turned and settled behind him as he faces `facing` (rad about y). */
function turnTo(facing: number): void {
  faceCamera(facing);
  settleCamera(G.player.pos);
}

/** He walked at the rim each way, W held; how near the rim each walk left him (m: past it, under 0). */
async function walksToRim(lab: Lab): Promise<{ way: number; short: number }[]> {
  const ends: { way: number; short: number }[] = [];
  for (const way of EDGE_WAYS) {
    // (the way to walk from his start to the rim the way `way` from the middle lies: aimed at the rim's point)
    const rim = islandReach(way), aimX = Math.sin(way) * rim, aimZ = Math.cos(way) * rim;
    const facing = Math.atan2(aimX - WALK_FROM[0], aimZ - WALK_FROM[1]);
    await stand(lab, WALK_FROM, facing);
    turnTo(facing);
    await walkTillStopped(lab);
    const { x, z } = G.player.pos, at = Math.atan2(x, z);
    ends.push({ way, short: islandReach(at) - Math.hypot(x, z) });
  }
  return ends;
}

/** W held till he stops (pressed against the guard) or `WALK_FRAMES` pass: held on against it, his legs were
 *  thrown. */
async function walkTillStopped(lab: Lab): Promise<void> {
  let last = G.player.pos.clone();
  for (let frame = 0; frame < WALK_FRAMES; frame += STILL_CHECK) {
    await lab.step(STILL_CHECK, () => ({ keys: ['w'] }));
    if (frame > STILL_CHECK && G.player.pos.distanceTo(last) < 0.05) break;
    last = G.player.pos.clone();
  }
  await lab.step(SETTLE);
}

/** The wall's keeping-in let go (the canary): undone by what it returns. */
function letWallGo(): () => void {
  const wall = G.arena.wall, keepIn = wall.keepIn, roomOut = wall.roomOut;
  wall.keepIn = () => undefined;
  wall.roomOut = () => Infinity;
  return () => {
    wall.keepIn = keepIn;
    wall.roomOut = roomOut;
  };
}

/** A picture from the free camera at `from`, looking at `to`. */
export async function fromFreeCamera(lab: Lab, label: string, from: Vec3, to: Vec3, note: string): Promise<Pictured> {
  setFreeCam(true);
  if (!freeCamOn()) throw new Error('lab: trials: the free camera never came on (a dev build has it)');
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  placeFreeCam(from, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
  await lab.step(4);
  const shot = await lab.screen(label, [note]);
  setFreeCam(false);
  await lab.step(2);
  return shot;
}

/** What the engine draws as he stands now, in a line led by `where`. */
export function costLine(lab: Lab, where: string): string {
  const frame = countedFrame(lab);
  return `cost ${where}: ${frame.draws} draws, ${Math.round(frame.triangles / 1000)}k triangles`;
}

/** The chamber as the player sees it: through his eyes at the way in, over his shoulder at the rim, and the free
 *  camera's three wide views; the cost at the first two said. */
async function cavernPictured(lab: Lab, moments: Pictured[]): Promise<string[]> {
  const costs: string[] = [];
  const enter = insideOf('trials');
  await stand(lab, [enter.x, enter.z], enter.facing);
  await viewAs(lab, 'first');
  turnTo(enter.facing);
  await lab.step(SETTLE);
  costs.push(costLine(lab, 'through his eyes at the way in'));
  moments.push(await lab.screen('trials-chamber-eyes', ['through his eyes at the way in, the stone ahead']));
  await viewAs(lab, 'third');
  // (beside the deepest crevice, looking out across it: its far side drops away to the water)
  const by = RIM_STAND, r = guardReach(by) - 0.4, facing = by - 0.55;
  await stand(lab, [Math.sin(by) * r, Math.cos(by) * r], facing);
  turnTo(facing);
  await lab.step(SETTLE);
  costs.push(costLine(lab, 'over his shoulder at the rim'));
  const rimNote = 'over his shoulder at the rim, looking out over the drop';
  moments.push(await lab.screen('trials-chamber-rim', [rimNote]));
  const across = new Vec3(-34, 6, -14);
  const island = new Vec3(0, -6, -1);
  const acrossNote = `across the drop at the island: the water ${DROP} m down, the roof ${ROOF} m up`;
  moments.push(await fromFreeCamera(lab, 'trials-wide-across', across, island, acrossNote));
  const over = islandReach(DOWN_WAY) + 4;
  const lip = new Vec3(Math.sin(DOWN_WAY) * over, 3, Math.cos(DOWN_WAY) * over);
  const down = new Vec3(Math.sin(DOWN_WAY) * (over - 7), -DROP * 0.6, Math.cos(DOWN_WAY) * (over - 7));
  const downNote = 'over the drop, down the cliffs to the water';
  moments.push(await fromFreeCamera(lab, 'trials-wide-down', lip, down, downNote));
  const floor = new Vec3(4, 1.7, 9);
  const up = new Vec3(STONE.x, ROOF * 0.7, STONE.z - 8);
  moments.push(await fromFreeCamera(lab, 'trials-wide-up', floor, up, 'up from the floor at the shaft and the roof'));
  // (from beyond the rim, low, looking up across the cavern: the far walls and the roof over them; nearer the
  // middle than the walls' slices are cut away from)
  const beyond = new Vec3(-18, -2, 11);
  const vault = new Vec3(14, ROOF * 0.62, -20);
  moments.push(await fromFreeCamera(lab, 'trials-wide-roof', beyond, vault, 'across the cavern, up at its roof'));
  // (from the island's edge, looking across the drop and down to the far walls' foot)
  // (a step out past the rim and a little up, so the rim's own stones don't fill the frame)
  const edgeAt = islandReach(EDGE_LOOK) + 1.2;
  const edge = new Vec3(Math.sin(EDGE_LOOK) * edgeAt, 3, Math.cos(EDGE_LOOK) * edgeAt);
  const farFoot = new Vec3(Math.sin(EDGE_LOOK) * 40, -DROP * 0.55, Math.cos(EDGE_LOOK) * 40);
  const edgeNote = 'from the edge, across and down the drop';
  moments.push(await fromFreeCamera(lab, 'trials-edge-across', edge, farFoot, edgeNote));
  return costs;
}

/** The cavern's part of `lab trials`: its pictures, and his walks at the rim (with the canary's wall let go after). */
export async function cavernChecked(lab: Lab, moments: Pictured[], canary: boolean): Promise<CavernFound> {
  const problems: string[] = [];
  const lines = await cavernPictured(lab, moments);
  const ends = await walksToRim(lab);
  const nearest = Math.min(...ends.map((e) => e.short));
  for (const end of ends) {
    if (frontOf(end.way) > 0.5) continue;
    if (end.short >= RIM_KEEP) continue;
    problems.push(`walked at the rim ${end.way.toFixed(1)} rad round, he stood ${end.short.toFixed(2)} m short of it`);
  }
  const stopped = `he stopped ${nearest.toFixed(2)} m short of it at the nearest`;
  lines.push(`the rim: walked at it ${ends.length} ways, ${stopped}`);
  if (!canary) return { lines, problems, caught: false };
  const undo = letWallGo();
  const loose = await walksToRim(lab).finally(undo);
  const past = loose.filter((e) => e.short < 0).length;
  lines.push(`canary: the wall let go, he went past the rim ${past} of ${loose.length} ways`);
  return { lines, problems, caught: past > 0 };
}
