// The manor's boarded chairs, silk settee and half-tester. Seat tops are separate for sitting.
import { LitMaterial, type Node } from '../engine/api/index.ts';
import { Outline } from '../engine/api/shapes/index.ts';
import { bead, cord, disk, flower, group, hoop, panel, sides, soft, tau, turned, type Paint } from './joineryKit';
import { braidRail, carve, clover, hartRelief, lancetArch } from './joineryCarving';
import { bedding } from './joineryLoft';
import { piping, scatter, tuft } from './joinerySalon';
import { drum } from './rooms';

export function lancet(g: Node, m: Paint) {
  const back = group(g, 0, .41, -.311);
  const shape = lancetArch(0, 0, .337, 1.13);
  shape.holes.push(clover(0, .946, .066));
  carve(back, m.oak, shape, .055);
  for (const s of sides) {
    const rib = lancetArch(s * .147, .102, .129, .786);
    carve(back, m.walnut, rib, .017, .037);
    carve(back, m.oak, lancetArch(s * .147, .124, .111, .728), .012, .051);
    const arm = group(g, s * .341, 0, 0);
    arm.rotation.y = tau / 4;
    const slab = new Outline().moveTo(-.322, 0).lineTo(-.226, 0).lineTo(-.226, .098)
      .quadraticCurveTo(-.217, .217, -.124, .217).quadraticCurveTo(0, .426, .124, .217)
      .quadraticCurveTo(.217, .217, .226, .098).lineTo(.226, 0).lineTo(.322, 0)
      .lineTo(.322, .765).lineTo(-.322, .765);
    slab.holes.push(clover(0, .618, .077));
    carve(arm, m.oak, slab, .063);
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
      drum(branch, .004, .041, .312, 0, 0, 0, m.ivory);
      const tine = group(branch, 0, .126, 0);
      tine.rotation.z = s * .53;
      drum(tine, .002, .018, .141, 0, 0, 0, m.ivory);
      bead(branch, m.jade, 0, .051, .032, .03).scale.y = 2.13;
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
    flower(roll, 0, 0, .276, .083, 12);
    const pillow = scatter(g, { ...m, silk: satin }, s);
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
    for (const edge of [-.392, -.029]) soft(board, m.polish, 0, h + edge, .044, .859, .008, .011, .003);
    if (!head) for (const s of sides) {
      const spur = group(board, s * .143, h - .189, .079);
      cord(spur, m.polish, .006, [[-.038 * s, 0, 0], [.055 * s, .097, 0],
        [.146 * s, .082, 0], [.221 * s, .113, 0]]);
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
      }
      soft(board, black, 0, 1.694, 0, .962, .067, .086, .011);
      for (let i = -5; i <= 5; i++) flower(board, i * .078, 1.696, .045, .032);
    } else {
      disk(board, m.brass, 0, .585, .085, .12);
      disk(board, m.velvet, 0, .585, .089, .108);
      flower(board, 0, .585, .095, .083);
    }
  }
}
