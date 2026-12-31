// `lab scholarday --rounds spots`: Brother Hollis's hands and the book he reads, stood at every spot of his cases in
// turn, against what else stands in his library (its chairs, its tables, its hearth, its ladder). Which book a day has
// him take follows from the page's random numbers, so a round passed on one day failed on another.
import { Box3, Mesh, Vec3 } from './sceneApi.ts';
import type { Node } from './sceneApi.ts';
import type { Scholar } from '../../../src/entities/models/scholar';
import type { Obstacle } from '../../../src/types';
import { roundsPlant, type Rounds } from '../../../src/world/scholarRounds';
import { G } from '../../../src/state';
import { FURNITURE_INTO_MOST, LADDER_INTO_MOST, intoFurniture, intoLadder } from './scholarRounds';

/** the longest he may take over a browse (frames) */
const BROWSE_FRAMES = 60 * 90;
/** the canary's stand, where the first spot's book is read: its half width and its height (m) */
const STAND = { r: 0.15, h: 1.6 };

/** The corners of what `node` draws, each of its meshes' own box in the world: a box laid along the room's walls round
 *  a book held askew stands out past it. */
export function cornersOf(node: Node): Vec3[] {
  node.updateWorldMatrix(true, true);
  const corners: Vec3[] = [];
  const box = new Box3();
  node.traverse((part) => {
    const mesh = part as Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    box.copy(mesh.geometry.boundingBox!);
    for (let corner = 0; corner < 8; corner++) {
      const x = corner & 1 ? box.max.x : box.min.x;
      const y = corner & 2 ? box.max.y : box.min.y;
      const z = corner & 4 ? box.max.z : box.min.z;
      corners.push(new Vec3(x, y, z).applyMatrix4(mesh.matrixWorld));
    }
  });
  return corners;
}

/** A browse from every spot he can walk to, his hands and his book read every other frame he's up. With `canary`, a
 *  stand where he reads at the first of them, which must be found. */
export async function spotsSwept(
  lab: { step(count: number): Promise<unknown> },
  s: Scholar,
  rounds: Rounds,
  canary = false
): Promise<{ lines: string[]; problems: string[] }> {
  const lines: string[] = [];
  const problems: string[] = [];
  const obstacles: Obstacle[] = G.arena.obstacles.filter((obstacle) => obstacle !== rounds.body);
  const reachable = rounds.spots.map((spot, at) => ({ spot, at })).filter(({ spot }) => spot.reachable);
  const asked = canary ? reachable.slice(0, 1) : reachable;
  try {
    for (const { at } of asked) {
      roundsPlant.takeAt = { spot: at, high: false };
      rounds.hold = false;
      rounds.begin('browse');
      let deepest = { into: 0, what: '' }, when = '', stood = '', planted = false;
      let ladder = 0, ladderAt = '';
      for (let frame = 0; frame < BROWSE_FRAMES; frame += 2) {
        await lab.step(2);
        if (frame > 30 && rounds.doing === 'reading at his table' && s.act.sit >= 1) break;
        if (s.act.sit > 0) continue;
        if (canary && !planted && rounds.doing === 'reading a book standing') {
          planted = true;
          const hand = s.root.getObjectByName('scholar handL')!.getWorldPosition(new Vec3());
          obstacles.push({ x: hand.x, z: hand.z, ...STAND } as Obstacle);
        }
        const near = intoLadder(s);
        if (near > ladder) {
          ladder = near;
          ladderAt = rounds.doing;
        }
        const now = intoFurniture(s, obstacles);
        if (now.into <= deepest.into) continue;
        deepest = now;
        when = rounds.doing;
        const feet = s.root.getWorldPosition(new Vec3());
        stood = `${feet.x.toFixed(2)}, ${feet.z.toFixed(2)}`;
      }
      const said =
        `spot ${at}: his hands and book ${(deepest.into * 100).toFixed(1)} cm into ${deepest.what || 'nothing'}` +
        (deepest.what ? `, ${when} (stood at ${stood})` : '') +
        `, ${(ladder * 100).toFixed(1)} cm nearer the ladder than its margin${ladderAt ? `, ${ladderAt}` : ''}`;
      lines.push(said);
      if (deepest.into > FURNITURE_INTO_MOST || ladder > LADDER_INTO_MOST) {
        problems.push(`${said} (at most ${FURNITURE_INTO_MOST * 100} and ${LADDER_INTO_MOST * 100})`);
      }
    }
  } finally {
    roundsPlant.takeAt = null;
  }
  if (!canary) return { lines, problems };
  lines.push(`canary: a stand where he reads ${problems.length ? 'caught' : 'went unseen'}`);
  return { lines, problems: problems.length ? [] : ['the canary\'s stand where he reads went unseen'] };
}
