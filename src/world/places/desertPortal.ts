// The Sunscour's gate standing on the grass at the village's south end, for now (data/village.ts `DESERT_PORTAL`; its
// object data/places/desertPortal.ts): the battleground's own gate, sand drifted round its feet, and rocks heaped
// behind it. Its way in is to change: this file, its object's, and what reads `DESERT_PORTAL` go with it.
import { InstancedMesh, LitMaterial, Mesh, PointLight, UnlitMaterial } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { pbrMaterialMaps, sand } from '../../core/textures';
import { DESERT_PORTAL } from '../../data/village';
import { bedded, buildDesertGate, DESERT_GATE_BARE, sandstoneMats } from '../desertGate';
import { boulderGeo, GATE_W, setInstance } from '../props';
import { valueNoise3 } from '../../core/patterns';
import type { PlaceKit } from '../placeKit';

/** the rocks behind the gate, in its frame (across, behind it: m), and their size */
const HEAP = [[-1.9, -1.9, 1.35], [0.2, -2.3, 1.6], [2.1, -1.8, 1.3], [-3.4, -1.1, 0.9], [3.6, -1.2, 0.95]];

/** The gate built into the village. */
export function build({ scene, wall, updaters }: PlaceKit): void {
  const { x, z, facing } = DESERT_PORTAL, s = Math.sin(facing), c = Math.cos(facing);
  const at = (across: number, out: number): [number, number] => [x + across * c + out * s, z - across * s + out * c];
  const mats = sandstoneMats();
  const from = scene.children.length;
  buildDesertGate(scene, wall, 0, mats, updaters, DESERT_PORTAL);
  // (its glow left out: the village has its ten point lights, as every place has, world/AGENTS.md)
  const lights: PointLight[] = [];
  for (const part of scene.children.slice(from)) part.traverse((o) => { if ((o as PointLight).isPointLight) lights.push(o as PointLight); });
  for (const light of lights) light.parent?.remove(light);

  const rocks = new InstancedMesh(bedded(boulderGeo(58), 3), mats.beds, HEAP.length);
  HEAP.forEach(([across, out, size], i) => {
    const [rx, rz] = at(across, out);
    setInstance(rocks, i, rx, size * 0.25, rz, 0, i * 1.9, 0, size, size * 1.05, size);
  });
  rocks.name = 'desert gate rocks';
  rocks.castShadow = rocks.receiveShadow = true;
  scene.add(rocks);
  wall.add(rocks, true, 'wall', true);

  // the sand blown through it: a low drift with a ragged edge, sinking into the grass
  const drift = shapes.circle(DESERT_GATE_BARE + 0.5, 40).rotateX(-Math.PI / 2), p = drift.attributes.position, uv = drift.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const px = p.getX(i), pz = p.getZ(i), far = Math.hypot(px, pz);
    const ragged = far > 1 ? 0.8 + 0.35 * valueNoise3(px * 0.7, 0, pz * 0.7, 12) : 1;
    p.setXYZ(i, px * ragged, far > 1 ? -0.03 : 0.11, pz * ragged);
    uv.setXY(i, px * ragged / 4, -pz * ragged / 4);
  }
  drift.computeVertexNormals();
  const sandMesh = new Mesh(drift, new LitMaterial({ ...pbrMaterialMaps(sand(), 1, 1), color: 0xffffff }));
  sandMesh.name = 'desert gate sand';
  sandMesh.position.set(x, 0, z);
  sandMesh.receiveShadow = true;
  scene.add(sandMesh);

  // (an unseen slab through the gate: he can't walk through his portal or round its pylons, as at the two ways out)
  const bar = new Mesh(shapes.box(GATE_W + 3.6, 2.2, 0.5), new UnlitMaterial());
  bar.position.set(x, 1.1, z);
  bar.rotation.y = facing;
  bar.visible = false;
  scene.add(bar);
  bar.updateMatrixWorld(true);
  wall.add(bar, true, 'wall', true);
}
