// The ground floor stays in the world. Pick a visible triangle, then drag in the plane through the grab.
import { stageCamera } from '../../../core/renderer';
import { furnitureIds, STEP_TURN, type FurnitureId, type Placement } from '../../../data/furniture';
import { Mesh, type Node, Raycaster, Vec2, Vec3 } from '../../../engine/api/index.ts';
import { AHEAD } from '../../../engine/pipelinesAside';
import { floor, offset, supports } from '../../../game/furniture';
import { G } from '../../../state';
import { furnitureNode, poseFurniture } from '../../../world/furniture';
import { homeDecor } from '../../../world/homeDecor';

/** The normal room fog is tuned to a hero's view. A portrait camera can be over 40 m away.
 *  Restore it and the room's ordinary lighting when the player takes the camera back. */
export function stageHouse(): () => void {
  const { scene } = G, room = G.arena.rooms.home;
  const { fog, environmentIntensity } = scene;
  scene.fog = null;
  scene.environmentIntensity = .48;
  room.arranging = true;
  AHEAD.propsRev++;
  frameHouse(0);
  return () => {
    stageCamera(null, true);
    scene.fog = fog;
    if (room.group.visible) scene.environmentIntensity = environmentIntensity;
    room.arranging = false;
    AHEAD.propsRev++;
  };
}

export function frameHouse(angle: number): void {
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
  const pos = look.clone().add(new Vec3(x * Math.cos(pitch), Math.sin(pitch), z * Math.cos(pitch)).multiplyScalar(d));
  stageCamera({ pos, look, fov }, true);
}

function attached(id: FurnitureId) {
  return homeDecor().find(p => p.shown && (p.spot === 'desk' || p.spot === 'table-centre')
    && supports[p.spot] === id)?.piece;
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
    if (!node.visible) continue;
    const meshes: Node[] = [];
    for (const root of [node, attached(id)]) root?.traverseVisible(part => {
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
  const curio = attached(id), at = curio?.position.clone(), yaw = curio?.rotation.y ?? 0;
  const casters: Node[] = [];
  for (const root of [furnitureNode(id), curio]) root?.traverse(part => {
    if (part.castShadow) {
      casters.push(part);
      part.castShadow = false;
    }
  });
  if (casters.length) AHEAD.propsRev++;
  return {
    move(p: Placement) {
      poseFurniture(id, p);
      if (!curio || !at) return;
      const turn = p.turn - start.turn;
      const [x, z] = offset({ ...p, turn }, at.x - start.x, at.z - start.z);
      curio.position.set(x, at.y, z);
      curio.rotation.y = yaw + turn * STEP_TURN;
      curio.updateMatrixWorld(true);
    },
    release() {
      for (const part of casters) part.castShadow = true;
      if (casters.length) AHEAD.propsRev++;
    },
  };
}
