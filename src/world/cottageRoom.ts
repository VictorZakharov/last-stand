// Five family workshops. Keep the passage between the entrance and the hearth clear in every plan.
import { LitMaterial, Mesh, Node, Vec3, type Material } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { HOUSES } from '../data/houses';
import { HOUSEHOLDS } from '../data/households';
import { foldedQuilt } from '../entities/models/bedtime';
import { bedLength, MATTRESS, quiltEnd } from './cottageBed';
import { cloth, pbrMaterialMaps } from '../core/textures';
import {
  barrel, begin, box, built, candle, CANDLE, chandelier, CHANDELIER_DROP, RIDGE_UNDER, drum, hearth, lantern,
  onWall, piece, rug, stool, writing, type Build, type Mats
} from './rooms';
import { beaker, bowl, pitcher, tallJug } from './potForms';
import { clayMaterial } from './pottery';
import { standing } from './solids';
import { cottageDetails } from './cottageHearth';

const dyes = {
  apiary: [0xbd862d, 0x364533, 0xf5d58e],
  dyehouse: [0x872c44, 0x254359, 0xe6b570],
  gardener: [0xc66a36, 0x496432, 0xe8c774],
  orchard: [0x496331, 0x85291a, 0xd6a846],
  pottery: [0x276264, 0x9e4324, 0xf3d5ab],
};
type Home = keyof typeof dyes;
const wool = (color: number) => new LitMaterial({ ...pbrMaterialMaps(cloth(), 2, 0.82), color, roughness: 0.94 });
function cushion(g: Node, m: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
  const pad = new Mesh(shapes.roundedBox(w, h, d, 3, Math.min(h, d, w) * 0.43), m);
  pad.position.set(x, y, z);
  g.add(pad);
  return pad;
}

function bed(g: Node, M: Mats, colours: Material[], small: boolean) {
  const length = bedLength(small);
  for (const side of [-1, 1]) {
    const end = side * length / 2;
    box(g, length, 0.19, 0.066, 0, 0.24, side * 0.48, M.oak);
    box(g, 0.065, side < 0 ? 0.67 : 0.31, 1, end, 0.28, 0, M.panel);
    for (const edge of [-0.48, 0.48]) {
      const h = side < 0 ? 1.04 : 0.7;
      box(g, 0.085, h, 0.085, end, 0, edge, M.timber);
      drum(g, 0.034, 0.067, 0.064, end, h, edge, M.brass);
    }
  }
  cushion(g, colours[2], 0, 0.46, 0, length - 0.07, 0.19, 0.94);
  cushion(g, colours[2], 0.32 - length / 2, 0.631, 0, 0.44, 0.17, 0.74).rotation.z = -0.12;
  // Bend the patchwork continuously around the mattress. Adjacent
  // strips share their edge profile so the binding follows every fold.
  for (let n = 0; n < 7; n++) {
    const w = (length - 0.62) / 7, x = (n + 0.5) * w + 0.56 - length / 2;
    const cloth = colours[[1, 2, 0, 0, 0, 2, 1][n]];
    const patch = shapes.box(w, 0.021, 1.63, 6, 1, 36);
    const pos = patch.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i), v = pos.getY(i), z = pos.getZ(i), across = Math.abs(z);
      const along = x + u, edge = Math.max(0, across - 0.423);
      const angle = Math.min(Math.PI / 2, edge / 0.1);
      const drop = Math.max(0, edge - Math.PI * 0.05);
      const fold = Math.sin(along * 29 + edge * 2.7) + 0.53 * Math.sin(along * 48 - z * 2);
      const lift = 0.003 * fold + 0.004 * Math.cos(Math.PI * u / w);
      const radius = 0.1 + v + lift + drop * (0.046 * fold + 0.052);
      const y = 0.496 + radius * Math.cos(angle) - drop * (1 - 0.052 * Math.cos(along * 21));
      const out = Math.min(across, 0.423) + radius * Math.sin(angle);
      pos.setXYZ(i, along, y, Math.sign(z) * out);
    }
    patch.computeVertexNormals();
    g.add(new Mesh(patch, cloth));
  }
}

function worktop(g: Node, M: Mats, w: number, d: number) {
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const x = (w / 2 - 0.09) * side, z = (d / 2 - 0.08) * end;
      box(g, 0.08, 0.79, 0.08, x, 0, z, M.timber);
      drum(g, 0.065, 0.049, 0.063, x, 0.53, z, M.oak);
    }
    box(g, w - 0.18, 0.086, 0.052, 0, 0.65, (d / 2 - 0.08) * side, M.oak);
  }
  box(g, w - 0.15, 0.044, d - 0.15, 0, 0.17, 0, M.panel);
  for (let i = -1; i <= 1; i++) box(g, w, 0.065, d / 3 - 0.003, 0, 0.77, i * d / 3, M.oak);
}

// The front wall has windows on both sides of the door. Use the solid
// panel just past each side curtain, clear of its brass finial.
function displayWall(id: Home, side: number, g: Node) {
  return onWall(g, id, side < 0 ? 'west' : 'east', side * (HOUSES[id].half[1] - 1.16));
}

function bedside(id: Home, wall: Node, M: Mats, colours: Material[], side: number) {
  if (id === 'dyehouse') {
    // Dyed swatches, each half a repeat further along in the pattern.
    drum(wall, 0.026, 0.026, 1.98, 0, 1.49, 0.16, M.oak).rotation.z = Math.PI / 2;
    for (let n = -3; n <= 3; n++) {
      const x = n * 0.249, low = 1.18 + Math.abs(n) * 0.09;
      cushion(wall, colours[(n + 3 + (side + 1)) % 3], x, (2.48 + low) / 2, 0.164, 0.233, 2.48 - low, 0.05);
      for (const y of [low + 0.065, low + 0.12, 2.33]) {
        box(wall, 0.234, 0.018, 0.012, x, y, 0.192, colours[(n + 4 + (side + 1)) % 3]);
      }
      for (let k = -2; k <= 2; k++) drum(wall, 0.007, 0.011, 0.102, x + 0.042 * k, low - 0.1, 0.165, M.paper, 6);
    }
  } else if (id === 'gardener') {
    // Bundles of herbs tied to a drying rail over each bed.
    drum(wall, 0.025, 0.025, 1.94, 0, 2.2, 0.14, M.oak).rotation.z = Math.PI / 2;
    for (const x of [-0.8, 0.8]) box(wall, 0.064, 0.14, 0.18, x, 2.06, 0.09, M.panel);
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.33, y = 2.1 - (i + 2) % 3 * 0.07;
      drum(wall, 0.009, 0.009, 2.23 - y, x, y, 0.14, M.leather, 6);
      for (let k = -2; k <= 2; k++) {
        const leaf = cushion(wall, colours[k === 0 && i % 2 ? 2 : 1], x + k * 0.041, y - 0.133,
          0.15 + (k % 2) * 0.025, 0.055, 0.32, 0.047);
        leaf.rotation.z = k * 0.24;
      }
      drum(wall, 0.046, 0.046, 0.044, x, y - 0.034, 0.145, M.oak);
    }
  } else if (id === 'apiary') {
    // Comb frames. Half the cells have been capped with pale wax.
    for (const s of [-1, 1]) {
      box(wall, 1.84, 0.052, 0.07, 0, 1.86 + s * 0.53, 0.109, M.oak);
      box(wall, 0.052, 1.04, 0.07, s * 0.88, 1.36, 0.109, M.oak);
    }
    for (let row = -2; row <= 2; row++) for (let col = -4; col <= 3; col++) {
      const x = 0.19 * (col + 0.25 + (row % 2 ? 0.5 : 0));
      const y = 1.89 + 0.167 * row;
      drum(wall, 0.108, 0.108, 0.039, x, y - 0.019, 0.107, colours[0], 6).rotation.x = Math.PI / 2;
      drum(wall, 0.089, 0.089, 0.015, x, y - 0.007, 0.128, (col + row + side) % 3 ? M.wax : M.leather, 6).rotation.x = Math.PI / 2;
    }
  } else if (id === 'orchard') {
    // Split crates used as drying trays, filled with rings of apple.
    for (const n of [-1, 0, 1]) {
      box(wall, 1.85, 0.041, 0.291, 0, 1.29 + 0.408 * (n + 1), 0.167, M.panel);
      for (let k = -4; k <= 4; k++) {
        const x = k * 0.185;
        for (let i = 0; i < 2 + (k + n + side + 8) % 4; i++) {
          drum(wall, 0.079, 0.081, 0.039, x, 1.335 + 0.408 * (n + 1) + i * 0.041, 0.19,
            (i + 1) % 3 ? colours[2] : colours[1], 12);
        }
      }
      box(wall, 1.86, 0.043, 0.029, 0, 1.39 + 0.408 * (n + 1), 0.305, M.oak);
    }
  } else {
    // Painted plates on the potters' rack.
    for (const row of [0, 1]) {
      const y = 1.34 + 0.55 * row;
      box(wall, 1.89, 0.041, 0.22, 0, y, 0.16, M.oak);
      for (const k of [-0.68, -0.22, 0.22, 0.68]) {
        for (const [r, z, m] of [[0.21, 0.13, colours[2]], [0.178, 0.15, colours[row]],
        [0.132, 0.17, colours[2]], [0.054, 0.19, colours[1 - row]]] as const) {
          drum(wall, r, r * 0.92, 0.023, k, y + 0.239, z, m, 28).rotation.x = 1.46;
        }
      }
      box(wall, 1.87, 0.018, 0.018, 0, y + 0.147, 0.25, M.brass);
    }
  }
}

function tools(id: Home, table: Node, { M, rng }: Build, colours: LitMaterial[], clay: LitMaterial) {
  const top = 0.835;
  if (id === 'dyehouse') {
    for (const x of [-0.63, 0.63]) box(table, 0.075, 1.16, 0.08, x, top, -0.17, M.timber);
    for (const y of [0.93, 1.38, 1.9]) {
      drum(table, 0.049, 0.049, 1.5, 0, y - 0.75, -0.17, M.oak).rotation.z = Math.PI / 2;
    }
    for (let n = 0; n < 41; n++) {
      const x = 0.025 * (n - 20);
      box(table, 0.009, 0.96, 0.009, x, 0.94, -0.131, colours[n % 5 ? 2 : 1]);
      box(table, 0.025, 0.41, 0.018, x, 0.94, -0.118, colours[Math.floor(n / 4) % 3]);
    }
    for (let n = 0; n < 4; n++) {
      const x = (n < 2 ? -1 : 1) * (0.75 + 0.17 * (n % 2));
      drum(table, 0.034, 0.034, 0.26, x, top, n < 2 ? 0.12 : -0.224, M.oak);
      drum(table, 0.067, 0.067, 0.19, x, top + 0.022, n < 2 ? 0.12 : -0.224, colours[n % 3]);
    }
  } else if (id === 'gardener') {
    // A seed tray, a row of pots and a hand fork on the potting bench.
    const tray = piece(table, 'seed tray');
    tray.position.set(-0.19, top, 0.04);
    box(tray, 0.99, 0.091, 0.56, 0, 0, 0, M.dark);
    for (const s of [-1, 1]) {
      box(tray, 1.05, 0.135, 0.03, 0, 0, s * 0.295, M.oak);
      box(tray, 0.03, 0.135, 0.56, s * 0.51, 0, 0, M.panel);
    }
    for (let row = -1; row <= 1; row++) for (let i = -2; i <= 2; i++) {
      const y = 0.129 + rng() * 0.035;
      for (const s of [-1, 1]) {
        cushion(tray, colours[1], i * 0.185 + s * 0.034, y, row * 0.17, 0.048, 0.15, 0.03).rotation.z = -s * 0.59;
      }
    }
    for (const z of [-0.19, 0.16]) {
      drum(table, 0.146, 0.098, 0.193, 0.66, top, z, clay);
      drum(table, 0.157, 0.157, 0.044, 0.66, top + 0.17, z, clay);
      drum(table, 0.139, 0.139, 0.006, 0.66, top + 0.214, z, M.dark);
    }
    drum(table, 0.03, 0.03, 0.32, -0.86, top - 0.13, 0.08, M.oak).rotation.x = Math.PI / 2;
    box(table, 0.164, 0.029, 0.04, -0.86, top + 0.015, -0.09, M.iron);
    for (const x of [-0.93, -0.86, -0.79]) box(table, 0.019, 0.016, 0.18, x, top, -0.19, M.iron);
  } else if (id === 'apiary') {
    for (const x of [-0.72, 0.72]) box(table, 0.044, 0.98, 0.044, x, top, -0.24, M.timber);
    box(table, 1.59, 0.042, 0.045, 0, 1.77, -0.24, M.oak);
    for (let n = 0; n < 10; n++) {
      const x = (n - 4.5) * 0.136, len = 0.21 + rng() * 0.2;
      drum(table, 0.005, 0.005, 0.16, x, 1.63, -0.24, M.dark, 5);
      drum(table, 0.025, 0.032, len, x, 1.64 - len, -0.24, M.wax);
    }
    for (let n = 0; n < 9; n++) drum(table, 0.042 + 0.026 * n, 0.079 + 0.026 * n,
      0.058, -0.72, top + (8 - n) * 0.056, 0, colours[0]);
    for (const x of [0.46, 0.69]) {
      drum(table, 0.083, 0.093, 0.186, x, top, -0.064, M.brass);
      drum(table, 0.087, 0.082, 0.033, x, top + 0.186, -0.064, M.oak);
    }
  } else if (id === 'orchard') {
    for (const x of [-0.38, 0.38]) box(table, 0.086, 1.17, 0.11, x, top, -0.08, M.timber);
    box(table, 1.04, 0.125, 0.14, 0, 1.84, -0.08, M.oak);
    // The screw, lid, lever and collecting cup move together in applePress.
    for (let n = 0; n < 18; n++) {
      const a = n * Math.PI / 9;
      box(table, 0.081, 0.43, 0.035, 0.265 * Math.sin(a), top, 0.265 * Math.cos(a) - 0.08, M.panel).rotation.y = a;
    }
    for (const y of [0.88, 1.18]) drum(table, 0.289, 0.289, 0.034, 0, y, -0.08, M.iron, 24);
    for (const side of [-1, 1]) {
      const fruit = new Mesh(bowl(rng), clay);
      const bowlZ = side > 0 ? -0.201 : 0.04;
      fruit.position.set(side * 0.75, top, bowlZ);
      table.add(fruit);
      for (let n = 0; n < 5; n++) {
        const x = side * 0.75 + Math.sin(n * 1.57) * (n < 4 ? 0.067 : 0);
        const z = bowlZ + Math.cos(n * 1.57) * (n < 4 ? 0.067 : 0), y = top + (n < 4 ? 0.105 : 0.17);
        cushion(table, colours[n % 2], x, y, z, 0.097, 0.09, 0.094);
        drum(table, 0.004, 0.005, 0.027, x, y + 0.04, z, M.timber, 5);
      }
    }
  } else {
    // The live turntable and its wet pot are one moving assembly. Only
    // the finished pieces on either side belong in the static room batch.
    for (const n of [-2, -1, 0, 1, 2]) {
      const pot = new Mesh([beaker, tallJug, pitcher, bowl, beaker][n + 2](rng), clay);
      pot.position.set(Math.sign(n) * (0.25 + Math.abs(n) * 0.32), top, n ? (n > 0 ? -0.193 : 0) : -0.31);
      table.add(pot);
    }
  }
}

/** Two separate beds leave both potters room to sit up before swinging
 * their feet into the aisle. Dry the greenware on ventilated wall racks. */
function quarters(id: Home, side: number, b: Build, colours: Material[], clay: LitMaterial) {
  const { g, M, obstacles, rng } = b;
  const [hx, hz] = HOUSES[id].half;
  const alcove = piece(g, 'quilted bed');
  alcove.position.set((hx - 1.43) * side, 0, hz - 0.83);
  alcove.rotation.y = side > 0 ? Math.PI : 0;
  const quilt = side > 0 ? colours : [colours[1], colours[0], colours[2]];
  if (id === 'pottery') {
    bed(alcove, M, quilt, false);
    if (side < 0) {
      const shelves = displayWall(id, side, g);
      shelves.name = 'drying shelves';
      for (const x of [-0.98, 0.98]) {
        box(shelves, 0.058, 1.24, 0.055, x, 1.284, 0.081, M.timber);
        for (const y of [1.55, 2.12]) {
          box(shelves, 0.045, 0.28, 0.045, x, y - 0.234, 0.201, M.oak).rotation.x = 0.81;
        }
      }
      for (const row of [0, 1]) {
        const y = 1.55 + row * 0.57;
        for (let i = 0; i < 4; i++) box(shelves, 2.035, 0.036, 0.082, 0, y - 0.036, 0.078 + i * 0.094, M.panel);
        box(shelves, 2.08, 0.049, 0.033, 0, y - 0.028, 0.412, M.oak);
        for (let n = -2; n <= 2; n++) {
          const pot = new Mesh((row ? bowl : pitcher)(rng), clay);
          pot.position.set(n * 0.36, y, 0.219);
          shelves.add(pot);
        }
      }
    } else {
      for (const x of [-0.61, 0, 0.61]) {
        cushion(alcove, M.leather, x, 0.116, 0, 0.51, 0.192, 0.65);
        box(alcove, 0.065, 0.199, 0.66, x, 0.016, 0, M.paper);
      }
    }
  } else {
    if (id === 'apiary') {
      alcove.position.set(side * (hx - 1.86), 0, hz - 1.28);
      alcove.rotation.y = Math.PI / 2;
      const chest = piece(g, 'wax chest');
      chest.position.set(side * (hx - 0.58), 0, hz - 0.65);
      box(chest, 0.85, 0.56, 0.82, 0, 0, 0, M.panel);
      box(chest, 0.89, 0.06, 0.87, 0, 0.56, 0, M.oak);
      for (const x of [-0.29, 0.29]) box(chest, 0.046, 0.61, 0.847, x, 0, 0, M.iron);
      box(chest, 0.085, 0.12, 0.031, 0, 0.466, -0.425, M.brass);
      for (let n = 0; n < 5; n++) drum(chest, 0.087, 0.088, 0.052, 0.17, 0.62 + n * 0.052, 0.04, M.wax, 6);
      standing(chest, g, obstacles);
    }
    if (id === 'orchard') {
      alcove.position.z = 0.83 - hz;
      // Summer fruit in slatted cases beside the door.
      const crate = piece(g, 'harvest');
      crate.position.set((hx - 1.49) * side, 0, hz - 0.94);
      for (const x of [-0.65, 0.65]) {
        for (const z of [-0.36, 0.36]) box(crate, 0.064, 0.62, 0.064, x, 0, z, M.oak);
        box(crate, 0.047, 0.48, 0.74, x, 0, 0, M.panel);
      }
      box(crate, 1.29, 0.06, 0.68, 0, 0.34, 0, M.oak);
      for (const z of [-0.38, 0.38]) for (let i = 0; i < 4; i++) {
        box(crate, 1.36, 0.106, 0.04, 0, i * 0.147, z, M.oak);
      }
      for (let row = -2; row <= 2; row++) for (let n = -4; n <= 4; n++) {
        const x = n * 0.133, z = row * 0.13, y = 0.51 + 0.08 * rng();
        cushion(crate, colours[rng() < 0.45 ? 0 : 1], x, y, z, 0.134, 0.146, 0.131);
        drum(crate, 0.005, 0.007, 0.031, x, y + 0.071, z, M.dark, 5);
      }
      barrel(crate, M, side * 0.997, 0, 0);
      standing(crate, g, obstacles);
    }
    bed(alcove, M, quilt, side > 0 && (id === 'dyehouse' || id === 'orchard'));
    if (id === 'dyehouse' && side < 0) {
      for (const x of [-1.05, 1.05]) for (const z of [-0.48, 0.48]) {
        box(alcove, 0.065, 1.58, 0.065, x, 0.59, z, M.oak);
      }
      cushion(alcove, colours[0], 0, 2.139, 0, 2.21, 0.066, 1.12);
      for (let i = 0; i < 13; i++) {
        const x = (i - 6) * 0.164, d = 0.1 + 0.22 * Math.pow(Math.abs(i - 6) / 6, 2);
        cushion(alcove, colours[i % 2 ? 0 : 1], x, 2.14 - d / 2, -0.529, 0.178, d, 0.065);
        drum(alcove, 0.018, 0.032, 0.06, x, 2.08 - d, -0.529, colours[2], 7);
      }
    }
  }
  const member = side > 0 ? 1 : 0;
  foldedQuilt(alcove, HOUSEHOLDS[id][member], quiltEnd(member === 1 && (id === 'dyehouse' || id === 'orchard')), MATTRESS);
  standing(alcove, g, obstacles);
}

// The hearth tiles use each household's mark. Draw the border and the little botanical
// studies into the glaze itself, so they survive the room worker and cost one plane.
function mantel(id: Home, { g, M, rng }: Build, colours: Material[]) {
  const back = onWall(g, id, 'back');
  const tile = writing(M, 640, 384, 1.34, 0.804, true);
  tile.write((c, w, h) => {
    const palette = dyes[id].map(n => '#' + n.toString(16).padStart(6, '0'));
    const ivory = '#ffe3a6';
    c.fillStyle = palette[1]; c.fillRect(0, 0, w, h);
    c.translate(320, 192);
    c.strokeStyle = ivory;
    for (const d of [6, 13, 43]) {
      c.lineWidth = d === 13 ? 6 : 2;
      c.strokeRect(d - 320, d - 192, 640 - d * 2, 384 - d * 2);
    }
    const oval = (x: number, y: number, a: number, b: number, turn: number, ink: string) => {
      c.fillStyle = ink; c.beginPath(); c.ellipse(x, y, a, b, turn, 0, 2 * Math.PI); c.fill();
    };
    for (const s of [-1, 1]) {
      for (let x = -280; x <= 280; x += 28) oval(x, s * 162, 9, 5, 0.56 * s, ivory);
      for (let y = -136; y <= 136; y += 24) oval(s * 290, y, 5, 8, 0.56 * s, ivory);
      c.lineWidth = 4;
      c.beginPath(); c.moveTo(s * 64, 129); c.quadraticCurveTo(s * 246, 98, s * 178, -116); c.stroke();
      for (let n = 0; n < 9; n++) {
        const t = n / 9, u = 1 - t;
        const x = s * (64 * u * u + 492 * u * t + 178 * t * t);
        const y = 129 * u * u + 196 * u * t - 116 * t * t;
        oval(x + s * 21, y - 6, 29, 9, -s * 0.52, palette[2]);
        oval(x - s * 14, y - 12, 21, 7, s * 0.91, ivory);
        if (n % 3 === 0) oval(x + s * 43, y + 11, 12, 12, 0, palette[0]);
      }
    }
    if (id === 'orchard') {
      for (const s of [-1, 1]) oval(s * 30, 14, 62, 81, s * 0.22, '#d46232');
      oval(-44, -15, 26, 8, -1, ivory);
      oval(37, -84, 45, 15, -0.55, '#acbf69');
      oval(-7, -83, 6, 45, -0.17, '#e69e59');
    } else if (id === 'apiary') {
      for (const s of [-1, 1]) for (const n of [-1, 1]) oval(64 * s, 27 * n, 56, 27, s * n * 0.48, ivory);
      oval(0, 0, 43, 99, 0, '#5b331c');
      for (const y of [-19, 14, 46]) oval(0, y, 42 - Math.abs(y) * 0.08, 11, 0, '#f7b137');
    } else if (id === 'gardener') {
      oval(0, 12, 6, 98, 0, ivory);
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        oval(s * 44, 54 - 50 * i, 56, 18, -s * 0.49, i === 1 ? ivory : palette[2]);
      }
      oval(0, -84, 17, 31, 0, palette[0]);
    } else if (id === 'pottery') {
      oval(76, 0, 46, 60, 0.45, ivory); oval(76, 0, 31, 44, 0.45, palette[1]);
      oval(0, 26, 86, 84, 0, '#6cb1a0'); c.fillStyle = '#6cb1a0'; c.fillRect(-39, -91, 78, 100);
      for (const y of [-88, 98, 13, 46]) oval(0, y, y > 0 && y < 50 ? 86 : 57, 7, 0, ivory);
      for (let n = -3; n <= 3; n++) oval(n * 21, 30, 8, 8, 0, palette[1]);
    } else {
      for (let n = 0; n < 12; n++) {
        c.rotate(Math.PI / 6);
        oval(0, -63, 19, 53, 0, n % 2 ? ivory : palette[0]);
        oval(0, -63, 4, 42, 0, palette[1]);
      }
      oval(0, 0, 31, 31, 0, palette[2]);
    }
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = rng() < 0.5 ? '#32100224' : '#ffedc625';
      c.fillRect(rng() * w - 320, rng() * h - 192, 2, 2);
    }
  });
  // The family's small glazed crest hangs over the doorway. Keep the full
  // landscape or wax frames on the opposite wall, above the fire.
  const panel = piece(onWall(g, id, 'front'), 'family crest');
  panel.position.set(0, 1.42, -0.19);
  panel.scale.setScalar(0.57);
  tile.mesh.position.set(0, 2.15, 0.661);
  panel.add(tile.mesh);
  box(panel, 1.48, 0.947, 0.022, 0, 1.68, 0.644, M.oak);
  for (const s of [-1, 1]) {
    box(panel, 0.033, 0.89, 0.014, s * 0.698, 1.705, 0.657, M.brass);
    box(panel, 1.442, 0.032, 0.014, 0, 2.13 + s * 0.448, 0.657, M.brass);
    for (let k = 0; k < 4; k++) {
      const x = s * (0.93 - 0.093 * k), h = 0.068 + rng() * 0.19;
      drum(back, 0.038, 0.046, h, x, 1.45, 0.819, k === 0 ? M.brass : M.wax);
      drum(back, 0.003, 0.005, 0.019, x, 1.45 + h, 0.819, M.dark, 6);
    }
    for (const y of [0.11, 0.38, 0.65, 0.92]) {
      box(back, 0.335, 0.229, 0.043, s * 0.81, y, 0.76, colours[1]);
      box(back, 0.133, 0.133, 0.013, s * 0.81, y + 0.044, 0.791, colours[2]).rotation.z = 0.785;
    }
  }
}

// A pair of herb pots below the window, clear of the tied curtains.
function windowHerbs(side: Node, b: Build, colours: Material[], id: Home) {
  const { M, rng } = b;
  const muted = new LitMaterial({ color: id === 'orchard' ? 0x728848 : 0x406e43, roughness: 0.88 });
  const bright = new LitMaterial({ color: 0x93a64d, roughness: 0.9 });
  for (const s of [-1, 1]) {
    const x = s * 0.318;
    box(side, 0.25, 0.043, 0.248, x, 1.129, 0.142, M.oak);
    drum(side, 0.093, 0.068, 0.129, x, 1.172, 0.144, colours[1]);
    drum(side, 0.103, 0.104, 0.028, x, 1.283, 0.144, colours[2]);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4;
      const p = new Mesh(shapes.sphere(1, 7, 6).scale(0.028, 0.093 + rng() * 0.064, 0.01), i % 3 ? muted : bright);
      p.position.set(x + 0.046 * Math.sin(a), 1.36 + rng() * 0.051, 0.159 + 0.048 * Math.cos(a));
      p.rotation.set(0.51 + rng() * 0.79, a, 0, 'YXZ');
      side.add(p);
    }
  }
}

/** Sleeping quarters, a hearth, places for the family at the fire and a workshop belonging to this household. */
export function* cottageRoom(id: Home, group: Node) {
  const { half: [hx, hz], high, cottage } = HOUSES[id];
  const seed = 670 + cottage!;
  const b = begin(id, group, seed);
  const { g, M, rng, obstacles } = b;
  const colours = dyes[id].map(wool), clay = clayMaterial();
  const handed = id === 'apiary' || id === 'pottery' ? 1 : -1;
  M.floor.color.setHex(id === 'apiary' ? 0x947964 : id === 'orchard' ? 0x826851 : 0x8d776d);
  const yarn = dyes[id].map(c => '#' + c.toString(16).padStart(6, '0'));
  if (id === 'pottery') {
    for (const x of [-1.84, 1.84]) rug(g, M, x, 0.34, 1.75, 3.51, yarn, seed);
  } else if (id === 'apiary') rug(g, M, 0, 0.66, 2.67, 4.99, yarn, seed);
  else if (id === 'orchard') rug(g, M, 0, 0.16, 5.9, 2.16, yarn, seed);
  else rug(g, M, 0, 0.25, hx * 1.02, hz * 1.08, yarn, seed);
  hearth(g, M, new Vec3(0, 0, -hz), 0, high, b.updaters, obstacles);
  mantel(id, b, colours);
  M.plaster.color.setHex({ apiary: 0xf1d096, dyehouse: 0xeab6a1, gardener: 0xd6cea3, orchard: 0xd7dfad, pottery: 0xc6d8cf }[id]);
  cottageDetails(id, g, M, colours);
  chandelier(g, M, 0, high - CHANDELIER_DROP, 0, high - RIDGE_UNDER);
  yield;
  for (const side of [-1, 1]) {
    quarters(id, side, b, colours, clay);
    if (id !== 'pottery' || side > 0) bedside(id, displayWall(id, side, g), M, colours, side);
    const wall = onWall(g, id, side < 0 ? 'west' : 'east');
    windowHerbs(wall, b, colours, id);
    lantern(wall, M, -side * 1.41, 2.12, 0, 0, 1);
    lantern(onWall(g, id, 'front'), M, side * 1.29, 2.12, 0, 0, 1);
    const cupboard = onWall(g, id, 'back', side * (hx - 1.4));
    cupboard.name = 'pantry';
    box(cupboard, 2.08, 0.084, 0.54, 0, 2.15, 0.284, M.timber);
    box(cupboard, 2.04, 0.035, 0.51, 0, 2.107, 0.286, M.oak);
    for (const u of [-1, 1]) {
      box(cupboard, 0.072, 0.67, 0.068, 0.813 * u, 2.17, 0.068, M.timber).rotation.z = -0.7 * u;
      for (let k = 0; k < 3; k++) {
        const x = (0.84 - k * 0.217) * u;
        drum(cupboard, 0.09, 0.071, 0.135, x, 2.234, 0.307, colours[(k + 1) % 3]);
        drum(cupboard, 0.093, 0.09, 0.031, x, 2.37, 0.307, M.brass);
        drum(cupboard, 0.036, 0.021, 0.039, x, 2.4, 0.307, M.oak);
      }
    }
    const first = id === 'orchard' ? 2 : 0;
    for (const x of [-0.93, 0.93]) box(cupboard, 0.075, 2.15 - first * 0.68, 0.42, x, first * 0.68, 0.29, M.oak);
    // The orchard shelves hang over beds. The standing dressers have drawers below their bottom shelf.
    if (!first) {
      box(cupboard, 1.78, 0.408, 0.36, 0, 0.039, 0.27, M.panel);
      const drawers = id === 'gardener' ? 5 : id === 'dyehouse' ? 3 : 2;
      const width = 1.76 / drawers;
      for (let i = 0; i < drawers; i++) {
        const x = (i - (drawers - 1) / 2) * width;
        box(cupboard, width - 0.018, 0.344, 0.039, x, 0.071, 0.469, M.oak);
        box(cupboard, width - 0.081, 0.253, 0.014, x, 0.116, 0.493, M.panel);
        drum(cupboard, 0.034, 0.021, 0.052, x, 0.222, 0.525, M.brass, 8).rotation.x = Math.PI / 2;
      }
    }
    for (let row = first; row < 4; row++) {
      const y = 0.51 + row * 0.54;
      box(cupboard, 1.88, 0.063, 0.42, 0, y - 0.063, 0.29, M.panel);
      for (let n = -2; n <= 2; n++) {
        const x = n * 0.35;
        if (!n && row === 2) {
          candle(cupboard, M, 0, y, 0.34, 0.24, CANDLE);
        } else if (row < 3 && id === 'dyehouse' && side === handed) {
          for (let k = 0; k < 3; k++) cushion(cupboard, colours[(k + row + n + 3) % 3], x, y + 0.054 + 0.1 * k,
            0.29, 0.315, 0.105, 0.37).rotation.y = rng() * 0.14;
        } else if (id === 'gardener' && side !== handed && row === 3) {
          // Linnet starts herbs in clay pots on the high shelf.
          drum(cupboard, 0.123, 0.082, 0.16, x, y, 0.28, clay);
          drum(cupboard, 0.133, 0.133, 0.035, x, y + 0.13, 0.28, clay);
          drum(cupboard, 0.116, 0.116, 0.008, x, y + 0.16, 0.28, M.dark);
          for (let k = 0; k < 7; k++) {
            const a = k * 2.4 + n, r = k < 4 ? 0.074 : 0.037;
            const leaf = cushion(cupboard, colours[1], x + r * Math.cos(a), y + (k < 4 ? 0.22 : 0.26),
              0.28 + r * Math.sin(a), 0.056, 0.21, 0.031);
            leaf.rotation.set(0, -a, k < 4 ? -0.94 : -0.38, 'YXZ');
          }
        } else if (id === 'apiary' && side === handed) {
          drum(cupboard, 0.105, 0.094, 0.195, x, y, 0.28, M.brass);
          drum(cupboard, 0.113, 0.111, 0.037, x, y + 0.195, 0.28, M.panel);
          box(cupboard, 0.097, 0.065, 0.007, x, y + 0.07, 0.38, M.paper);
        } else if (id === 'orchard' && row < 3) {
          for (let k = -1; k <= 1; k++) {
            const px = x + 0.11 * k, z = 0.31 + 0.057 * Math.cos(k + n);
            cushion(cupboard, colours[(row + n + k + 3) % 3], px, y + 0.057, z, 0.114, 0.113, 0.114);
            drum(cupboard, 0.005, 0.006, 0.028, px, y + 0.113, z, M.dark, 5);
          }
          if (!n) box(cupboard, 1.85, 0.052, 0.029, 0, y + 0.032, 0.48, M.panel);
        } else {
          const pot = new Mesh([beaker, bowl, tallJug, pitcher][Math.floor(rng() * 4)](rng),
            id === 'pottery' ? colours[(row + n + 3) % 3] : clay);
          pot.position.set(x, y, 0.29);
          pot.rotation.y = rng() * 4;
          cupboard.add(pot);
        }
      }
    }
    standing(cupboard, g, obstacles);
    const seat = stool(g, M, side * 1.56, -1.54, 0.49);
    standing(seat.group, g, obstacles, { one: true });
    yield;
  }
  const bench = piece(g, 'workbench');
  bench.position.set(handed * (hx - 0.55), 0, 0);
  bench.rotation.y = -handed * Math.PI / 2;
  worktop(bench, M, 2.16, 0.85);
  tools(id, bench, b, colours, clay);
  standing(bench, g, obstacles);
  yield;
  const kitchen = piece(g, 'supper table');
  kitchen.position.set(-handed * (hx - 0.69), 0, 0);
  kitchen.rotation.y = handed * Math.PI / 2;
  worktop(kitchen, M, 1.85, 0.95);
  candle(bench, M, -0.93, 0.835, -0.308, 0.29, CANDLE);
  for (const s of [-1, 1]) {
    candle(kitchen, M, s * 0.78, 0.835, -0.31, 0.2, s > 0 ? CANDLE : undefined);
    for (const [z, form] of [[0.2, bowl], [-0.24, beaker]] as const) {
      const pot = new Mesh(form(rng), clay);
      pot.position.set(s * 0.44, 0.835, z);
      kitchen.add(pot);
    }
  }
  const jug = new Mesh(pitcher(rng), clay);
  jug.position.set(0, 0.835, -0.14);
  kitchen.add(jug);
  // The stirring spoon follows the inside of this bowl.
  drum(kitchen, 0.154, 0.093, 0.117, 0.07, 0.835, 0.278, clay, 24);
  drum(kitchen, 0.139, 0.139, 0.006, 0.07, 0.952, 0.278, colours[0], 24);
  standing(kitchen, g, obstacles);
  const keg = piece(g, 'stores');
  barrel(keg, M, -handed * (hx - 0.53), 0, -1.59);
  standing(keg, g, obstacles, { one: true });
  return built(id, b, {}, undefined);
}
