// What the castle eats, stood on its tables and hung from its joists: loaves, cheeses, apples, greens, hams, onions, and
// the crocks they're kept in.
import { valueNoise3 } from '../../core/patterns';
import { Attribute, Color, Node, Vec2, Vec3, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { Laid } from './eased';
import { board, fine, framed, type Paint } from './joinery';
import { add, drum, pole } from './kit';
import type { CastleMats } from './mats';
import { bent, BOWL, vessel, type Profile } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** a crust's colours: under it, over it, at a slash's lip, and in the slash */
const PALE = new Color(0xc79a5c), BAKED = new Color(0x9a5925), BURNT = new Color(0x6b3a17), CRUMB = new Color(0xe6cb95);
/** how far `at` is between two edges, eased */
const smoothstep = (from: number, to: number, at: number): number => {
  const share = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return share * share * (3 - 2 * share);
};

/** A loaf standing on y, slashed across its crust. */
export function loaf(node: Node, mats: CastleMats, x: number, y: number, z: number, turn = 0, size = 1): void {
  const one = framed(node, x, y, z, turn);
  one.scale.set(size, size, size);
  const [long, high, wide] = [0.174, 0.074, 0.103];
  const crust = shapes.sphere(1, 34, 18);
  const { position } = crust.attributes;
  const tints: number[] = [];
  const seed = Math.floor(Math.abs(x * 71 + z * 131)) % 97;
  for (let k = 0; k < position.count; k++) {
    const [px, py, pz] = [position.getX(k), position.getY(k), position.getZ(k)];
    // (three slashes across its top, a little aslant: each opened by the oven, its lip caught dark)
    const along = px - pz * 0.24;
    const off = Math.min(...[-0.5, 0, 0.5].map((cut) => Math.abs(along - cut)));
    const top = smoothstep(0.25, 0.7, py) * (1 - smoothstep(0.62, 0.85, Math.abs(pz)));
    const open = top * (1 - smoothstep(0.05, 0.15, off));
    const lip = top * Math.max(0, 1 - Math.abs(off - 0.17) / 0.07);
    const lumps = 1 + (valueNoise3(px * 2.4, py * 2.4, pz * 2.4, seed) - 0.5) * 0.09;
    // (flat where it sat, and squarer than an egg)
    const up = Math.max(-0.72, py) * (1 - open * 0.2 + lip * 0.08);
    position.setXYZ(k, px * lumps * long * (1 - 0.06 * py * py), (up + 0.72) * high * lumps, pz * lumps * wide * (1 + 0.1 * (1 - Math.abs(py))));
    const baked = smoothstep(-0.5, 0.75, py) * (0.75 + 0.5 * valueNoise3(px * 6, py * 6, pz * 6, seed + 5));
    const tint = PALE.clone().lerp(BAKED, Math.min(1, baked)).lerp(BURNT, lip * 0.55).lerp(CRUMB, open * 0.9);
    tints.push(tint.r, tint.g, tint.b);
  }
  crust.computeVertexNormals();
  crust.setAttribute('color', new Attribute(new Float32Array(tints), 3));
  add(one, crust, mats.crust);
}

/** A pie in its dish on y, its lid crimped round its edge, three pastry leaves about the hole its steam came by. */
export function pie(node: Node, mats: CastleMats, x: number, y: number, z: number, r: number, seed: number): void {
  const one = framed(node, x, y, z, seed * 1.3);
  vessel(one, [[0, 0], [r * 0.76, 0], [r * 0.98, r * 0.42], [r * 1.04, r * 0.44], [r * 0.9, r * 0.36]], 0, 0, 0, seed % 2 ? mats.clay : mats.pewter, 22);
  const lid: Profile = [[r * 0.94, 0.36], [r * 1.0, 0.44], [r * 0.95, 0.53], [r * 0.84, 0.5], [r * 0.6, 0.64], [r * 0.3, 0.72], [r * 0.09, 0.72], [r * 0.06, 0.6]]
    .map(([out, up]) => [out, up * r] as const);
  const crust = shapes.lathe(lid.map(([out, up]) => new Vec2(out, up)), 44);
  const { position } = crust.attributes;
  for (let k = 0; k < position.count; k++) {
    const [px, py, pz] = [position.getX(k), position.getY(k), position.getZ(k)];
    const out = Math.hypot(px, pz) / r;
    if (out > 0.8) position.setY(k, py + Math.cos(Math.atan2(pz, px) * 22) * r * 0.035 * Math.min(1, (out - 0.8) * 8));
  }
  crust.computeVertexNormals();
  add(one, crust, mats.bread);
  fine(add(one, shapes.circle(r * 0.08, 10).rotateX(-Math.PI / 2), mats.dark, 0, r * 0.62, 0));
  for (let k = 0; k < 3; k++) {
    const leaf = framed(one, 0, r * 0.7, 0, (TAU * k) / 3);
    fine(add(leaf, shapes.sphere(r * 0.16, 9, 5), mats.crumb, 0, 0, r * 0.27)).scale.set(0.62, 0.22, 1.2);
    fine(add(leaf, shapes.box(r * 0.02, r * 0.02, r * 0.3), mats.bread, 0, r * 0.03, r * 0.27));
  }
}

/** A round of cheese on y, `cut` with a wedge out of it. */
export function cheese(node: Node, mats: CastleMats, r: number, high: number, x: number, y: number, z: number, cut = 0): void {
  const one = framed(node, x, y, z);
  const [begin, arc] = [cut * 0.5, TAU - cut];
  const rind: Profile = [[0, 0], [r * 0.93, 0], [r, high * 0.16], [r, high * 0.84], [r * 0.93, high], [0, high]];
  const made = shapes.lathe(rind.map(([out, up]) => new Vec2(out, up)), 22, begin, arc);
  add(one, made, mats.cheese);
  if (!cut) return;
  for (const angle of [begin, begin + arc]) {
    const face = fine(add(one, shapes.plane(r * 0.98, high * 0.98).translate(r * 0.49, high / 2, 0), mats.crumb));
    face.rotation.y = angle - Math.PI / 2;
  }
}

/** An apple or a round of anything on y, a stalk to it. */
export function apple(node: Node, mats: CastleMats, x: number, y: number, z: number, material: Paint, r = 0.042): void {
  const flesh: Profile = [[0, 0.1], [0.35, 0], [0.8, 0.26], [1, 0.85], [0.92, 1.4], [0.5, 1.72], [0.12, 1.56], [0, 1.5]];
  vessel(node, flesh.map(([out, up]) => [out * r, up * r] as const), x, y, z, material, 9);
  fine(add(node, shapes.cylinder(0.003, 0.002, r * 0.7, 4), mats.timber, x, y + r * 1.8, z)).rotation.z = 0.3;
}

/** A bowl heaped with apples. */
export function fruitBowl(node: Node, mats: CastleMats, x: number, y: number, z: number, material: Paint = mats.pewter): void {
  vessel(node, BOWL, x, y, z, material, 20);
  for (let k = 0; k < 9; k++) {
    const [angle, r] = [k * 2.4, k < 6 ? 0.092 : 0.036];
    apple(node, mats, x + Math.cos(angle) * r, y + (k < 6 ? 0.05 : 0.105), z + Math.sin(angle) * r, k % 3 ? mats.red : mats.leaf);
  }
}

/** A cabbage on y: a tight pale heart in three rounds of leaves, each lying back further, veined and crimped at its edge. */
export function cabbage(node: Node, mats: CastleMats, x: number, y: number, z: number, r = 0.09): void {
  const one = framed(node, x, y + r * 0.72, z, (x * 13 + z * 7) % TAU);
  fine(add(one, shapes.sphere(r * 0.6, 9, 7), mats.leaf, 0, r * 0.06, 0));
  const laid = new Laid();
  for (const [count, lean, size, turned] of [[4, -0.42, 0.76, 0.3], [4, 0.25, 0.92, 0], [5, 0.62, 1.12, 0.5], [6, 1.08, 1.2, 0.2]]) {
    for (let k = 0; k < count; k++) {
      const angle = ((k + turned) / count) * TAU;
      const [across, up] = [4, 4];
      let before: number[] = [];
      for (let row = 0; row <= up; row++) {
        const share = row / up;
        // (up round the heart, then lying back at its rim)
        const rise = -0.72 + share * (1.5 - lean * 0.55), out = 0.3 + 0.56 * Math.sin(share * 2) * size + share ** 3 * lean * 0.7;
        const half = 0.72 * Math.sin((0.22 + share * 0.66) * Math.PI) ** 0.7;
        const line = Array.from({ length: across + 1 }, (_, n) => {
          const side = (n / across) * 2 - 1;
          const round = angle + side * half;
          const crimp = share * 0.07 * Math.sin(n * 3.1 + k * 2 + row);
          const at = r * (out - side * side * 0.06 + crimp);
          return laid.corner(new Vec3(Math.sin(round) * at, r * (rise + crimp * 0.6), Math.cos(round) * at), new Vec3(Math.sin(round), 0.3, Math.cos(round)),
            n * 0.2, share);
        });
        if (before.length) for (let n = 1; n <= across; n++) laid.quad(before[n - 1], before[n], line[n], line[n - 1], new Vec3(Math.sin(angle), 0.3, Math.cos(angle)));
        before = line;
      }
    }
  }
  const made = laid.geometry();
  made.computeVertexNormals();
  add(one, made, mats.cabbage);
}

/** A ham hung by a cord from (x, y, z), `long` of cord. */
export function ham(node: Node, mats: CastleMats, x: number, y: number, z: number, long = 0.2): void {
  pole(node, V(x, y, z), V(x, y - long, z), 0.006, mats.sack, 5);
  const joint = framed(node, x, y - long, z, x * 7);
  add(joint, hamShape(), mats.ham);
  // (the shank's bone out of its end, and the net it's hung in)
  fine(pole(joint, V(0, -0.02, 0), V(0, 0.03, 0), 0.013, mats.page, 7));
  fine(add(joint, shapes.sphere(0.019, 8, 6), mats.page, 0, 0.034, 0));
  for (const [down, r] of [[0.1, 0.052], [0.2, 0.108]]) fine(add(joint, shapes.torus(r, 0.0035, 4, 16).rotateX(Math.PI / 2), mats.sack, 0, -down, 0)).scale.z = 0.8;
  for (const side of [-1, 1]) {
    const cord = HAM.map(([r, up]) => V(side * (r + 0.003), up, 0)).filter(({ y: up }) => up < -0.03 && up > -0.4);
    fine(bent(joint, [V(0, 0.0, 0), ...cord], 0.0035, mats.sack, 12, 4));
  }
}

/** a ham's outline from its shank down to where it was cut off (m), and how the cut slopes across it */
const HAM: Profile = [[0.024, 0.012], [0.03, -0.03], [0.036, -0.07], [0.052, -0.11], [0.082, -0.16], [0.112, -0.215], [0.134, -0.28], [0.141, -0.34],
  [0.134, -0.395], [0.122, -0.42]];
const HAM_CUT = 0.55;
let hamMade: ReturnType<typeof shapes.lathe> | null = null;

/** A ham: skin smoked brown from its shank down, cut off slantwise at the hip, where its rim of fat, its flesh and its bone show. */
function hamShape(): ReturnType<typeof shapes.lathe> {
  if (hamMade) return hamMade.clone();
  const sides = 18;
  const face: Profile = [[0.121, -0.421], [0.108, -0.422], [0.105, -0.422], [0.05, -0.422], [0.022, -0.422], [0.02, -0.422], [0, -0.422]];
  const inks = { shank: new Color(0x4c2a16), skin: new Color(0x94592b), rind: new Color(0xb47a3c), fat: new Color(0xd9bd93), flesh: new Color(0x8c3b30),
    bone: new Color(0xd6c6a2) };
  const made = shapes.lathe([...HAM, ...face].reverse().map(([r, up]) => new Vec2(r, up)), sides);
  const { position } = made.attributes;
  const colours = new Float32Array(position.count * 3);
  const ink = new Color();
  for (let k = 0; k < position.count; k++) {
    const [px, py, pz] = [position.getX(k), position.getY(k), position.getZ(k)];
    const out = Math.hypot(px, pz);
    const cut = py < -0.4205;
    // (its fuller side, and the slope it's cut on)
    const full = 1 + 0.16 * Math.max(0, pz / 0.14) * Math.sin(Math.PI * Math.min(1, -py / 0.42));
    const low = Math.max(0, (-py - 0.2) / 0.22);
    position.setXYZ(k, px, py + pz * HAM_CUT * low * low, pz * 0.8 * full);
    if (!cut) ink.copy(inks.shank).lerp(inks.skin, Math.min(1, -py / 0.16)).lerp(inks.rind, 0.6 * low * (0.5 + 0.5 * Math.sin(px * 40 + py * 23)));
    else if (out > 0.106) ink.copy(inks.fat);
    else ink.copy(out > 0.021 ? inks.flesh : inks.bone);
    ink.toArray(colours, k * 3);
  }
  made.setAttribute('color', new Attribute(colours, 3));
  made.computeVertexNormals();
  hamMade = made;
  return made.clone();
}

/** Onions plaited on a cord hung from (x, y, z), `count` of them. */
export function onions(node: Node, mats: CastleMats, x: number, y: number, z: number, count: number, material: Paint = mats.bread): void {
  pole(node, V(x, y, z), V(x, y - 0.12 - count * 0.052, z), 0.012, mats.straw, 5);
  const bulb: Profile = [[0, -0.045], [0.026, -0.038], [0.042, -0.014], [0.036, 0.014], [0.012, 0.034], [0.005, 0.056], [0, 0.058]];
  for (let k = 0; k < count; k++) {
    const angle = k * 2.1;
    const one = vessel(node, bulb, x + Math.cos(angle) * 0.036, y - 0.14 - k * 0.052, z + Math.sin(angle) * 0.036, material, 8);
    one.rotation.set(Math.sin(angle) * -0.7, 0, Math.cos(angle) * 0.7);
    fine(one);
  }
}

/** Herbs in a bunch tied and hung from (x, y, z), their heads down. */
export function herbs(node: Node, mats: CastleMats, x: number, y: number, z: number, dried: Material = mats.leaf): void {
  pole(node, V(x, y, z), V(x, y - 0.2, z), 0.006, mats.sack, 5);
  drum(node, 0.024, 0.03, 0.045, x, y - 0.24, z, mats.sack, 8);
  const blade = shapes.sphere(1, 5, 3);
  for (let sprig = 0; sprig < 11; sprig++) {
    const angle = sprig * 2.39996, wide = 0.035 + 0.045 * ((sprig * 0.618) % 1);
    const [dx, dz] = [Math.sin(angle) * wide, Math.cos(angle) * wide];
    const long = 0.3 + 0.1 * ((sprig * 0.37) % 1);
    fine(pole(node, V(x + dx * 0.15, y - 0.16, z + dz * 0.15), V(x + dx, y - 0.2 - long, z + dz), 0.004, mats.straw, 4));
    // (leaves up its lower half, lying along it, narrow and close)
    for (let k = 0; k < 5; k++) {
      const share = 0.4 + k * 0.14, side = k % 2 ? 1 : -1;
      const leaf = fine(add(node, blade, dried, x + dx * share + side * Math.cos(angle) * 0.012, y - 0.2 - share * long,
        z + dz * share - side * Math.sin(angle) * 0.012));
      leaf.scale.set(0.011, 0.034, 0.006);
      leaf.rotation.set(0, angle, side * 0.42);
    }
  }
}

/** A crock on y, `r` across its shoulder and `high`, its mouth lidded or tied down under a cloth. */
export function crock(node: Node, mats: CastleMats, x: number, y: number, z: number, r: number, high: number, material: Paint,
  top: 'lid' | 'cloth' | 'open' = 'open'): void {
  const side: Profile = [[0, 0], [r * 0.7, 0], [r * 0.74, high * 0.03], [r * 0.95, high * 0.4], [r, high * 0.62], [r * 0.9, high * 0.82],
    [r * 0.68, high * 0.9], [r * 0.72, high],
    [r * 0.62, high], [r * 0.58, high * 0.86], [0, high * 0.7]];
  vessel(node, side, x, y, z, material, 13);
  fine(add(node, shapes.torus(r * 0.985, r * 0.03, 4, 14).rotateX(Math.PI / 2), material, x, y + high * 0.7, z));
  if (top === 'lid') {
    const lid: Profile = [[r * 0.8, 0], [r * 0.8, high * 0.03], [r * 0.4, high * 0.1], [r * 0.14, high * 0.12], [r * 0.12, high * 0.16],
      [r * 0.2, high * 0.21], [0, high * 0.25]];
    fine(vessel(node, lid, x, y + high * 0.99, z, material, 13));
  } else if (top === 'cloth') {
    const cover: Profile = [[r * 0.98, -high * 0.14], [r * 0.76, -high * 0.05], [r * 0.76, high * 0.005], [r * 0.4, high * 0.03], [0, high * 0.03]];
    fine(vessel(node, cover, x, y + high, z, mats.canvas, 13));
    fine(add(node, shapes.torus(r * 0.77, 0.005, 4, 14).rotateX(Math.PI / 2), mats.madder, x, y + high * 0.94, z));
  }
}

/** A pan hung from a hook at (x, y) on a wall's rail, its dish `r` across, its face out. */
export function pan(node: Node, mats: CastleMats, x: number, y: number, z: number, r: number, material: Paint): void {
  bent(node, [V(x, y, z - 0.02), V(x, y - 0.012, z + 0.022), V(x, y + 0.02, z + 0.034)], 0.005, mats.iron, 6, 5);
  fine(add(node, shapes.torus(0.018, 0.005, 4, 10), mats.iron, x, y - 0.016, z + 0.014));
  board(node, 0.026, 0.22, 0.01, x, y - 0.25, z + 0.012, mats.iron);
  const dish: Profile = [[0, 0], [r * 0.82, 0], [r * 0.9, 0.008], [r, 0.062], [r + 0.006, 0.066], [r - 0.004, 0.064], [r * 0.86, 0.014], [0, 0.012]];
  vessel(node, dish, x, y - 0.25 - r, z, material, 20).rotation.x = Math.PI / 2;
}
