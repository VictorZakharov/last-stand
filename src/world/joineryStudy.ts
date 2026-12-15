// Odo's study furniture and astronomical instruments.
import { Node } from '../engine/api/index.ts';
import { sphere } from '../engine/api/shapes/index.ts';
import { box, drum } from './rooms';
import {
  bar, bead, cord, disk, drawer, flower, group, hoop, leg, notes, panel, part, plinth, rim,
  sides, soft, tau, turned, vase, type Paint,
} from './joineryKit';

export function clock(g: Node, m: Paint) {
  plinth(g, .671, .49);
  soft(g, m.walnut, 0, .287, 0, .597, .379, .426, .024);
  plinth(g, .611, .436, .466);
  soft(g, m.walnut, 0, 1.08, 0, .471, 1.071, .341, .021);
  soft(g, m.ebony, 0, 1.077, .166, .349, .986, .044, .02);
  for (const s of sides) {
    const pillar = group(g, .216 * s, .558, .17);
    turned(pillar, m.oak, 0, 0, 0, [[.052, 0], [.052, .062], [.036, .121], [.033, .911], [.049, .974], [.05, 1.02]]);
    for (const y of [.071, .114, .903, .966]) rim(pillar, y, .042, .006);
    box(g, .009, .892, .011, .164 * s, .62, .201, m.brass);
    drum(g, .034, .034, .21, s * .11, .885 + .164 * s, .233, m.brass);
    drum(g, .004, .004, .57 - .164 * s, s * .11, 1.094 + .164 * s, .233, m.gilt);
    bead(g, m.brass, s * .245, 2.182, 0, .052);
  }
  bar(g, m.gilt, .011, [0, 1.611, .222], [.025, .781, .222]);
  bead(g, m.brass, .025, .776, .226, .107).scale.z = .17;
  flower(g, .025, .776, .25, .083, 12);
  plinth(g, .635, .465, 1.547);
  soft(g, m.walnut, 0, 1.882, 0, .59, .535, .422, .041);
  plinth(g, .656, .468, 2.116);
  for (const s of sides) {
    cord(g, m.oak, .043, [[s * .3, 2.22, 0], [s * .142, 2.32, 0], [s * .05, 2.287, 0], [s * .09, 2.26, 0]]);
    for (const t of sides) flower(g, s * .246, 1.889 + t * .194, .213, .035);
  }
  bead(g, m.brass, 0, 2.311, 0, .052);
  disk(g, m.clock, 0, 1.889, .215, .242);
  hoop(g, 0, 1.889, .216, .249, .015);
  for (const [x, y] of [[-.105, .068], [.096, .14]]) bar(g, m.ebony, .009, [0, 1.889, .233], [x, 1.889 + y, .233]);
  bead(g, m.brass, 0, 1.889, .239, .024);
  flower(g, 0, .285, .22, .13, 12);
  hoop(g, 0, .285, .218, .144, .006);
}

export function apothecary(g: Node, m: Paint) {
  plinth(g, 1.235, .58);
  box(g, 1.166, .912, .463, 0, .094, 0, m.walnut);
  for (let j = 0; j < 5; j++) {
    for (let i = -2; i <= 2; i++) {
      const x = i * .223, y = .198 + j * .176;
      drawer(g, x, y, .231, .216, .166);
      box(g, .086, .026, .006, x, y + .035, .266, m.linen);
      for (let k = 0; k < 3; k++) box(g, .034 + .009 * ((j + i + k + 4) % 4), .003, .003, x, y + .04 + .006 * k, .27, m.walnut);
    }
  }
  plinth(g, 1.246, .575, .992);
  for (const s of sides) {
    const wall = group(g, s * .585, .547, 0);
    wall.rotation.y = s * tau / 4;
    panel(wall, m.brocade, 0, 0, 0, .334, .732);
  }
  for (let i = 0; i < 5; i++) {
    const v = vase(g, [m.jade, m.porcelain, m.terra][i % 3], -.43 + i * .211, 1.099, -.093, .22 + .065 * (i % 2));
    drum(v, .15, .13, .14, 0, .985, 0, m.oak);
    bead(v, m.brass, 0, 1.141, 0, .094);
  }
  const bowl = group(g, .18, 1.101, .127);
  turned(bowl, m.jade, 0, 0, 0, [[.081, 0], [.062, .043], [.109, .085], [.126, .143], [.1, .147], [.07, .061], [0, .053]]);
  rim(bowl, .134, .123, .005);
  bar(bowl, m.oak, .024, [0, .07, 0], [.181, .24, 0]);
  bead(bowl, m.oak, .182, .24, 0, .034);
}

export function bureau(g: Node, m: Paint) {
  for (const s of sides) {
    for (const t of sides) leg(g, s * .57, t * .313, .646);
    drawer(g, s * .316, .702, .326, .623, .157);
  }
  soft(g, m.walnut, 0, .702, 0, 1.296, .178, .66, .02);
  soft(g, m.oak, 0, .812, 0, 1.377, .074, .806, .014);
  box(g, 1.346, .009, .783, 0, .834, 0, m.brass);
  box(g, 1.282, .413, .055, 0, .846, -.359, m.walnut);
  for (let i = -3; i <= 3; i++) box(g, .028, .396, .258, i * .206, .853, -.241, m.oak);
  for (let i = -3; i < 3; i++) {
    drawer(g, (i + .5) * .206, .932, -.171, .174, .143);
    for (let j = 0; j < 3; j++) {
      const letter = box(g, .027, .14 + .018 * ((i + j + 3) % 4), .148, (i + .5) * .206 + (j - 1) * .042, 1.032, -.235, j === 2 ? m.leather : m.linen);
      letter.rotation.z = -.166;
    }
  }
  box(g, 1.262, .031, .256, 0, 1.002, -.236, m.oak);
  plinth(group(g, 0, 1.236, -.235), 1.368, .313);
  const slope = group(g, 0, .881, .128);
  slope.rotation.x = .114;
  soft(slope, m.walnut, 0, 0, 0, .764, .051, .479, .012);
  box(slope, .71, .007, .431, 0, .026, 0, m.jade);
  box(slope, .427, .006, .316, 0, .034, 0, m.linen);
  for (let i = 0; i < 8; i++) box(slope, .204 + .087 * Math.sin(i * 3), .002, .005, -.04, .04, .026 * i - .11, m.walnut);
  drum(slope, .029, .028, .009, .124, .04, .103, m.berry);
  notes(group(g, -.489, .851, .114), m);
  vase(g, m.blue, .502, .851, .071, .154);
  bar(g, m.linen, .006, [.502, .965, .071], [.637, 1.305, .031]);
  const feather = bead(g, m.linen, .593, 1.207, .044, .034);
  feather.scale.set(1, 3.5, .3);
  feather.rotation.z = -.385;
}

export function globe(g: Node, m: Paint) {
  turned(g, m.walnut, 0, 0, 0, [[.255, 0], [.266, .054], [.216, .086], [.12, .106], [.091, .166], [.04, .313], [.104, .438], [.104, .471]]);
  for (const y of [.062, .421]) rim(g, y, y < .1 ? .246 : .098);
  for (let i = 0; i < 3; i++) {
    const arm = group(g, 0, 0, 0);
    arm.rotation.y = i * tau / 3;
    cord(arm, m.oak, .029, [[0, .061, .15], [0, .017, .314], [0, .051, .379], [0, .081, .344]]);
    cord(arm, m.brass, .017, [[0, .213, .039], [0, .366, .23], [0, .55, .386], [0, .854, .432]]);
    bead(arm, m.gilt, 0, .852, .432, .036);
  }
  const axis = group(g, 0, .866, 0);
  axis.rotation.z = -.386;
  part(axis, sphere(.365, 48, 32), m.map, 0, 0, 0).rotation.y = -.94;
  bar(axis, m.brass, .016, [0, -.441, 0], [0, .441, 0]);
  for (const s of sides) {
    bead(axis, m.gilt, 0, s * .43, 0, .029);
    rim(g, .866 + .022 * s, .431, .01);
  }
  hoop(axis, 0, 0, 0, .402, .014);
  for (let i = 0; i < 48; i++) bead(g, m.brass, .43 * Math.sin(tau * i / 48), .866, .43 * Math.cos(tau * i / 48), i % 4 ? .006 : .013);
}

export function telescope(g: Node, m: Paint) {
  for (let i = 0; i < 3; i++) {
    const end = group(g, 0, 0, 0);
    end.rotation.y = i * tau / 3 + .24;
    for (const s of sides) bar(end, m.oak, .029, [s * .031, .04, .548], [s * .061, 1.085, .066]);
    for (const t of [.041, .27, .86]) {
      const z = .548 - .482 * t;
      soft(end, m.brass, 0, .04 + t * 1.045, z, .133, .044, .086, .009).rotation.x = -.422;
    }
    bar(end, m.bronze, .009, [0, .413, .381], [0, .428, 0]);
    bead(end, m.brass, 0, .041, .548, .047);
  }
  drum(g, .145, .133, .077, 0, 1.064, 0, m.walnut);
  rim(g, 1.138, .141);
  drum(g, .069, .095, .181, 0, 1.131, 0, m.brass);
  const scope = group(g, 0, 1.281, 0);
  scope.rotation.z = -1.032;
  for (const [y, h, r, mat] of [[-.69, .092, .042, m.ebony], [-.6, .17, .052, m.brass], [-.44, .198, .074, m.bronze],
  [-.259, .292, .091, m.leather], [.03, .45, .109, m.brass], [.474, .123, .128, m.ebony]] as const) {
    drum(scope, r, r, h, 0, y, 0, mat, 32);
    rim(scope, y, r, .012);
    rim(scope, y + h, r, .009);
  }
  drum(scope, .11, .11, .01, 0, .597, 0, m.glass);
  for (const s of sides) {
    bar(scope, m.walnut, .026, [0, -.17, s * .086], [0, .136, s * .106]);
    bead(scope, m.gilt, 0, 0, s * .118, .024);
  }
}

export function harp(g: Node, m: Paint) {
  plinth(g, 1.018, .51);
  const neck = (t: number) => 1.537 - .306 * t + .098 * Math.cos(t * tau);
  for (let i = 0; i < 22; i++) {
    const t = i / 22, x = -.353 + t * .69, y = neck((x + .414) / .79);
    bar(g, i % 5 ? m.gilt : m.berry, .003, [x, .15 + .942 * t, 0], [x, y, 0]);
    bead(g, m.gilt, x, y, .051, .011);
  }
  const curve = Array.from({ length: 15 }, (_, i) => [-.414 + .79 * i / 14, neck(i / 14), 0]);
  cord(g, m.walnut, .063, curve);
  cord(g, m.brass, .008, curve.map(([x, y]) => [x, y - .031, .05]));
  const pillar = group(g, -.413, 0, 0);
  turned(pillar, m.oak, 0, .106, 0, [[.09, 0], [.084, .104], [.054, .214], [.04, 1.292], [.061, 1.373], [.073, 1.534]]);
  for (const y of [.174, .244, 1.461, 1.533]) rim(pillar, y, y < .25 ? .088 : .071);
  bead(pillar, m.brass, 0, 1.679, 0, .059);
  const sound = group(g, -.337, .123, 0);
  sound.rotation.z = -.533;
  turned(sound, m.oak, 0, 0, 0, [[.166, 0], [.138, .267], [.108, .77], [.074, 1.25], [.051, 1.451]]).scale.z = 1.42;
  for (let i = 0; i < 5; i++) {
    const z = .201 - i * .022;
    bead(sound, m.ebony, 0, .224 + i * .191, z, .037).scale.set(1, 1.64, .3);
    flower(sound, 0, .32 + i * .191, z, .038);
  }
}
