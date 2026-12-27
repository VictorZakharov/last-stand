// The Music Box (data/decor.ts): a cylinder music box as the old makers built them, a rosewood case on a moulded plinth,
// its lid inlaid with a maple oval outside and swung open on its hinges to show a lyre inlaid in brass on a maple panel
// inside; in the case, on green velvet, the movement on its bedplate: the pinned brass cylinder between its two cocks,
// the spring's barrel at one end and the governor's little fan at the other, the steel comb before it, its teeth
// stepping down in length, and a butterfly winding key at the case's side. Its brass satin, as the fine work's.
// (a grey mirror in the lid read as a blank screen and the polished drum bloomed into a bar of light by the hearth:
// from play, Kenneth's "needs improving")
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, line, part, slab } from '../decorKit';
import { satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

/** the case's breadth, depth and height over its plinth (m), its walls' thickness, the plinth's height, the lid's
 *  thickness, and how far down from the case's top the velvet floor lies */
const BOX = { w: 0.23, d: 0.15, high: 0.066, wall: 0.009, plinth: 0.01, lid: 0.02, well: 0.03 };
/** how far the lid stands open (rad back past upright: its inside to the room, a little up) */
const OPEN = 1.78;
/** the cylinder: its radius and length (m); the comb's teeth: how many, each one's width */
const DRUM = { r: 0.0145, long: 0.13 };
const TEETH = { count: 34, wide: 0.0026 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const S = satinMetals();
  // (the plinth: a rosewood moulding a little wider than the case, the case's floor and four walls on it)
  slab(g, BOX.w + 0.012, BOX.plinth * 0.6, BOX.d + 0.012, [0, 0, 0], F.rosewood);
  slab(g, BOX.w + 0.006, BOX.plinth * 0.4, BOX.d + 0.006, [0, BOX.plinth * 0.6, 0], F.rosewood);
  const base = BOX.plinth, top = base + BOX.high, floor = top - BOX.well;
  slab(g, BOX.w, floor - base, BOX.d, [0, base, 0], F.rosewood);
  for (const s of [-1, 1]) {
    slab(g, BOX.w, BOX.well, BOX.wall, [0, floor - 0.002, s * (BOX.d - BOX.wall) / 2], F.rosewood);
    slab(g, BOX.wall, BOX.well, BOX.d - BOX.wall * 2 + 0.002, [s * (BOX.w - BOX.wall) / 2, floor - 0.002, 0], F.rosewood);
  }
  // (the velvet floor, sunk a hair in the case and into its walls)
  slab(g, BOX.w - BOX.wall * 2 + 0.004, 0.005, BOX.d - BOX.wall * 2 + 0.004, [0, floor - 0.004, 0], F.velvetGreen);
  // (the movement, on a bedplate: the cylinder high in the case, its top over the walls so it shows from the room)
  const bed = floor + 0.0005;
  slab(g, 0.19, 0.004, 0.1, [-0.006, bed, -0.008], S.brass);
  const axle = top + 0.003;
  const drumX = -0.008, drumZ = -0.022;
  part(g, shapes.cylinder(DRUM.r, DRUM.r, DRUM.long, 28).rotateZ(Math.PI / 2), S.brass, [drumX, axle, drumZ]);
  for (const s of [-1, 1]) {
    // (the cocks: a bridge up from the bedplate either end, the arbor through it)
    slab(g, 0.008, axle - bed + 0.004, 0.016, [drumX + s * (DRUM.long / 2 + 0.006), bed, drumZ], S.brass);
    part(g, shapes.cylinder(0.003, 0.003, 0.016, 10).rotateZ(Math.PI / 2), F.steel, [drumX + s * (DRUM.long / 2 + 0.006), axle, drumZ]);
  }
  // (the pins: little steel points over the cylinder, in a pattern of tunes)
  for (let k = 0; k < 90; k++) {
    const a = k * 2.399963, x = drumX - DRUM.long / 2 + 0.005 + ((k * 37) % 61) / 61 * (DRUM.long - 0.01);
    part(g, shapes.box(0.0011, 0.0024, 0.0011), F.steel, [x, axle + Math.cos(a) * DRUM.r, drumZ + Math.sin(a) * DRUM.r], [a, 0, 0]);
  }
  // (the comb: a steel block before the cylinder screwed to the bedplate, its teeth reaching back under it, longest at
  // the bass end)
  const combZ = drumZ + DRUM.r + 0.024, combTop = axle - DRUM.r + 0.001;
  slab(g, DRUM.long - 0.006, combTop - bed - 0.003, 0.012, [drumX, bed + 0.003, combZ], F.steel);
  const pitch = (DRUM.long - 0.012) / TEETH.count;
  for (let k = 0; k < TEETH.count; k++) {
    const long = 0.026 - (k / TEETH.count) * 0.006;
    part(g, shapes.box(TEETH.wide, 0.0014, long), F.steel,
      [drumX - DRUM.long / 2 + 0.006 + pitch * (k + 0.5), combTop + 0.0004, combZ + 0.002 - long / 2]);
  }
  // (the spring's barrel at the left end, a cog at its edge; the governor's fan on its little post at the right)
  const barrelX = drumX - DRUM.long / 2 - 0.025;
  part(g, shapes.cylinder(0.017, 0.017, 0.018, 28).rotateZ(Math.PI / 2), S.brass, [barrelX, bed + 0.019, drumZ + 0.005]);
  part(g, shapes.cylinder(0.019, 0.019, 0.003, 28).rotateZ(Math.PI / 2), S.brass, [barrelX + 0.01, bed + 0.019, drumZ + 0.005]);
  const fanX = drumX + DRUM.long / 2 + 0.024;
  line(g, [fanX, bed + 0.003, combZ - 0.01], [fanX, top + 0.006, combZ - 0.01], 0.0022, F.steel, 6);
  part(g, shapes.box(0.026, 0.009, 0.0012), S.brass, [fanX, top + 0.006, combZ - 0.01]);
  // (the key: a brass shaft out of the case's right side, a butterfly grip on it)
  const keyY = base + BOX.high * 0.45;
  line(g, [BOX.w / 2 - 0.002, keyY, 0], [BOX.w / 2 + 0.016, keyY, 0], 0.0032, S.brass, 8);
  part(g, shapes.sphere(1, 14, 8).scale(0.003, 0.016, 0.011), S.brass, [BOX.w / 2 + 0.019, keyY, 0]);
  // (the lid, hinged along the back and swung open: rosewood, a maple oval inlaid on its top, and inside a maple panel
  // with a rosewood oval, a lyre inlaid on it in brass)
  const hinge = new Node();
  hinge.position.set(0, top, -BOX.d / 2);
  hinge.rotation.x = -OPEN;
  g.add(hinge);
  part(hinge, shapes.box(BOX.w, BOX.lid, BOX.d), F.rosewood, [0, BOX.lid / 2, BOX.d / 2]);
  part(hinge, shapes.cylinder(1, 1, 0.002, 40).scale(0.07, 1, 0.042), F.sand, [0, BOX.lid + 0.0006, BOX.d / 2]);
  const inside = new Node();
  inside.position.set(0, -0.0008, BOX.d / 2);
  inside.rotation.x = Math.PI;
  hinge.add(inside);
  part(inside, shapes.box(BOX.w - 0.024, 0.003, BOX.d - 0.024), F.sand, [0, 0, 0]);
  part(inside, shapes.cylinder(1, 1, 0.002, 40).scale(0.062, 1, 0.046), F.rosewood, [0, 0.0016, 0]);
  lyre(inside, S.brass);
  for (const s of [-1, 1]) {
    part(g, shapes.cylinder(0.0035, 0.0035, 0.03, 10).rotateZ(Math.PI / 2), S.brass, [s * 0.075, top, -BOX.d / 2 - 0.001]);
  }
}

/** A lyre inlaid in `brass` on the face of `g` (its face up, +y; its top toward -z, the lid's free edge): two arms curving
 *  out and in from a foot, a crossbar over them, five strings. */
function lyre(g: Node, brass: import('../../engine/api/index.ts').Material): void {
  const y = 0.0032;
  // (each arm through these points (x out, z down the lid), a rod from each to the next)
  const arm: readonly (readonly [number, number])[] = [
    [0.007, 0.028], [0.017, 0.02], [0.025, 0.007], [0.025, -0.006], [0.019, -0.016], [0.017, -0.024], [0.021, -0.031],
    [0.026, -0.033],
  ];
  for (const s of [-1, 1]) {
    for (let k = 1; k < arm.length; k++) {
      line(g, [s * arm[k - 1][0], y, arm[k - 1][1]], [s * arm[k][0], y, arm[k][1]], 0.0017, brass, 6);
    }
  }
  line(g, [-0.018, y, -0.022], [0.018, y, -0.022], 0.0016, brass, 6);
  line(g, [-0.009, y, 0.029], [0.009, y, 0.029], 0.0018, brass, 6);
  for (let k = -2; k <= 2; k++) line(g, [k * 0.003, y, 0.028], [k * 0.005, y, -0.022], 0.0006, brass, 4);
}
