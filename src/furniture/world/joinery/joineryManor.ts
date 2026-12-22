// The manor's boarded chairs, silk settee and half-tester. Seat tops are separate for sitting.
import { LitMaterial, type Node } from '../../../engine/api/index.ts';
import { Outline } from '../../../engine/api/shapes/index.ts';
import { bead, cord, disk, flower, group, hoop, panel, sides, soft, tau, turned, type Paint } from './joineryKit';
import { braidRail, carve, clover, hartRelief, lancetArch, outline } from './joineryCarving';
import { bedding } from './joineryLoft';
import { piping, scatter, tuft } from './joinerySalon';
import { drum } from '../../../world/rooms';

export function lancet(g: Node, m: Paint) {
  const back = group(g, 0, .41, -.311);
  const shape = lancetArch(0, 0, .337, 1.13);
  shape.holes.push(clover(0, .946, .066));
  carve(back, m.oak, shape, .055);
  outline(back, m.walnut, clover(0, .946, .078), .033, .007);
  outline(back, m.brass, lancetArch(0, .055, .307, 1.028), .034, .004);
  for (const s of sides) {
    const rib = lancetArch(s * .147, .102, .129, .786);
    carve(back, m.walnut, rib, .017, .037);
    carve(back, m.oak, lancetArch(s * .147, .124, .111, .728), .012, .051);
    outline(back, m.brass, lancetArch(s * .147, .147, .092, .664), .061, .004);
    const motif = group(back, s * .147, .633, .063);
    disk(motif, m.walnut, 0, 0, .001, .056);
    flower(motif, 0, 0, .005, .046, 6);
    bead(motif, m.bronze, 0, 0, .011, .014);
    for (const t of sides) {
      cord(motif, m.walnut, .007, [[0, -.071, 0], [t * .04, -.142, 0], [t * .045, -.312, 0], [0, -.43, 0]]);
    }
    const arm = group(g, s * .341, 0, 0);
    arm.rotation.y = tau / 4;
    const slab = new Outline().moveTo(-.322, 0).lineTo(-.226, 0).lineTo(-.226, .098)
      .quadraticCurveTo(-.217, .217, -.124, .217).quadraticCurveTo(0, .426, .124, .217)
      .quadraticCurveTo(.217, .217, .226, .098).lineTo(.226, 0).lineTo(.322, 0)
      .lineTo(.322, .765).lineTo(-.322, .765);
    slab.holes.push(clover(0, .618, .077));
    carve(arm, m.oak, slab, .063);
    for (const t of sides) outline(arm, m.brass, clover(0, .618, .092), .036 * t, .005);
    panel(arm, m.inlay, 0, .781, s * .051, .615, .033).rotation.y = s < 0 ? Math.PI : 0;
    for (const t of sides) {
      soft(arm, m.walnut, t * .273, .029, 0, .111, .055, .086, .009);
      bead(arm, m.brass, t * .273, .027, .045 * s, .011);
    }
    soft(arm, m.walnut, 0, .78, 0, .696, .046, .098, .014);
    soft(arm, m.oak, 0, .804, 0, .675, .022, .078, .01);
    for (const t of sides) {
      soft(arm, m.walnut, t * .2, .441, 0, .089, .045, .118, .006);
      soft(arm, m.oak, t * .2, .441, s * .05, .025, .101, .022, .005);
    }
  }
  soft(g, m.walnut, 0, .407, 0, .64, .064, .633, .012);
}

export function hart(g: Node, m: Paint) {
  for (const s of sides) {
    for (const t of sides) {
      const h = t < 0 ? 1.231 : .492;
      soft(g, m.walnut, s * .351, h / 2, t * .291, .108, h, .102, .016);
      soft(g, m.oak, s * .351, h, t * .291, .118, .036, .11, .008);
    }
    soft(g, m.walnut, s * .35, .283, 0, .074, .31, .55, .014);
  }
  soft(g, m.walnut, 0, .28, .29, .614, .321, .066, .016);
  for (const y of [.21, .357]) braidRail(g, m, .6, y, .337, 2);
  soft(g, m.walnut, 0, .852, -.296, .704, .759, .085, .014);
  for (const y of [.567, 1.198]) soft(g, m.oak, 0, y, -.24, .749, .052, .056, .012);
  for (const s of sides) soft(g, m.oak, .276 * s, .882, -.238, .032, .596, .051, .012);
  for (const s of sides) {
    for (const t of sides) {
      const x = s * .349;
      soft(g, m.oak, x, .047, .292 * t, .121, .079, .114, .012);
      soft(g, m.bronze, x, .087, .292 * t, .113, .016, .113, .004);
      flower(g, x, t < 0 ? 1.192 : .449, t * .291 + .054, .042, 6);
    }
    for (const y of [.565, 1.197]) panel(g, m.inlay, s * .153, y, -.209, .283, .04);
    for (const j of [-1, 1]) {
      const x = s * .35, z = j * .11;
      const side = group(g, x, .295, z);
      side.rotation.y = s * tau / 4;
      flower(side, 0, 0, .04, .078, 6);
      hoop(side, 0, 0, .043, .088, .005);
    }
  }
  hartRelief(group(g, -.014, .847, -.237), m);
  soft(g, m.walnut, 0, .429, 0, .635, .081, .66, .016);
}

export function thorn(g: Node, m: Paint) {
  const back = group(g, 0, .945, -.312);
  carve(back, m.ebony, lancetArch(0, -.55, .346, 1.146), .096);
  const pad = group(back, 0, -.039, .051);
  soft(pad, m.peacock, 0, 0, 0, .575, .839, .03, .014);
  tuft(pad, { ...m, velvet: m.peacock }, .543, .82, 4, 6, 8);
  flower(back, 0, .455, .061, .074);
  for (const s of sides) {
    for (let i = 0; i < 11; i++) bead(back, m.brass, s * .291, -.348 + i * .07, .058, .009);
    cord(back, m.gilt, .008, [[0, .574, .049], [s * .157, .453, .049], [s * .271, .308, .049]]);
    flower(g, s * .349, .713, .362, .046, 6);
    for (const y of [.135, .177]) drum(g, .05, .05, .009, s * .341, y, .293, m.brass);
  }
  bead(g, m.oak, 0, 1.528, -.311, .044);
  bead(g, m.brass, 0, 1.525, -.274, .029);
  bead(g, m.jade, 0, 1.525, -.249, .017);
  soft(g, m.ebony, 0, .372, 0, .79, .158, .733, .026);
  panel(g, m.inlay, 0, .371, .368, .574, .099);
  for (const s of sides) {
    for (const t of sides) {
      turned(g, m.walnut, .341 * s, 0, .293 * t, [[.065, 0], [.06, .045], [.04, .092],
        [.052, .219], [.073, .283], [.045, .525], [.034, .586], [.063, .65], [.051, .7]]);
      for (const y of [.046, .253, .643]) drum(g, .069, .069, .021, .341 * s, y, .293 * t, m.brass);
    }
    soft(g, m.walnut, .349 * s, .714, 0, .116, .087, .719, .032);
    soft(g, m.peacock, .349 * s, .749, 0, .099, .063, .541, .031);
    cord(g, m.oak, .04, [[s * .345, .4, -.326], [s * .337, .958, -.323],
      [s * .284, 1.24, -.308], [s * .15, 1.443, -.308], [0, 1.53, -.31]]);
    for (let i = 0; i < 5; i++) {
      const y = .94 + i * .111, x = .316 - .012 * i * i;
      const branch = group(g, s * x, y, -.296);
      branch.rotation.z = -s * (.77 - .086 * i);
      // The ferrules and the ivory share a single curved centreline.
      const bend = (h: number) => [-s * h * h * .77, h, .06 * Math.sin(9 * h)];
      const ivory = (material: LitMaterial, profile: number[][]) => {
        const horn = turned(branch, material, 0, 0, 0, profile);
        const vertices = horn.geometry.attributes.position;
        for (let k = 0; k < vertices.count; k++) {
          const [x, y, z] = bend(vertices.getY(k));
          vertices.setXYZ(k, vertices.getX(k) + x, y, vertices.getZ(k) + z);
        }
        horn.geometry.computeVertexNormals();
      };
      ivory(m.ivory, [[.039, 0], [.032, .097], [.025, .159], [.016, .221], [.009, .267], [.001, .319]]);
      ivory(m.brass, [[.035, .048], [.038, .052], [.037, .06], [.035, .067], [.036, .076], [.033, .08]]);
      const [x0, y0, z0] = bend(.136);
      const tine = group(branch, x0, y0, z0);
      tine.rotation.z = s * .98;
      turned(tine, m.ivory, 0, 0, 0, [[.014, 0], [.012, .035], [.006, .091], [.001, .123]]);
      bead(branch, m.jade, 0, .025, .034, .026).scale.y = 1.43;
    }
  }
}

export function coral(g: Node, m: Paint) {
  const satin = new LitMaterial({ color: 0xe06c57, map: m.velvet.map, roughness: .63 });
  const rose = satin.clone();
  rose.color.setHex(0xbe4244);
  soft(g, m.walnut, 0, .308, 0, 1.964, .129, .74, .037);
  soft(g, satin, 0, .423, .034, 1.798, .151, .643, .071);
  piping(group(g, 0, .421, .034), m, 0, 0, .899, .321);
  soft(g, m.walnut, 0, .692, -.32, 1.947, .61, .098, .037);
  soft(g, satin, 0, .709, -.267, 1.855, .484, .123, .061);
  for (let i = -7; i <= 7; i++) for (let j = -1; j <= 1; j++)
    if ((i + j) % 2 === 0) bead(g, m.gilt, .11 * i, .717 + j * .133, -.206, .01);
  for (const s of sides) {
    const end = group(g, s * .932, 0, 0);
    soft(end, satin, 0, .674, -.014, .103, .532, .633, .048);
    soft(end, m.walnut, 0, .955, -.014, .099, .044, .645, .017);
    for (const t of sides) {
      const z = t * .312;
      bead(end, m.brass, 0, .034, z, .036).scale.x = .52;
      turned(end, m.walnut, 0, .054, z, [[.024, 0], [.041, .04], [.03, .084], [.066, .163], [.046, .217], [.063, .32]]);
      drum(end, .046, .046, .582, 0, .366, z, m.ivory);
      for (const y of [.361, .906, .947]) drum(end, .059, .059, .022, 0, y, z, m.brass);
      bead(end, m.walnut, 0, .974, z, .054);
    }
    const roll = group(g, s * .758, .612, .044);
    drum(roll, .116, .116, .545, 0, -.2725, 0, rose, 28).rotation.x = tau / 4;
    for (const z of [-.234, .234, .272]) hoop(roll, 0, 0, z, .115, .005);
    for (let i = 0; i < 16; i++) {
      const pleat = group(roll, 0, 0, .274);
      pleat.rotation.z = i * tau / 16;
      const petal = bead(pleat, satin, 0, .065, 0, .018);
      petal.scale.set(.63, 2.42, .54);
    }
    flower(roll, 0, 0, .289, .049, 12);
    for (let i = 0; i < 6; i++)
      panel(g, m.inlay, s * (.077 + i * .146), .305, .373, .136, .07);
    for (const k of [-1, 1]) {
      const pommel = group(g, s * .932, .978, k * .312);
      drum(pommel, .046, .05, .013, 0, .019, 0, m.brass);
      bead(pommel, m.brass, 0, .054, 0, .017);
    }
    for (const y of [.55, .91]) cord(g, m.gilt, .006, [[s * .88, y, -.21], [s * .72, y, -.206], [0, y, -.206]]);
    const pillow = scatter(g, { ...m, silk: rose }, s);
    pillow.position.set(.566 * s, .611, .083);
    pillow.rotation.z = s * .46;
    for (const t of sides) {
      const x = .19 * t;
      cord(pillow, m.gilt, .005, [[x, -.192, 0], [x, -.211, .026], [x, -.24, .04]]);
      drum(pillow, .009, .026, .059, x, -.281, .04, m.linen);
    }
  }
}

export function vesperBed(g: Node, m: Paint) {
  const black = m.ebony.clone();
  black.color.setHex(0x44353c);
  const leather = new LitMaterial({ color: 0x27212c, roughness: .42 });
  bedding(g, { ...m, velvet: leather }, 0, true);
  const quilt = group(g, -.208, .611, 0);
  quilt.rotation.x = -tau / 4;
  quilt.scale.z = .61;
  tuft(quilt, { ...m, velvet: leather, gilt: m.polish }, 1.427, .925, 9, 6, 8);
  const cushion = scatter(g, { ...m, silk: m.brocade }, 1);
  cushion.position.set(.488, .783, 0);
  cushion.rotation.set(-.13, -1.57, -.29);
  cushion.scale.set(.92, .85, .86);
  for (const s of sides) {
    soft(g, black, 0, .306, s * .467, 2.01, .211, .082, .018);
    for (let j = -3; j <= 3; j++) panel(g, m.inlay, .267 * j, .31, .51 * s, .226, .097).rotation.y = s < 0 ? Math.PI : 0;
  }
  for (const side of sides) {
    const head = side > 0, end = group(g, side * 1.008, 0, 0);
    end.rotation.y = -side * tau / 4;
    for (const s of sides) {
      const post = group(end, .463 * s, 0, 0);
      const h = head ? 1.707 : .889;
      drum(post, .038, .045, h, 0, 0, 0, black);
      for (let k = 0; k < 3; k++) {
        cord(post, black, .014, Array.from({ length: head ? 41 : 17 }, (_, j) => {
          const a = k * tau / 3 + j * .48;
          return [.033 * Math.sin(a), .414 + .031 * j, .033 * Math.cos(a)];
        }));
      }
      for (const y of [.021, .293, h - .106]) {
        soft(post, black, 0, y + .035, 0, .097, .09, .097, .008);
        drum(post, .053, .053, .014, 0, y + .078, 0, m.polish);
      }
      turned(post, black, 0, h, 0, [[.044, 0], [.029, .029], [.04, .048], [.002, .107]]);
    }
    const board = group(end, 0, 0, head ? 0 : -.018);
    board.rotation.y = head ? 0 : Math.PI;
    const h = head ? 1.08 : .786;
    soft(board, black, 0, (h + .17) / 2, 0, .911, h - .17, .054, .02);
    const pad = group(board, 0, h - .212, .028);
    tuft(pad, { ...m, velvet: leather, gilt: m.polish }, .83, .324, 6, 3, 8);
    for (const edge of [-.392, -.029]) soft(board, m.polish, 0, h + edge, edge < -.3 ? .031 : .044, .859, .008, .011, .003);
    if (!head) {
      for (let j = -8; j <= 8; j++) bead(board, m.polish, j * .048, .335, .03, .007);
      panel(board, m.inlay, 0, .256, .029, .831, .082);
    }
    soft(board, black, 0, h, 0, .923, .093, .084, .016);
    panel(board, m.inlay, 0, h, .044, .813, .066);
    if (head) {
      for (let i = -1; i <= 1; i++) {
        const x = i * .297;
        const arch = new Outline().moveTo(x - .149, 1.083).lineTo(x - .149, 1.695)
          .lineTo(x + .149, 1.695).lineTo(x + .149, 1.083);
        arch.holes.push(lancetArch(x, 1.119, .123, .461), clover(x, 1.625, .035));
        carve(board, black, arch, .045);
        outline(board, m.polish, lancetArch(x, 1.108, .131, .485), .029, .004);
        outline(board, m.brass, clover(x, 1.625, .042), .029, .004);
      }
      soft(board, black, 0, 1.694, 0, .962, .067, .086, .011);
      for (let i = -5; i <= 5; i++) flower(board, i * .078, 1.696, .045, .032);
    } else {
      for (const s of sides) {
        const wing = new Outline().moveTo(0, 0).quadraticCurveTo(.081, .169, .3, .087)
          .quadraticCurveTo(.217, .061, .193, -.042).quadraticCurveTo(.128, .022, .087, -.066)
          .quadraticCurveTo(.032, .012, 0, -.028);
        const fan = group(board, s * .098, .581, .086);
        fan.rotation.y = s > 0 ? 0 : Math.PI;
        carve(fan, black, wing, .017);
        outline(fan, m.polish, wing, s * .015, .004);
        for (const x of [.087, .193]) cord(fan, m.bronze, .006, [[.025, .013, s * .015], [x * .84, .06, s * .015], [x, -.043, s * .015]]);
      }
      disk(board, m.brass, 0, .585, .109, .12);
      disk(board, m.velvet, 0, .585, .112, .108);
      flower(board, 0, .585, .117, .083);
    }
  }
}
