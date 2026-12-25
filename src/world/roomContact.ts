// Bake a small contact shadow into the existing window-lit floor and the rugs. Sample furniture where it
// actually touches the boards, so a table casts four small marks rather than a disc the size of its top.
import { floats, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import { HOUSES, roomBehind, type RoomId } from '../data/houses';

const STEP = 0.05;
const REACH = 5;

export function roomContact(id: RoomId, room: Node, shell: Set<Node>): void {
  const { half: [hx, hz], round } = HOUSES[id];
  const stride = Math.ceil((2 * hx + 2) / STEP), rows = Math.ceil((2 * hz + 2) / STEP);
  const marks = new Uint8Array(rows * stride), shade = new Float32Array(marks.length);
  const index = (x: number, z: number) => Math.round((z + hz + 1) / STEP) * stride + Math.round((x + hx + 1) / STEP);
  const p = new Vec3(), receivers: Mesh[] = [];
  const visit = (node: Node): void => {
    if (!node.visible || shell.has(node) || node.userData.furniture) return;
    if (node instanceof Mesh && !('isInstancedMesh' in node)) {
      const pos = node.geometry.attributes.position;
      if (node.userData.roomSurface) receivers.push(node);
      else if (pos && node.matrixWorld.elements[13] < 1.5) {
        for (let k = 0; k < pos.count; k++) {
          p.fromBufferAttribute(pos, k).applyMatrix4(node.matrixWorld);
          if (Math.abs(p.y) > 0.025 || Math.abs(p.x) > hx || Math.abs(p.z) > hz) continue;
          const at = index(p.x, p.z);
          if (marks[at]) continue;
          marks[at] = 1;
          for (let dz = -REACH; dz <= REACH; dz++) for (let dx = -REACH; dx <= REACH; dx++) {
            const v = at + dz * stride + dx;
            const falloff = Math.max(0, 1 - Math.sqrt(dx * dx + dz * dz) / REACH);
            shade[v] = Math.max(shade[v], falloff * falloff);
          }
        }
      }
    }
    for (const child of node.children) visit(child);
  };
  visit(room);
  const back = roomBehind(id) ? Infinity : hz, front = HOUSES[id].within ? Infinity : hz;
  for (const mesh of receivers) {
    const { position, color } = mesh.geometry.attributes;
    const tint = color ?? floats(position.count * 3, 3);
    if (!color) tint.array.fill(1);
    for (let k = 0; k < position.count; k++) {
      p.fromBufferAttribute(position, k).applyMatrix4(mesh.matrixWorld);
      if (p.y > 0.03) continue;
      const edge = round ? hx - Math.hypot(p.x, p.z) : Math.min(hx - Math.abs(p.x), back + p.z, front - p.z);
      const wall = Math.max(0, 1 - Math.max(0, edge) / 0.5);
      const light = (1 - wall * wall * 0.55) * (1 - 0.78 * shade[index(p.x, p.z)]);
      tint.setXYZ(k, tint.getX(k) * light, tint.getY(k) * light, tint.getZ(k) * light);
    }
    mesh.geometry.setAttribute('color', tint);
  }
}
