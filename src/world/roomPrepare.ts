// What of a room's finish is pure (#1506): its wall sealed, its sides and seats kept apart, the floor's contact shade,
// what stands against each wall gathered with its lights moved onto the room, its candles' flames gathered, and,
// where it's built in a worker, its still casters baked and its still parts merged. It names nothing of the page: a
// worker runs it after the builder, and the page finishes the room from what it leaves (`Prepared`, roomFinish.ts).
import { type Light, LitMaterial, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import type { RoomId } from '../data/houses';
import { roomContact } from './roomContact';
import { gatherFlames, type GatheredFlames } from './candleFlames';
import { keepApart, mergeRoom, SIDE_NAMES, type Build, type HearthFire } from './rooms';
import { bakeStaticShadows } from './shadowBake';

/** What a room's pure finish leaves for the page's: what stands against each wall (a holder a wall, or none), the
 *  chandeliers' wheels, the candles' flames gathered, and whether its still parts are baked and merged already. */
export interface Prepared {
  against: Node[][];
  wheels: Node[];
  flames: GatheredFlames;
  stillDone: boolean;
}

/** Room `id`'s build `b` finished as far as it's pure (`stillDone`: its still casters baked and its still parts
 *  merged too, which the page's finish then leaves alone: a worker's). */
export function prepareRoom(id: RoomId, b: Build, stillDone = false): Prepared {
  layLogs(b);
  b.wall.seal();
  // (kept out of the room's merge, `mergeRoom`: the walls cut away by the camera, and each seat, outlined and sat on)
  for (const side of b.sides) keepApart(side.group, true);
  // (what stands against each wall, cut away with it: gathered into one group a wall, merged within itself, apart
  // from the room's whole; each frame merged on its own was a draw a material a frame, 10 to 25 a room)
  b.g.updateMatrixWorld(true);
  roomContact(id, b.g, new Set(b.sides.map(s => s.group)));
  const against = SIDE_NAMES.map((name) => {
    const objects = b.g.children.filter((child) => child.userData.againstWall === name);
    if (!objects.length) return [];
    const holder = new Node();
    holder.name = `against the ${name} wall`;
    b.g.add(holder);
    for (const object of objects) holder.attach(object);
    keepApart(holder, true);
    return [holder];
  });
  // (a lantern's light stays in the room as its wall is cut away: moved onto the room's group where it stands, its
  // frame's meshes alone hidden with the wall; a light hidden with them would leave the room darker from above)
  for (const objects of against) {
    for (const object of objects) {
      const lights: Light[] = [];
      object.traverse((part) => { if ((part as Light).isLight) lights.push(part as Light); });
      for (const light of lights) b.g.attach(light);
    }
  }
  // (the candles' flames burnt as fires, each hidden with the wall it's on as that's cut away)
  // The light is already on the room. Cut its wheel and flames with the roof in overhead view.
  const wheels = b.g.children.filter(child => child.name === 'chandelier');
  // Keep flames with the movable piece that carries them through a layout change.
  const furniture = b.g.children.filter(child => child.userData.furniture);
  const flames = gatherFlames(b.g, new Set([...b.sides.map((s) => s.group), ...against.flat(), ...wheels, ...furniture]));
  for (const seat of b.seats) {
    // (one standing in a part merged within itself, a lodger's bed among the rooms' furniture, is merged within itself
    // again: taken into that part's batches, all that was left to point at and outline was what shared its material with
    // nothing else there, a blanket, or nothing at all)
    for (const { root } of seat.outline) keepApart(root, mergedWithin(root));
    for (const mesh of seat.meshes) keepApart(mesh);
  }
  if (stillDone) settleStill(b.g);
  return { against, wheels, flames, stillDone };
}

/** Whether `object` stands in a part merged within itself (`keepApart`). */
function mergedWithin(object: Node): boolean {
  for (let over = object.parent; over; over = over.parent) if (over.userData.mergeWithin) return true;
  return !!object.userData.mergeWithin;
}

/** the logs on a hearth's firedogs: each one's ends and its radius, in the hearth's frame (m) */
export const HEARTH_LOGS = [[-0.42, 0.14, 0.32, 0.42, 0.14, 0.36, 0.07], [-0.4, 0.15, 0.5, 0.38, 0.16, 0.46, 0.065],
  [-0.2, 0.26, 0.42, 0.25, 0.27, 0.4, 0.055]] as const;

const UP = new Vec3(0, 1, 0);

/** Each hearth's logs laid on its firedogs (`HearthFire.logs`), merged within themselves, in a stand-in for the
 *  char the page gives them (`emberMat` in fire.ts, the page's): laid here, a worker's bake takes their shadow. */
function layLogs(b: Build): void {
  b.g.traverse((part) => {
    const fire = part.userData.hearthFire as HearthFire | undefined;
    if (!fire || fire.logs) return;
    const { at, turn } = fire;
    const world = (x: number, y: number, z: number) => new Vec3(x, y, z).applyAxisAngle(UP, turn).add(at);
    const logs = new Node();
    logs.name = 'hearth logs';
    const standIn = new LitMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
    for (const [x0, y0, z0, x1, y1, z1, r] of HEARTH_LOGS) {
      const from = world(x0, y0, z0), to = world(x1, y1, z1);
      const log = new Mesh(shapes.cylinder(r, r, from.distanceTo(to), 8), standIn);
      log.position.copy(from).add(to).multiplyScalar(0.5).sub(at).applyAxisAngle(UP, -turn);
      log.quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize().applyAxisAngle(UP, -turn));
      log.castShadow = true;
      logs.add(log);
    }
    part.add(logs);
    keepApart(logs, true);
    fire.logs = logs;
  });
}

/** A room's still casters baked and its still parts merged (`roomSteps` in arena.ts does it on the page for a room
 *  built there), marked done. */
export function settleStill(group: Node): void {
  bakeStaticShadows(group, true);
  mergeRoom(group);
  group.userData.stillDone = true;
}
