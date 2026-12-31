// A few tangles of fallen wood in the leaf mould. Keep each root and
// each fork together when the engine culls individual instances.
import { EAST_SILL, roadX, WAGON_END } from '../data/wagon';
import { clearing } from '../data/wagonStops';
import { beyondSill, roadBeacons, roadTrees } from '../data/wagonWoods';
import { Color, floats, Geometry, InstancedMesh, Mat4, type Node } from '../engine/api/index.ts';
import { mulberry, TAU } from '../util';
import { asClutter } from './culling';
import type { RoadDetail } from './wagonDetail';
import type { RoadMats } from './wagonRoad';

// Along the grain, height, sideways bend, half height and half width.
type Section = [number, number, number, number, number];
function wood(root: boolean, ...limbs: Section[][]) {
  const points: number[] = [], uv: number[] = [], indices: number[] = [];
  for (const sections of limbs) {
    const first = points.length / 3;
    for (const [x, y, z, h, w] of sections) {
      const row = points.length / 3;
      // Only the upper arch of a root is above ground.
      for (let j = 0; j < 4; j++) {
        const a = root ? (j - 1.5) * 1.39 : j * TAU / 4;
        points.push(x, y + h * Math.cos(a), z + w * Math.sin(a));
        uv.push(0.24 + z + w * Math.sin(a), x * 0.85);
        if (row === first || (root && j === 3)) continue;
        const i = row + j, k = row + (j + 1) % 4;
        indices.push(i - 4, k - 4, i, k - 4, k, i);
      }
    }
    if (root) continue;
    const last = points.length / 3 - 4;
    for (let j = 1; j < 3; j++) indices.push(first, first + j + 1, first + j, last, last + j, last + j + 1);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(points, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// A buttress rising into the trunk, with a smaller fork sinking back
// into the soil.
const buttress = () => wood(true,
  [[0, 0.11, 0, 0.26, 0.145], [0.34, 0.024, 0.01, 0.088, 0.094],
    [0.62, 0.007, -0.077, 0.046, 0.05], [1, -0.014, 0.015, 0.012, 0.01]],
  [[0.43, 0.014, -0.022, 0.038, 0.039], [0.68, 0, 0.086, 0.029, 0.027],
    [0.82, -0.011, 0.229, 0.008, 0.011]]);
const fork = () => wood(false,
  [[0, 0.021, 0, 0.032, 0.033], [0.42, 0.014, 0.035, 0.022, 0.022],
    [0.72, 0.018, -0.024, 0.015, 0.012], [1, 0.004, 0.012, 0.007, 0.006]],
  [[0.4, 0.018, 0.032, 0.014, 0.015], [0.62, 0.017, 0.175, 0.009, 0.009],
    [0.8, 0.008, 0.216, 0.005, 0.004]]);
function blade() {
  const g = new Geometry();
  g.setAttribute('position', floats([
    0, 0, 0, 0.55, 0.078, 0, 1, 0.048, 0.05, 0.42, 0, -0.24, 0.5, 0.016, 0.195,
  ], 3));
  g.setAttribute('uv', floats([0.3, 0, 0.31, 0.11, 0.31, 0.21, 0.24, 0.095, 0.35, 0.1], 2));
  g.setIndex([0, 1, 3, 1, 2, 3, 0, 4, 1, 1, 4, 2]);
  g.computeVertexNormals();
  return g;
}

interface Piece { pose: Mat4; tint: Color }

export function woodlandFloor(group: Node, m: RoadMats, relief: (d: number, z: number) => number, detail?: RoadDetail) {
  const rng = mulberry(7261);
  const roots: Piece[] = [], sticks: Piece[] = [], drifts: Piece[] = [];
  const ground = (x: number, z: number) => relief(x - roadX(z), z);
  // Reserve a circle around the whole piece. Check around the bends,
  // where distance across a single row understates the reach of the road.
  const lane = Array.from({ length: 2 * (EAST_SILL - WAGON_END) + 1 }, (_, i) => roadX(WAGON_END + i / 2));
  function clear(x: number, z: number, r: number) {
    if (z < WAGON_END + 4 + r || z > EAST_SILL - 4 - r || !beyondSill(x, z, r + 1)) return false;
    if (clearing(x, z, r + 0.2) || roadBeacons.some(p => Math.hypot(p.x - x, p.z - z) < r + p.r)) return false;
    for (let j = Math.max(0, Math.floor(2 * (z - WAGON_END - 6))); j < lane.length && WAGON_END + j / 2 <= z + 6; j++) {
      if ((x - lane[j]) ** 2 + (z - WAGON_END - j / 2) ** 2 < (4.1 + r) ** 2) return false;
    }
    return true;
  }
  function place(batch: Piece[], x: number, z: number, a: number, length: number, height: number, tint: Color) {
    const u = length * Math.cos(a), v = length * Math.sin(a);
    const midX = x + u / 2, midZ = z + v / 2, radius = length * 0.58;
    if (!clear(midX, midZ, radius)) return;
    if (batch === sticks && roadTrees.some(p => Math.hypot(midX - p.x, midZ - p.z) < radius + p.r)) return;
    // Lay the long axis on both ends and the fork across the local slope.
    // Skip a hollow if a rigid branch would bridge it in mid-air.
    const y = ground(x, z), rise = ground(x + u, z + v) - y;
    const bank = (ground(midX - v / 5, midZ + u / 5) - ground(midX + v / 5, midZ - u / 5)) * 2.5;
    if (Math.abs(ground(midX, midZ) - y - rise / 2) > 0.011 || Math.abs(bank) > length * 0.32) return;
    const pose = new Mat4().set(u, 0, -v, x, rise, height, bank, y - 0.001, v, 0, u, z, 0, 0, 0, 1);
    batch.push({ pose, tint });
  }
  for (const tree of roadTrees) {
    const angle = rng() * TAU, arms = 2 + Math.floor(rng() * 3);
    for (let k = 0; k < arms; k++) {
      const a = angle + TAU * k / arms + 0.43 * rng(), scale = tree.r * (2.5 + rng());
      place(roots, tree.x, tree.z, a, scale, scale * 0.88, new Color().setRGB(0.63, 0.68, 0.71));
    }
    if (rng() > 0.57) continue;
    const d = tree.r + 0.68 + rng() * 0.92;
    const x = tree.x + Math.cos(angle) * d, z = tree.z + Math.sin(angle) * d;
    const many = 2 + Math.floor(rng() * 3);
    for (let k = 0; k < many; k++) {
      const size = k ? 0.16 + 0.38 * rng() : 0.62 + 0.61 * rng();
      const dry = 0.7 + 0.95 * rng();
      const tint = new Color().setRGB(dry, dry, dry * 1.16);
      place(sticks, x + rng() - 0.5, z + rng() - 0.5, TAU * rng(), size, size, tint);
    }
    const leaves = 4 + Math.floor(rng() * 6);
    for (let k = 0; k < leaves; k++) {
      const a = TAU * rng(), drift = 0.52 * rng(), size = 0.077 + 0.105 * rng();
      const tint = new Color().setRGB(1.23 + 1.55 * rng(), 0.88 + rng(), 0.51);
      place(drifts, x + drift * Math.cos(a), z + drift * Math.sin(a), TAU * rng(), size, size, tint);
    }
  }
  function stand(name: string, parts: Piece[], shape: Geometry) {
    // Same developer toggles as props.ts, without importing the renderer
    // into the ground sampler. Mark only the leaves' copy of the material.
    const material = parts === drifts ? m.timber.clone() : m.timber;
    const mesh = new InstancedMesh(shape, material, parts.length);
    mesh.name = name;
    mesh.receiveShadow = true;
    parts.forEach(({ pose, tint }, i) => {
      mesh.setMatrixAt(i, pose);
      mesh.setColorAt(i, tint);
    });
    if (parts === roots) mesh.userData.tree = true;
    if (parts === drifts) mesh.userData.grass = material.userData.leaves = true;
    if (detail) detail.add(mesh, parts === drifts);
    else {
      asClutter(mesh, parts === drifts);
      group.add(mesh);
    }
  }
  stand('Gnarled buttress roots', roots, buttress());
  stand('Windfall twigs and broken limbs', sticks, fork());
  stand('Drifts of curled leaves', drifts, blade());
}
