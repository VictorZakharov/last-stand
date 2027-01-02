// A rain shadow seen from above. Walk the built triangles once, before any roofs are cut away.
import { LitMaterial, Mat4, Mesh, type InstancedMesh, type Material, type Node } from '../engine/api/index.ts';
import { circle } from '../engine/api/shapes/index.ts';
import { lookOf, rustLook } from '../engine/custom';
import { RAIN_SCALE as SCALE, RAIN_SIDE as SIDE, RainField, rainFinish } from '../engine/looks/rain';
import { waterLook } from '../engine/looks/water';
import { perfClock } from '../core/perfClock';
import { valueNoise3 } from '../core/patterns';
import { yardToWorld } from '../data/village';
import { YARD_DRESSING } from '../data/yardDressing';
import type { Relief } from './ground';
import { meetMesh, solid } from './meadowSolids';
import { BARREL, DRESSING } from './yardCore';

const cell = (n: number) => n * SCALE + SIDE / 2 - 0.5;
const world = (i: number) => (i + 0.5 - SIDE / 2) / SCALE;
const height = (bytes: Uint8Array, k: number) => bytes[k] + 256 * bytes[k + 1];

/** Rasterise the upper envelope at 12.5 cm intervals. Narrow upright faces have no catch area. */
class Catchments {
  water = false;
  paving = false;
  constructor(readonly data: Uint8Array) {}

  triangle(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) {
    const x0 = Math.max(0, Math.ceil(cell(Math.min(ax, bx, cx))));
    const x1 = Math.min(SIDE - 1, Math.floor(cell(Math.max(ax, bx, cx))));
    if (x1 < x0) return;
    const z0 = Math.max(0, Math.ceil(cell(Math.min(az, bz, cz))));
    const z1 = Math.min(SIDE - 1, Math.floor(cell(Math.max(az, bz, cz))));
    if (z1 < z0) return;
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(area) < 1e-9) return;
    const data = this.data;
    for (let j = z0; j <= z1; j++) {
      const dz = world(j) - az;
      for (let i = x0; i <= x1; i++) {
        const dx = world(i) - ax;
        const u = (dx * (cz - az) - dz * (cx - ax)) / area;
        const v = (dz * (bx - ax) - dx * (bz - az)) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const k = (j * SIDE + i) * 4;
        const cm = Math.round(100 * (ay + u * (by - ay) + v * (cy - ay)));
        if (cm < height(data, k)) continue;
        data[k] = cm & 255;
        data[k + 1] = cm >> 8;
        data[k + 3] = this.water ? 255 : 0;
        data[k + 2] = this.paving ? hollow(world(i), world(j)) : 0;
      }
    }
  }
}

// Shallow depressions at three scales. A rising waterline joins them across the joints.
function hollow(x: number, z: number) {
  return Math.round(255 * (0.54 * valueNoise3(x * 0.78, z * 0.91, 0, 21)
    + 0.31 * valueNoise3(x * 2.1, z * 2.6, 0, 37) + 0.15 * valueNoise3(x * 5, z * 5, 0, 62)));
}

export interface RainSurfaces {
  barrel: Mesh;
  covered(x: number, z: number): boolean;
}

export function* catchRain(scene: Node, field: RainField, floor: Relief, paving: Material): Generator<void, RainSurfaces> {
  const bytes = field.bytes;
  const cells = new Catchments(bytes);
  const placed = new Mat4(), instance = new Mat4();
  const stack = [scene];
  let start = perfClock.now();
  // solidsOverSteps has just updated these world matrices, including the yard's prebuilt meshes.
  while (stack.length) {
    const object = stack.pop()!;
    if (!object.visible) continue;
    stack.push(...object.children);
    const mesh = object as InstancedMesh;
    if (!mesh.isMesh || !mesh.geometry.attributes.position) continue;
    cells.water = !Array.isArray(mesh.material) && lookOf(mesh.material)?.shader.name === 'fountain-water';
    if (!cells.water && !solid(mesh)) continue;
    cells.paving = mesh.material === paving;
    for (let i = 0; i < (mesh.isInstancedMesh ? mesh.count : 1); i++) {
      placed.copy(mesh.matrixWorld);
      if (mesh.isInstancedMesh) {
        mesh.getMatrixAt(i, instance);
        placed.multiply(instance);
      }
      meetMesh(cells, mesh.geometry, placed, 20, 'world');
    }
    if (perfClock.now() - start > 9) {
      yield;
      start = perfClock.now();
    }
  }
  scene.getObjectByName(DRESSING)?.traverse(node => {
    if (node instanceof Mesh && !Array.isArray(node.material)) rainFinish(field, 0.38, node.material);
  });
  const barrel = barrelWater(scene);
  // The lid's own triangles cover part of the mouth. Only open cells follow the moving water.
  for (let j = Math.floor(cell(barrel.position.z)) - 2; j <= Math.ceil(cell(barrel.position.z)) + 2; j++) {
    for (let i = Math.floor(cell(barrel.position.x)) - 2; i <= Math.ceil(cell(barrel.position.x)) + 2; i++) {
      const k = (j * SIDE + i) * 4;
      if (Math.hypot(world(i) - barrel.position.x, world(j) - barrel.position.z) < 0.25
        && height(bytes, k) < BARREL.rim * 100) bytes[k + 3] = 128;
    }
  }
  field.map.needsUpdate = true;
  return {
    barrel,
    covered(x: number, z: number) {
      const i = Math.round(cell(x)), j = Math.round(cell(z));
      if (i < 0 || j < 0 || i >= SIDE || j >= SIDE) return false;
      const row = Math.round((z + floor.half) / floor.cell), col = Math.round((x + floor.half) / floor.cell);
      return height(bytes, (j * SIDE + i) * 4) * 0.01 > (floor.heights[row * floor.n + col] ?? 0) + 1.9;
    },
  };
}

function barrelWater(scene: Node) {
  const [x, z] = yardToWorld(...YARD_DRESSING.water);
  const pool = rustLook(new LitMaterial({ color: 0x2e5055, roughness: 0.38, transparent: true, depthWrite: false }),
    waterLook({ value: 0.75 }, { rough: 0.42, shine: 0.22 }));
  pool.userData.litMost = 0.45;
  const water = new Mesh(circle(1, 32).rotateX(-Math.PI / 2), pool);
  water.name = 'rain barrel water';
  water.userData.moving = true;
  water.position.set(x, BARREL.water, z);
  water.scale.setScalar(0.273);
  scene.add(water);
  return water;
}
