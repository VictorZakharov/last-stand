// `lab insights --gap`: the way between Brother Hollis's table and the library's ladder walked as Kenneth walked it
// (#964's round after the bar; from play: "The hero can't walk between Hollis's table and the ladder... Check
// click-to-walk as well as the move keys"). From one side of the gap to the other, by a click (the game's own walk,
// `goTo`) and by a move key held from above: each must come through it, crossing the ladder's line between its foot
// and the chair, and reach the far side; each pictured as he's in the gap. `--canary` puts back a footprint reaching
// as far past the ladder's foot as it did, which must close it.
import type { Lab, Pictured } from './lab';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import { groundHeight } from '../../../src/world/ground';
import { cameraYaw } from '../../../src/core/renderer';
import { goTo } from '../../../src/game/village';
import { SCHOLAR_DESK } from '../../../src/data/houses/library';
import type { Obstacle } from '../../../src/types';
import { stands } from '../../../src/world/walkPath';
import { HERO_RADIUS } from '../../../src/data/balance';

/** the gap's two sides (the room's frame, m): north and south of the line from the ladder's foot to Hollis's chair,
 *  on the way between them */
const NORTH = { x: -3.85, z: -0.5 };
const SOUTH = { x: -3.75, z: 1.3 };
/** the ladder's foot (the room's frame: the west wall's case, 1 m out, `LADDER_OUT` in world/houses/library.ts) */
const LADDER_FOOT = { x: -4.6, z: 0.75 };
/** how far from Hollis's desk's middle toward the ladder his chair's circle reaches (m: its 0.5 and its offset) */
const CHAIR_REACH = 0.55;
/** the most frames a walk through is given, and how near the far side counts as there (m) */
const WALK_MOST = 600;
const THERE = 0.35;
/** the canary's footprint: a circle round the old foot, 1.15 m out, as wide as the old ones */
const OLD_FOOT: Obstacle = { x: -5.6 + 1.15, z: 0.75, r: 0.3, h: 2 };
/** the move keys and the way each walks him on the screen (a turn from the camera's look, rad) */
const KEYS: Array<{ key: string; turn: number }> = [
  { key: 'w', turn: 0 }, { key: 'd', turn: -Math.PI / 2 }, { key: 's', turn: Math.PI }, { key: 'a', turn: Math.PI / 2 },
];

/** What a walk through the gap did: where it crossed the ladder's line, whether it got there, its picture in
 *  the gap. */
interface Walked { crossedAt: number | null; there: boolean; frames: number; picture: Pictured | null }

/** The hero put at `at`, facing `facing`, still. */
async function standAt(lab: Lab, at: { x: number; z: number }, facing: number): Promise<void> {
  G.player.walkTo = null;
  G.player.place(new Vec3(at.x, groundHeight(at.x, at.z), at.z), facing);
  await lab.step(10);
}

/** Whether `x`, where he crosses the ladder's line, lies between the ladder's foot and Hollis's chair. */
function inTheGap(x: number): boolean {
  return x > LADDER_FOOT.x && x < SCHOLAR_DESK.x - CHAIR_REACH;
}

/** A walk from `from` to `to`, each frame's input `input`, watched for its crossing of the ladder's line. */
async function walkThrough(lab: Lab, name: string, from: { x: number; z: number }, to: { x: number; z: number },
  begin: () => void, keys: string[]): Promise<Walked> {
  await standAt(lab, from, Math.atan2(to.x - from.x, to.z - from.z));
  begin();
  const walked: Walked = { crossedAt: null, there: false, frames: 0, picture: null };
  let lastZ = G.player.pos.z;
  for (; walked.frames < WALK_MOST && !walked.there; walked.frames++) {
    await lab.step(1, () => ({ keys }));
    const { x, z } = G.player.pos;
    if ((lastZ - LADDER_FOOT.z) * (z - LADDER_FOOT.z) <= 0 && walked.crossedAt === null) {
      walked.crossedAt = x;
      walked.picture = await lab.screen(`gap-${name}`, [`through the gap by ${name}: at x ${x.toFixed(2)} m`]);
    }
    lastZ = z;
    walked.there = Math.hypot(x - to.x, z - to.z) < THERE;
  }
  G.player.walkTo = null;
  return walked;
}

/** The move key that walks him nearest the way from `from` to `to`, the camera as it stands. */
function keyToward(from: { x: number; z: number }, to: { x: number; z: number }): string {
  const want = Math.atan2(to.x - from.x, to.z - from.z);
  // (the camera's yaw is the way it looks round from +z, as the hero's facing is)
  const looks = cameraYaw() + Math.PI;
  const off = (turn: number) => Math.abs(Math.atan2(Math.sin(looks + turn - want), Math.cos(looks + turn - want)));
  return KEYS.reduce((best, k) => (off(k.turn) < off(best.turn) ? k : best)).key;
}

/** the step the gap's floor is mapped at (m), and the box it's mapped over (the room's frame) */
const MAP_STEP = 0.125;
const MAP = { x0: -5.25, x1: -2.5, z0: -0.25, z1: 2.0 };

/** Where a hero's body stands round the gap as the walk's grid asks (`stands`: its radius and the grid's margin), a
 *  row a step of z from the north, `.` standing and `#` not, the ladder's line's row marked by `=` at its start. */
function gapMap(): string {
  const rows: string[] = [];
  for (let z = MAP.z0; z <= MAP.z1 + 1e-6; z += MAP_STEP) {
    let row = Math.abs(z - LADDER_FOOT.z) < MAP_STEP / 2 ? '=' : ' ';
    for (let x = MAP.x0; x <= MAP.x1 + 1e-6; x += MAP_STEP) row += stands(x, z, HERO_RADIUS) ? '.' : '#';
    rows.push(row);
  }
  return rows.join('|');
}

/** The room's circles that reach into the mapped box, each its middle and radius (m), and whether it walks. */
function circlesRound(): string {
  const reach = HERO_RADIUS + 0.1;
  const inBox = (o: Obstacle) => o.x + o.r + reach > MAP.x0 && o.x - o.r - reach < MAP.x1
    && o.z + o.r + reach > MAP.z0 && o.z - o.r - reach < MAP.z1;
  const said = (o: Obstacle) => `(${o.x.toFixed(2)}, ${o.z.toFixed(2)}) r ${o.r.toFixed(2)}${o.moves ? ' walks' : ''}`;
  return G.arena.obstacles.filter(inBox).map(said).join(', ');
}

/** The line a walk says, and its problems. */
function judged(name: string, walked: Walked, lines: string[], problems: string[]): void {
  const at = walked.crossedAt;
  const crossed = at === null ? 'never' : `at x ${at.toFixed(2)} m`;
  lines.push(`through the gap by ${name}: crossed the ladder's line ${crossed}, `
    + `${walked.there ? 'there' : 'not there'} in ${walked.frames} frames`);
  if (at === null || !inTheGap(at)) problems.push(`by ${name}, he never came through the gap by the ladder`);
  if (!walked.there) problems.push(`by ${name}, he never reached the gap's far side`);
}

/** The gap walked by a click and by a key, from above, both ways; `canary` closes it as the old footprint did. */
export async function throughTheGap(lab: Lab, lines: string[], problems: string[],
  canary: boolean): Promise<Pictured[]> {
  const obstacles = G.arena.obstacles;
  if (canary) obstacles.push(OLD_FOOT);
  const pictures: Pictured[] = [];
  lines.push(`the gap's floor from x ${MAP.x0} m, z ${MAP.z0} m: ${gapMap()}`);
  lines.push(`what stands round it: ${circlesRound()}`);
  try {
    const clicked = await walkThrough(lab, 'click', NORTH, SOUTH, () => goTo(SOUTH.x, SOUTH.z), []);
    judged('a click', clicked, lines, problems);
    const key = keyToward(SOUTH, NORTH);
    const keyed = await walkThrough(lab, `key-${key}`, SOUTH, NORTH, () => undefined, [key]);
    judged(`the ${key.toUpperCase()} key held`, keyed, lines, problems);
    for (const w of [clicked, keyed]) if (w.picture) pictures.push(w.picture);
  } finally {
    if (canary) obstacles.splice(obstacles.indexOf(OLD_FOOT), 1);
  }
  return pictures;
}
