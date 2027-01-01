// The triangulated forest floor. Both the walkable height grid and
// decoration use the triangle under the requested point.
import { EAST_SILL, roadX as roadCentre, WAGON_END, WAGON_START } from '../data/wagon';
import { CROFT, doorPath, HALT, SCREE } from '../data/wagonStops';
import { roadTrees } from '../data/wagonWoods';
import { Color, floats, Geometry, Mesh, type LitMaterial, type Node } from '../engine/api/index.ts';
import { eased, noiseAt } from './castle/pass/noise';
import { apronHalf, pavingEnd } from './wagonApron';
import { bridgeRow, roadHeight, roadRow, roadRows } from './wagonRelief';

const villageZ = WAGON_START + 6;

export function ground(group: Node, m: { earth: LitMaterial }) {
  const at: number[] = [], uv: number[] = [], rgb: number[] = [], faces: number[] = [];
  const rows = roadRows.map(roadRow);
  const sod = new Color(0x506431), dry = new Color(0x8b7d4b), mud = new Color(0x86654a);
  const scrub = new Color(0x364627), ochre = new Color(0xa0805d);
  const turf = new Color(0x84804c);
  const grit = new Color(0x504942);
  const rock = new Color(0x696a60), snow = new Color(0xe0e3da), shade = new Color();
  const n = bridgeRow.length;
  for (const [j, z] of roadRows.entries()) {
    const mid = roadCentre(z);
    const shadeTrees = roadTrees.filter(p => Math.abs(p.z - z) < 3.3);
    const bend = Math.hypot(1, (roadCentre(z + 0.1) - roadCentre(z - 0.1)) * 5);
    // Traffic wears a wider shoulder on the side facing each doorway.
    // Keep a narrower ribbon through the rocky cutting and dense firs.
    const mouth = eased(1 - Math.abs(z - CROFT.z) / 5.4);
    const pullOff = eased(1 - Math.abs(z - HALT.z) / 8.5);
    const width = 2.06 - 0.29 * eased(1 - Math.abs(z - SCREE.z) / 10)
      - 0.31 * eased(1 - Math.abs(z - 112) / 12);
    for (let i = 0; i < n; i++) {
      const x = rows[j][i], d = x - mid, y = roadHeight(x, z);
      const off = Math.abs(d), patch = noiseAt(d / 2.7, z / 2.9, 23);
      const mottling = noiseAt(x * 1.6, z * 1.7, 82);
      const shoulder = d < 0 ? 1.33 * mouth : 1.65 * pullOff;
      const edge = width * bend + shoulder + 0.34 * patch + 0.12 * mottling;
      const worn = Math.max(doorPath(x, z), eased((edge + 0.44 - off) / 0.85));
      const bank = eased((off - 4.6 + patch) / 3.7) * eased((villageZ - z) / 5);
      const sun = noiseAt(x / 6.7, z / 8.3, 582);
      const drift = eased(0.43 + 0.73 * patch + 0.67 * sun + 0.16 * mottling);
      shade.copy(sod).lerp(dry, drift).lerp(scrub, bank * (0.55 - sun * 0.33));
      shade.lerp(mud, worn).lerp(ochre, worn * drift * 0.48);
      // Dark crushed stone gives way to earth over the first few strides.
      if (z > EAST_SILL - 10) {
        const out = (x - roadCentre(EAST_SILL)) * 0.8 - (z - EAST_SILL) * 0.6;
        const cross = (x - roadCentre(EAST_SILL)) * 0.6 + (z - EAST_SILL) * 0.8;
        const shoulder = eased(1 - Math.abs(Math.abs(cross) - apronHalf) / 0.85);
        const beyond = out - pavingEnd(cross);
        const dust = eased(1 - (beyond + 0.3 - 1.4 * patch - 0.72 * mottling) / 6.6);
        shade.lerp(grit, Math.max(worn, 0.62 * shoulder) * dust);
      }
      // Shade the understorey and leave a small bed of needles at each foot.
      let nearest = 11;
      for (const tree of shadeTrees) nearest = Math.min(nearest, (x - tree.x) ** 2 + (z - tree.z) ** 2);
      shade.lerp(mud, eased(1 - nearest / 2.2) * 0.57);
      if (y > 2 || y < -3) shade.lerp(rock, eased((Math.abs(y) - 2) / 5));
      if (y > 12) shade.lerp(snow, eased((y - 12 + patch * 4) / 6));
      shade.multiplyScalar((0.91 + patch * 0.14 + mottling * 0.18 - 0.13 * bank)
        * (1 - eased(1 - nearest / 10) * 0.43 - eased(1 - nearest) * 0.23));
      // Let the sunlit grass of the pass run up the bank in patches between the trees.
      const lip = eased(1 - (z - WAGON_END) / (3.3 + patch * 1.6));
      shade.lerp(turf, lip * eased((off - 2.3) / 1.4) * (0.83 + 0.13 * mottling));
      const k = at.length / 3;
      at.push(x, y, z);
      uv.push(x * 0.42 + sun * 0.18, z * 0.42 + patch * 0.08);
      rgb.push(shade.r, shade.g, shade.b);
      // The cut can cross a cell. Keep only its non-empty triangles.
      if (i && j) {
        if (x > rows[j][i - 1]) faces.push(k - n - 1, k - 1, k);
        if (rows[j - 1][i] > rows[j - 1][i - 1]) faces.push(k - n - 1, k, k - n);
      }
    }
  }
  const ground = new Mesh(sheet(at, uv, rgb, faces), m.earth);
  ground.name = 'Forest floor and highland road';
  ground.receiveShadow = true;
  group.add(ground);
  // Set each trunk and stone on the triangle actually drawn. Farther from
  // the road a three metre cell spans enough relief to leave a fir floating.
  // The walk grid samples over 90,000 points. Find the surrounding row and
  // column by upper bound, preserving the split row and collapsed sill cells.
  return (d: number, z: number) => {
    const x = roadCentre(z) + d;
    let j = 0, end = roadRows.length - 1;
    if (z < roadRows[0] || z >= roadRows[end]) return 0;
    while (end - j > 1) {
      const mid = (j + end) >>> 1;
      if (roadRows[mid] > z) end = mid;
      else j = mid;
    }
    const f = (z - roadRows[j]) / (roadRows[j + 1] - roadRows[j]);
    const a = rows[j], b = rows[j + 1];
    let i = 0;
    end = n - 1;
    if (x < (1 - f) * a[0] + f * b[0] || x >= (1 - f) * a[end] + f * b[end]) return 0;
    while (end - i > 1) {
      const mid = (i + end) >>> 1;
      if ((1 - f) * a[mid] + f * b[mid] > x) end = mid;
      else i = mid;
    }
    const k = j * n + i;
    const h = (point: number) => at[3 * point + 1];
    const dx = x - ((1 - f) * a[i] + f * b[i + 1]);
    const diagonal = (1 - f) * h(k) + f * h(k + n + 1);
    if (!dx) return diagonal;
    return diagonal + (dx > 0
      ? dx * (h(k + 1) - h(k)) / (a[i + 1] - a[i])
      : dx * (h(k + n + 1) - h(k + n)) / (b[i + 1] - b[i]));
  };
}

function sheet(at: number[], uv: number[], rgb: number[], faces: number[]): Geometry {
  const g = new Geometry();
  g.setAttribute('position', floats(at, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setAttribute('color', floats(rgb, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}
