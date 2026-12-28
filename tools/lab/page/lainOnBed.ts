// Whether a hero lain on a lodger's bed lies on what's drawn: his head on the pillow and clear of the headboard, his
// legs on the cover. Read by rays down through him onto the bed's own cloth (`lab tavernloft --parts seats`), so a
// curtain hung through the pillow is read as the bed over him. On beds 10 cm shorter his crown met the headboard, past
// the pillow, and his calves sank 4 cm in a blanket folded at the foot.
import { Mesh, Raycaster, Vec3, type Node } from './sceneApi.ts';
import { G } from '../../../src/state';
import type { Seat } from '../../../src/world/seatKit';

/** how far over its cover each part may lie (m), and how far sunk in it: a head sinks in a pillow */
const OVER = 0.02;
const SUNK = { head: 0.07, leg: 0.025 };
/** the least between his crown and the headboard (m) */
const CLEAR = 0.005;
/** the headboard's face from the wall's (m), as `lodgersBed` builds it */
const HEADBOARD = 0.13;

const DOWN = new Vec3(0, -1, 0);

/** The lowest point of what's drawn under `joint`, and how far it reaches along `way` (z). */
function lowest(joint: Node, way: number): { low: Vec3; far: number } {
  const low = new Vec3(0, Infinity, 0);
  const at = new Vec3();
  let far = -Infinity;
  joint.traverseVisible((part) => {
    if (!(part instanceof Mesh)) return;
    const { position } = part.geometry.attributes;
    for (let k = 0; k < position.count; k++) {
      part.localToWorld(at.fromBufferAttribute(position, k));
      far = Math.max(far, at.z * way);
      if (at.y < low.y) low.copy(at);
    }
  });
  return { low, far };
}

/** The height of the bed's cloth under (x, z), read down from over it past the hero. */
function clothUnder(at: Vec3, meshes: Mesh[]): number {
  const from = new Vec3(at.x, at.y + 0.3, at.z);
  const hit = new Raycaster(from, DOWN, 0, 0.6).intersectObjects(meshes, false)[0];
  return hit ? hit.point.y : -Infinity;
}

/** What's wrong with how he lies on `seat`, and a line of how he does. */
export function lainOnBed(seat: Seat, room: Node, wall: number): { line: string; problems: string[] } {
  const joints = G.player.model.joints!;
  const way = Math.sign(seat.az);
  G.player.obj.updateMatrixWorld(true);
  const meshes: Mesh[] = [];
  room.traverseVisible((part) => { if (part instanceof Mesh) meshes.push(part); });
  const problems: string[] = [];
  const read = (name: string, joint: Node, sunk: number): string => {
    const { low } = lowest(joint, way);
    const over = low.y - clothUnder(low, meshes);
    if (over > OVER) problems.push(`his ${name} is ${(over * 100).toFixed(1)} cm over the bed`);
    if (over < -sunk) problems.push(`his ${name} is ${(-over * 100).toFixed(1)} cm in the bed`);
    return `${name} ${(over * 100).toFixed(1)} cm (at ${low.toArray().map((v) => v.toFixed(2)).join(', ')})`;
  };
  const said = [read('head', joints.head, SUNK.head), read('left leg', joints.kneeL, SUNK.leg),
    read('right leg', joints.kneeR, SUNK.leg)];
  const clear = wall - HEADBOARD - lowest(joints.head, way).far;
  if (clear < CLEAR) problems.push(`his crown is ${(clear * 100).toFixed(1)} cm off the headboard`);
  return { line: `over its cloth: ${said.join(', ')}; crown ${(clear * 100).toFixed(1)} cm off the headboard`,
    problems };
}
