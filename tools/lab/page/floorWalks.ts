// Walks over a room's two floors, as `lab tavernloft` and `lab librarygallery` take them: the hero is stood on one floor
// and sent to a point, by the game's own walk planner or straight at an edge, and where he ends, on which floor and how
// far his feet strayed from it are read.
import { Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { onStorey, setAloft, standsAloft } from '../../../src/world/ground';
import { stand } from './houses';

/** how near a walk must end to where it's sent, and to its floor (m); the frames it's given, and one straight at an
 *  edge, and how far such a one goes each frame (m) */
const NEAR = 0.5, ON_FLOOR = 0.12, FRAMES = 900, STRAIGHT_FRAMES = 150, STRAIGHT_STEP = 0.03;

/** A walk: from where (`up`, on the upper floor) to where, the height it ends at, and, for one straight at an edge
 *  (`straight`), whether where he ended is past it. */
export interface FloorWalk {
  name: string;
  from: readonly [number, number];
  up?: boolean;
  to: readonly [number, number];
  floor: number;
  straight?: (end: Vec3) => boolean;
}

/** Where the hero stands (the room's frame). */
function heroAt(): Vec3 {
  return new Vec3(G.player.pos.x, G.player.obj.position.y, G.player.pos.z);
}

/** How far (x, z) of `end` is from where `walk` goes. */
function farFrom(walk: FloorWalk, end: { x: number; z: number }): number {
  return Math.hypot(end.x - walk.to[0], end.z - walk.to[1]);
}

/** One frame of a walk straight at an edge, by hand, as no planner would send him there. */
function stepStraight(walk: FloorWalk): void {
  const turn = Math.atan2(walk.to[0] - walk.from[0], walk.to[1] - walk.from[1]);
  G.player.pos.x += Math.sin(turn) * STRAIGHT_STEP;
  G.player.pos.z += Math.cos(turn) * STRAIGHT_STEP;
}

/** Each of `walks` taken; a line for each, and what went wrong said of `command`. */
export async function walkFloors(
  lab: Lab, command: string, walks: readonly FloorWalk[],
): Promise<{ lines: string[]; problems: string[] }> {
  const lines: string[] = [];
  const problems: string[] = [];
  for (const walk of walks) {
    setAloft(!!walk.up);
    await stand(lab, [...walk.from], Math.atan2(walk.to[0] - walk.from[0], walk.to[1] - walk.from[1]));
    lab.drawing = false;
    const frames = walk.straight ? STRAIGHT_FRAMES : FRAMES;
    if (!walk.straight) G.player.walkTo = new Vec3(walk.to[0], walk.floor, walk.to[1]);
    let strayed = 0;
    let taken = 0;
    for (; taken < frames; taken++) {
      if (walk.straight) stepStraight(walk);
      else if (!G.player.walkTo || farFrom(walk, G.player.pos) < NEAR / 2) break;
      await lab.step(1);
      const now = heroAt();
      const floor = onStorey(standsAloft(), () => G.arena.groundHeight(now.x, now.z));
      strayed = Math.max(strayed, Math.abs(now.y - floor));
    }
    G.player.walkTo = null;
    lab.drawing = true;
    await lab.step(10);
    const end = heroAt();
    const place = `${end.x.toFixed(2)}, ${end.z.toFixed(2)}, ${end.y.toFixed(2)} m up`;
    lines.push(`${walk.name}: ended ${place} after ${taken} frames, ${strayed.toFixed(2)} m off his floor at most`);
    if (walk.straight) {
      if (walk.straight(end)) problems.push(`${command}: ${walk.name}: he went through, to ${place}`);
      continue;
    }
    const far = farFrom(walk, end);
    if (Math.abs(end.y - walk.floor) > ON_FLOOR) problems.push(`${command}: ${walk.name}: he ends ${end.y.toFixed(2)} m up`);
    if (far > NEAR) problems.push(`${command}: ${walk.name}: he ends ${far.toFixed(2)} m from where he's sent`);
  }
  return { lines, problems };
}
