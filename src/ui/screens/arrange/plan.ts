// The ground floor stays in the world. Pick a visible triangle, then drag in the plane through the grab.
import { stageCamera } from '../../../core/renderer';
import { LOFT } from '../../../data/houses/home';
import { furnitureIds, STEP_TURN, type FurnitureId, type Placement } from '../../../furniture/data/furniture';
import { Mesh, type Node, Raycaster, Vec2, Vec3 } from '../../../engine/api/index.ts';
import { AHEAD } from '../../../engine/pipelinesAside';
import { reducedMotion } from '../../kit/motion';
import { floor, level, loftFloor, offset, support } from '../../../furniture/game/furniture';
import { G } from '../../../state';
import { standsAloft } from '../../../world/ground';
import { furnitureNode, poseFurniture, unpackFurniture } from '../../../furniture/world/furniture';
import { showHomeFloor } from '../../../game/rooms';
import { homeDecor } from '../../../world/homeDecor';
import { blendLoft } from '../../../world/homeLoftLive';
import { dressHouse } from './cutaway';

let cutaway: ReturnType<typeof dressHouse> | undefined;

/** The normal room fog is tuned to a hero's view. A portrait camera can be over 40 m away.
 *  Restore it and the room's ordinary lighting when the player takes the camera back. */
export function stageHouse(): () => void {
  const { scene } = G, room = G.arena.roomOf('home');
  const { fog, environmentIntensity } = scene;
  const hero = G.player, shown = hero.obj.visible;
  hero.show(false);
  scene.fog = null;
  scene.environmentIntensity = .48;
  room.arranging = standsAloft() ? 'loft' : 'ground';
  cutaway = dressHouse(room);
  AHEAD.propsRev++;
  frameHouse(0);
  return () => {
    glide = view = null;
    stageCamera(null, true);
    scene.fog = fog;
    if (G.player === hero) hero.show(shown);
    if (room.group.visible) scene.environmentIntensity = environmentIntensity;
    room.arranging = undefined;
    cutaway?.release();
    cutaway = undefined;
    blendLoft(0);
    AHEAD.propsRev++;
  };
}

export const upstairs = () => G.arena.rooms.home?.arranging === 'loft';

// Interpolate the orbit around the floor, not the camera's world height. The ordinary
// room flight changes height first and briefly looks past the house on a portrait screen.
interface View { look: Vec3; pitch: number; yaw: number; distance: number; fov: number; loft: number }
let view: View | null = null;
let glide: { from: View; to: View; elapsed: number } | null = null;
export const crossingFloors = () => !!glide;

function pose(v: View) {
  blendLoft(v.loft, () => {
    const roots: Node[] = [];
    for (const id of furnitureIds) {
      const piece = furnitureNode(id);
      if (!piece.userData.aloft || piece.userData.stored) continue;
      roots.push(piece);
      roots.push(...attached(id));
    }
    return roots;
  });
  // Apply the cut in the same frame the fade restores opaque materials.
  showHomeFloor(v.loft > 0);
  view = v;
  const { look, yaw, pitch, distance, fov } = v;
  const pos = new Vec3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  pos.multiplyScalar(distance).add(look);
  stageCamera({ pos, look, fov }, true);
  cutaway?.cut(pos, v.loft > 0);
}

export function glideHouse(dt: number): void {
  if (!glide) return;
  const { from, to } = glide;
  glide.elapsed += dt;
  const t = Math.min(1, glide.elapsed / .72);
  if (t === 1) {
    pose(to);
    glide = null;
    return;
  }
  const u = t * t * (3 - 2 * t);
  const turn = to.yaw - from.yaw;
  const mix = (a: number, b: number) => a + (b - a) * u;
  pose({
    look: from.look.clone().lerp(to.look, u),
    yaw: from.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * u,
    pitch: mix(from.pitch, to.pitch),
    distance: from.distance * Math.pow(to.distance / from.distance, u),
    fov: mix(from.fov, to.fov),
    loft: mix(from.loft, to.loft),
  });
}

export function frameHouse(angle: number, fly = false): void {
  const to = houseView(angle);
  glide = fly && view && !reducedMotion() ? { from: view, to, elapsed: 0 } : null;
  if (!glide) pose(to);
}

function houseView(angle: number): View {
  if (upstairs()) {
    const { x0, x1, z0, z1 } = loftFloor;
    const look = new Vec3((x0 + x1) / 2, LOFT.top + .45, (z0 + z1) / 2);
    const x = Math.sin(angle), z = Math.cos(angle);
    const across = Math.abs(z) * (x1 - x0) + Math.abs(x) * (z1 - z0);
    const depth = Math.abs(x) * (x1 - x0) + Math.abs(z) * (z1 - z0);
    const distance = 1.5 + Math.max((across + .8) * innerHeight / innerWidth, depth * 1.15 + 2) / .55;
    return { look, yaw: angle, pitch: Math.asin(.8), distance, fov: 31, loft: 1 };
  }
  const aspect = innerWidth / innerHeight, wide = aspect > 1.2;
  const yaw = angle - (wide ? Math.PI / 2 : 0), x = Math.sin(yaw), z = Math.cos(yaw);
  const half = (floor.z1 - floor.z0) / 2;
  const front = Math.abs(x) * floor.x1 + Math.abs(z) * half;
  const across = Math.abs(z) * floor.x1 + Math.abs(x) * half;
  // Allow for the nearer corners' perspective and leave the front edge clear of the controls.
  const pitch = (wide ? 62 : 67) * Math.PI / 180, fov = 27;
  const d = front * Math.cos(pitch) + Math.max((across + .35) / aspect,
    (front + .35) * Math.sin(pitch) * (innerHeight < 500 ? 1.47 : 1.27)) / Math.tan(fov * Math.PI / 360);
  const look = new Vec3(0, 0, floor.z0 + half);
  return { look, yaw, pitch, distance: d, fov, loft: 0 };
}

function attached(id: FurnitureId) {
  return homeDecor().filter(p => p.shown && p.spot && support(p.spot) === id).map(p => p.piece);
}

function through(e: PointerEvent) {
  const ray = new Raycaster();
  ray.setFromCamera(new Vec2(e.clientX * 2 / innerWidth - 1, 1 - e.clientY * 2 / innerHeight), G.camera);
  return ray;
}

export function metres(e: PointerEvent, height: number): Vec3 {
  const { origin, direction } = through(e).ray;
  return origin.addScaledVector(direction, (height - origin.y) / direction.y);
}

export function hit(e: PointerEvent) {
  const ray = through(e);
  let best: { id: FurnitureId; point: Vec3; distance: number } | undefined;
  for (const id of furnitureIds) {
    const node = furnitureNode(id);
    if (!node.visible || !!node.userData.aloft !== upstairs()) continue;
    const meshes: Node[] = [];
    for (const root of [node, ...attached(id)]) root?.traverseVisible(part => {
      if (part instanceof Mesh) meshes.push(part);
    });
    const first = ray.intersectObjects(meshes, false)[0];
    if (first && (!best || first.distance < best.distance)) best = { id, point: first.point, distance: first.distance };
  }
  return best;
}

/** Leave the carried piece out of the cached lamp shadows until release. Only its model and
 *  any curio on it follow the pointer. The drop or cancellation restores the ordinary casters. */
export function carry(id: FurnitureId, start: Placement) {
  const contents = attached(id).map(curio => ({ curio, at: curio.position.clone(), yaw: curio.rotation.y }));
  unpackFurniture(id);
  const casters: Node[] = [];
  for (const root of [furnitureNode(id), ...contents.map(c => c.curio)]) root?.traverse(part => {
    if (part.castShadow) {
      casters.push(part);
      part.castShadow = false;
    }
  });
  if (casters.length) AHEAD.propsRev++;
  return {
    move(p: Placement) {
      poseFurniture(id, p);
      for (const { curio, at, yaw } of contents) {
        const turn = p.turn - start.turn;
        const [x, z] = offset({ ...p, turn }, at.x - start.x, at.z - start.z);
        curio.position.set(x, at.y + level(p) - level(start), z);
        curio.rotation.y = yaw + turn * STEP_TURN;
        curio.updateMatrixWorld(true);
      }
    },
    release() {
      for (const part of casters) part.castShadow = true;
      if (casters.length) AHEAD.propsRev++;
    },
  };
}
