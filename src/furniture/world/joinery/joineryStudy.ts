// Odo's study furniture and astronomical instruments.
import { Node } from '../../../engine/api/index.ts';
import { Outline, sphere } from '../../../engine/api/shapes/index.ts';
import { carve, outline } from './joineryCarving';
import { box, drum, keepApart } from '../../../world/rooms';
import {
  bar, bead, cord, disk, drawer, flower, group, hoop, leg, notes, panel, part, plinth, rim,
  sides, soft, tau, turned, vase, type Paint,
} from './joineryKit';

// A solid arched hood seated in the top moulding. The two finials have
// turned sockets, with the same sun in the tympanum as on the dial.
function clockCrown(g: Node, m: Paint) {
  const cap = group(g, 0, 2.22, 0);
  const arch = (w: number, h: number) => new Outline().moveTo(-w, 0)
    .quadraticCurveTo(-w * .62, h, 0, h)
    .quadraticCurveTo(w * .62, h, w, 0).lineTo(-w, 0);
  carve(cap, m.walnut, arch(.248, .135), .346, 0, .006);
  const inset = arch(.201, .102);
  carve(cap, m.ebony, inset, .009, .18, .003);
  outline(cap, m.brass, inset, .188, .004);
  flower(cap, 0, .049, .189, .041, 12);
  bead(cap, m.jade, 0, .049, .197, .013);
  for (const s of sides) {
    turned(cap, m.brass, s * .264, -.003, .133,
      [[.034, 0], [.034, .016], [.02, .026], [.016, .048], [.026, .054], [0, .055]]);
    bead(cap, m.walnut, s * .264, .076, .133, .028).scale.y = 1.16;
    bead(cap, m.gilt, s * .264, .109, .133, .009);
    for (let i = 0; i < 3; i++) {
      bead(cap, m.gilt, s * (.071 + .032 * i), .047 - i * .01, .187, .007 - i * .001);
    }
  }
}

export function clock(g: Node, m: Paint, live = false) {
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
  }
  // Two toothed wheels are set behind the weights and the pendulum rod.
  for (const [x, y, r, teeth] of [[-.045, 1.39, .091, 20], [.064, 1.266, .057, 13]]) {
    const wheel = group(g, x, y, .205);
    hoop(wheel, 0, 0, 0, r, .011);
    for (let i = 0; i < teeth; i++) {
      const a = tau * i / teeth;
      box(wheel, .013, .019, .012, (r + .011) * Math.sin(a), (r + .011) * Math.cos(a) - .01, 0, m.bronze).rotation.z = -a;
    }
    for (let i = 0; i < 6; i++) bar(wheel, m.brass, .006, [0, 0, 0], [r * Math.sin(i * tau / 6), r * Math.cos(i * tau / 6), 0]);
    bead(wheel, m.gilt, 0, 0, 0, .014);
    wheel.name = x < 0 ? 'Great wheel' : 'Pinion';
    if (live) keepApart(wheel, true);
  }
  const pendulum = group(g, 0, 1.611, .222);
  pendulum.name = 'Pendulum';
  bar(pendulum, m.gilt, .011, [0, 0, 0], [.025, -.83, 0]);
  bead(pendulum, m.brass, .025, -.835, .004, .107).scale.z = .17;
  flower(pendulum, .025, -.835, .028, .083, 12);
  if (live) keepApart(pendulum, true);
  plinth(g, .635, .465, 1.547);
  soft(g, m.walnut, 0, 1.882, 0, .59, .535, .422, .041);
  plinth(g, .656, .468, 2.116);
  clockCrown(g, m);
  for (const s of sides) {
    for (const t of sides) flower(g, s * .246, 1.889 + t * .194, .213, .035);
  }
  disk(g, m.clock, 0, 1.889, .215, .242);
  hoop(g, 0, 1.889, .216, .249, .015);
  for (const short of [true, false]) {
    const hand = group(g, 0, 1.889, short ? .227 : .248);
    hand.name = short ? 'Hour hand' : 'Minute hand';
    // Both point at XII in local space. The shop portrait shows ten past ten.
    if (!live) hand.rotation.z = short ? tau * 11 / 72 : -tau / 6;
    const length = short ? .127 : .196;
    bar(hand, m.ebony, short ? .011 : .007, [0, -.032, 0], [0, length, 0]);
    bead(hand, m.ebony, 0, length - .027, 0, short ? .017 : .011).scale.set(1, 1.58, .52);
    if (live) keepApart(hand, true);
  }
  bead(g, m.brass, 0, 1.889, .239, .024);
  disk(g, m.silk, 0, .285, .216, .145);
  flower(g, 0, .285, .22, .064, 12);
  hoop(g, 0, .285, .218, .144, .006);
}

export function apothecary(g: Node, m: Paint, live = false) {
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
    panel(wall, m.inlay, 0, 0, 0, .334, .732);
  }
  for (let i = 0; i < 5; i++) {
    const v = vase(g, [m.jade, m.porcelain, m.terra][i % 3], -.43 + i * .211, 1.099, -.093, .22 + .065 * (i % 2));
    drum(v, .15, .13, .14, 0, .985, 0, m.oak);
    panel(v, m.letter, 0, .426, .382, .347, .227);
    bead(v, m.brass, 0, 1.141, 0, .094);
  }
  for (let i = 0; i < 5; i++) {
    const sprig = group(g, -.397, 1.111, .128);
    sprig.rotation.y = .385 * i - .8;
    bar(sprig, m.leaf, .004, [0, 0, 0], [.217, .033, 0]);
    for (const s of sides) bead(sprig, m.sage, .15, .026, s * .022, .022).scale.set(2, .31, 1);
    bead(sprig, m.berry, .207, .031, 0, .02);
  }
  const bowl = group(g, .18, 1.101, .127);
  turned(bowl, m.jade, 0, 0, 0, [[.081, 0], [.062, .043], [.109, .085], [.126, .143], [.1, .147], [.07, .061], [0, .053]]);
  rim(bowl, .134, .123, .005);
  const pestle = group(bowl, 0, .07, 0);
  bar(pestle, m.oak, .024, [0, 0, 0], [.181, .17, 0]);
  bead(pestle, m.oak, .182, .17, 0, .034);
  bead(pestle, m.oak, 0, 0, 0, .038);
  pestle.name = 'Pestle';
  if (live) keepApart(pestle, true);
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
  panel(slope, m.letter, 0, .041, 0, .427, .316).rotation.x = -tau / 4;
  for (const s of sides) {
    box(slope, .668, .004, .005, 0, .034, .197 * s, m.brass);
    box(slope, .005, .004, .394, s * .334, .034, 0, m.brass);
    disk(slope, m.compass, .293 * s, .035, .15, .029).rotation.x = -tau / 4;
  }
  drum(slope, .029, .028, .009, .124, .04, .103, m.berry);
  notes(group(g, -.489, .851, .114), m);
  vase(g, m.blue, .502, .851, .071, .154);
  bar(g, m.linen, .006, [.502, .965, .071], [.637, 1.305, .031]);
  for (let i = 0; i < 17; i++) {
    const t = i / 17, x = .558 + .074 * t, y = 1.106 + .187 * t;
    const span = .039 * Math.sin(.29 + 2.81 * t);
    for (const s of sides) bar(g, i % 4 ? m.linen : m.oak, .006, [x, y, .052 - t * .02],
      [x + s * span + .012, y + span * (1 - .42 * s), .052 - t * .02]);
  }
}

export function globe(g: Node, m: Paint, live = false) {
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
  const earth = group(axis, 0, 0, 0);
  earth.name = 'Charted seas';
  part(earth, sphere(.365, 48, 32), m.map, 0, 0, 0).rotation.y = -.94;
  bar(axis, m.brass, .016, [0, -.441, 0], [0, .441, 0]);
  for (const s of sides) {
    bead(axis, m.gilt, 0, s * .43, 0, .029);
    rim(g, .866 + .022 * s, .431, .01);
  }
  hoop(axis, 0, 0, 0, .402, .014);
  for (const s of sides) rim(earth, .153 * s, .333, .004);
  rim(earth, 0, .365, .005);
  for (let j = 0; j < 3; j++) hoop(earth, 0, 0, 0, .366, .003).rotation.y = j * tau / 6;
  if (live) keepApart(earth, true);
  // (each mark reaches both rings: a small bead hung between them)
  for (let i = 0; i < 48; i++) {
    const mark = bead(g, m.brass, .43 * Math.sin(tau * i / 48), .866, .43 * Math.cos(tau * i / 48), .013);
    if (i % 4) mark.scale.set(.4, 1, .4);
  }
}

export function telescope(g: Node, m: Paint, live = false) {
  for (let i = 0; i < 3; i++) {
    const end = group(g, 0, 0, 0);
    end.rotation.y = i * tau / 3 + .24;
    for (const s of sides) {
      bar(end, m.oak, .029, [s * .031, .04, .548], [s * .061, 1.085, .066]);
      bar(end, m.gilt, .004, [s * .033, .071, .566], [s * .06, 1.046, .116]);
      for (const t of [.27, .86]) bead(end, m.bronze, s * .046, .059 + t * 1.045, .589 - .482 * t, .011);
    }
    bar(end, m.ebony, .028, [0, .041, .548], [0, .34, .412]);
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
  drum(g, .117, .102, .029, 0, .426, 0, m.brass);
  disk(g, m.compass, 0, .456, 0, .106).rotation.x = -tau / 4;
  rim(g, .456, .112, .005);
  turned(g, m.ebony, 0, 1.117, 0, [[.098, 0], [.119, .029], [.099, .046], [.084, .052]]);
  // The fork cups the brass pivot on each side of the tube.
  for (const s of sides) {
    cord(g, m.bronze, .024, [[0, 1.126, s * .069], [0, 1.166, s * .137], [0, 1.281, s * .144]]);
    const pivot = group(g, 0, 1.281, s * .088);
    pivot.rotation.x = s * tau / 4;
    drum(pivot, .058, .064, .073, 0, 0, 0, m.brass, 32);
    drum(pivot, .051, .051, .008, 0, .073, 0, m.ebony, 32);
    rim(pivot, .08, .052, .005);
    disk(pivot, m.compass, 0, .082, 0, .048).rotation.x = -tau / 4;
    bead(pivot, m.gilt, 0, .085, 0, .013);
  }
  const scope = group(g, 0, 1.281, 0);
  scope.name = 'Brass tube';
  scope.rotation.z = -1.032;
  for (const [y, h, r, mat] of [[-.69, .092, .042, m.ebony], [-.6, .17, .052, m.brass], [-.44, .198, .074, m.bronze],
  [-.259, .292, .091, m.leather], [.03, .45, .109, m.brass], [.474, .123, .128, m.ebony]] as const) {
    drum(scope, r, r, h, 0, y, 0, mat, 32);
    rim(scope, y, r, .012);
    rim(scope, y + h, r, .009);
  }
  const sight = group(scope, -.167, -.136, 0);
  drum(sight, .029, .024, .397, 0, -.103, 0, m.bronze);
  for (const y of [-.104, .294]) rim(sight, y, .03);
  for (const y of [-.061, .193]) bar(sight, m.gilt, .009, [0, y, 0], [.1, y, 0]);
  drum(scope, .113, .113, .169, 0, .233, 0, m.inlay, 36);
  for (const y of [.228, .405]) rim(scope, y, .113, .007);
  // Turned objective hood with a recessed blue-green lens and a fine sighting scale.
  turned(scope, m.bronze, 0, .567, 0, [[.13, 0], [.139, .01], [.141, .063], [.147, .071],
    [.146, .082], [.12, .082], [.115, .075], [.114, .035]]);
  rim(scope, .644, .142, .006);
  rim(scope, .623, .139, .003);
  part(scope, sphere(.113, 32, 12), m.jade, 0, .606, 0).scale.y = .18;
  part(scope, sphere(.111, 32, 12), m.pane, 0, .609, 0).scale.y = .19;
  for (let i = 0; i < 36; i++) {
    const a = tau * i / 36;
    const tick = group(scope, 0, .46, 0);
    tick.rotation.y = a;
    box(tick, .004, i % 3 ? .016 : .032, .004, 0, i % 3 ? -.016 : -.032, .11, m.ebony);
  }
  for (let i = 0; i < 6; i++) rim(scope, -.403 + i * .018, .075, .003);
  for (const y of [-.23, -.211, -.069, -.05, .093, .113, .14, .165]) {
    rim(scope, y, y < 0 ? .092 : .11, .004);
  }
  const focus = group(scope, 0, -.302, 0);
  focus.rotation.x = tau / 4;
  drum(focus, .02, .02, .11, 0, 0, 0, m.bronze);
  drum(focus, .047, .047, .03, 0, .11, 0, m.ebony);
  for (const y of [.11, .14]) rim(focus, y, .047, .005);
  bead(focus, m.gilt, 0, .14, 0, .022);
  for (const s of sides) {
    bar(scope, m.walnut, .026, [0, -.17, s * .086], [0, .136, s * .106]);
    bead(scope, m.gilt, 0, 0, s * .118, .024);
  }
  if (live) keepApart(scope, true);
}

export function harp(g: Node, m: Paint, live = false) {
  plinth(g, 1.018, .51);
  const neck = (t: number) => 1.537 - .306 * t + .098 * Math.cos(t * tau);
  for (let i = 0; i < 22; i++) {
    const t = i / 22, x = -.353 + t * .69, y = neck((x + .414) / .79);
    const foot = .15 + .942 * t, metal = i % 5 ? m.gilt : m.berry;
    // Two halves meet at the pluck. Both ends stay fixed to the instrument.
    if (live && i % 3 === 1) {
      for (const side of sides) {
        const string = group(g, x, side > 0 ? foot : y, 0);
        bar(string, metal, .003, [0, 0, 0], [0, side * (y - foot) / 2, 0]);
        string.name = 'String ' + i + ':' + side;
        keepApart(string, true);
      }
    } else bar(g, metal, .003, [x, foot, 0], [x, y, 0]);
    bar(g, m.bronze, .012, [x, y, .048], [x, y, .079]);
    bead(g, m.gilt, x, y, .08, .011);
  }
  const curve = Array.from({ length: 15 }, (_, i) => [-.414 + .79 * i / 14, neck(i / 14), 0]);
  cord(g, m.walnut, .063, curve);
  cord(g, m.brass, .008, curve.map(([x, y]) => [x, y - .031, .05]));
  const pillar = group(g, -.413, 0, 0);
  turned(pillar, m.oak, 0, .106, 0, [[.09, 0], [.084, .104], [.054, .214], [.04, 1.292], [.061, 1.373], [.073, 1.534]]);
  for (const y of [.174, .244, 1.461, 1.533]) rim(pillar, y, y < .25 ? .088 : .071);
  for (const s of sides) {
    cord(pillar, m.brass, .007, Array.from({ length: 28 }, (_, i) =>
      [s * .049 * Math.sin(i * .39), .291 + i * .043, s * .049 * Math.cos(i * .39)]));
    cord(g, m.brass, .006, curve.map(([x, y]) => [x, y + .038, s * .051]));
  }
  for (const x of [-.398, .373]) flower(g, x, neck((x + .414) / .79), .067, .058, 10);
  bead(pillar, m.brass, 0, 1.679, 0, .059);
  const sound = group(g, -.337, .123, 0);
  sound.rotation.z = -.533;
  const shell = [[.166, 0], [.138, .267], [.108, .77], [.074, 1.25], [.051, 1.451]];
  turned(sound, m.oak, 0, 0, 0, shell).scale.z = 1.42;
  for (const s of sides) {
    cord(sound, m.brass, .005, shell.map(([r, y]) => [s * r * .67, y, r * 1.06]));
    for (let i = 0; i < 5; i++) {
      const y = .224 + i * .191;
      const k = shell.findIndex(([, h]) => h > y);
      const [r0, h0] = shell[k - 1], [r1, h1] = shell[k];
      const slope = 1.42 * (r1 - r0) / (h1 - h0);
      const port = group(sound, 0, y, s * (r0 * 1.42 + slope * (y - h0) + .002));
      port.rotation.order = 'YXZ';
      port.rotation.set(Math.atan(slope), s > 0 ? 0 : Math.PI, 0);
      disk(port, m.ebony, 0, 0, 0, .032).scale.y = 1.65;
      hoop(port, 0, 0, 0, .033, .004).scale.y = 1.65;
      flower(port, 0, .096, .002, .032);
    }
  }
}
