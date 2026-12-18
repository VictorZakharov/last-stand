import { canvasOf, ctx2d } from '../../../core/textures';
import { CanvasTexture, Mesh, RepeatWrapping, UnlitMaterial } from '../../../engine/api/index.ts';
import { plane } from '../../../engine/api/shapes/index.ts';
import type { Placement } from '../../../furniture/data/furniture';
import { floor, level, loftFloor, stoolFront } from '../../../furniture/game/furniture';
import { G } from '../../../state';

export const SNAP = .25;

// One repeating, mipmapped tile. The lines straddle texel boundaries, including
// the two halves of the line at the seam. Solid objects still occlude the grid.
function makeGrid() {
  const side = 32, canvas = canvasOf(side), c = ctx2d(canvas);
  c.strokeStyle = '#fff1cc';
  c.lineWidth = 2;
  c.strokeRect(0, 0, side, side);
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  const mesh = new Mesh(plane(1, 1).rotateX(-Math.PI / 2),
    new UnlitMaterial({ map, transparent: true, opacity: .055, depthWrite: false }));
  mesh.name = 'Homestead snap grid';
  return mesh;
}

// Keep the arrow clear of rugs and leg trim, above the spot the hero walks to.
function makeArrow() {
  const canvas = canvasOf(96), c = ctx2d(canvas);
  c.beginPath();
  c.moveTo(8, 38);
  c.lineTo(46, 38);
  c.lineTo(40, 13);
  c.lineTo(89, 48);
  c.lineTo(40, 83);
  c.lineTo(46, 58);
  c.lineTo(8, 58);
  c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = 10;
  c.strokeStyle = '#21150c';
  c.stroke();
  c.fillStyle = '#fff';
  c.fill();
  const mesh = new Mesh(plane(.46, .46).rotateX(-Math.PI / 2),
    new UnlitMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false, depthTest: false }));
  mesh.name = 'Stool facing';
  return mesh;
}

let arrow: ReturnType<typeof makeArrow> | undefined;
export function showStoolFront(p?: Placement, blocked = false) {
  if (!p) {
    arrow?.removeFromParent();
    return;
  }
  const mesh = arrow ??= makeArrow();
  const [x, z] = stoolFront(p);
  mesh.position.set(x, level(p) + .54, z);
  mesh.rotation.y = Math.atan2(p.z - z, x - p.x);
  mesh.material.color.setHex(blocked ? 0xff8064 : 0xffda83);
  if (!mesh.parent) G.scene.add(mesh);
}

let grid: Mesh | undefined;
export function showGrid(on: boolean, loft = false): void {
  if (!on) {
    grid?.removeFromParent();
    return;
  }
  const mesh = grid ??= makeGrid();
  const { x0, x1, z0, z1 } = loft ? loftFloor : floor;
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  if (mesh.parent === G.scene && mesh.position.z === z) return;
  mesh.position.set(x, level({ loft }) + .008, z);
  mesh.scale.set(x1 - x0, 1, z1 - z0);
  // Both rooms use the same world-space origin as the placement calculation.
  const { position, uv } = mesh.geometry.attributes;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (x + position.getX(i) * mesh.scale.x) / SNAP, (z + position.getZ(i) * mesh.scale.z) / SNAP);
  }
  uv.needsUpdate = true;
  if (!mesh.parent) G.scene.add(mesh);
}
