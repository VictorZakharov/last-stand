// Small domestic collections. All the parts of a service travel with their stand.
import type { Node } from '../engine/api/index.ts';
import { box, drum } from './rooms';
import {
  bar, bead, cord, disk, flower, group, hoop, leg, panel, plinth, rim, sides, soft, tau, turned, vase, type Paint,
} from './joineryKit';

function cup(g: Node, m: Paint, x: number, y: number, z: number) {
  const c = group(g, x, y, z);
  drum(c, .102, .064, .015, 0, 0, 0, m.linen);
  rim(c, .015, .095, .004);
  turned(c, m.porcelain, 0, .016, 0, [[.038, 0], [.035, .026], [.06, .064], [.062, .098], [.057, .098], [.046, .032], [0, .014]]);
  hoop(c, .064, .081, 0, .025, .006);
  rim(c, .115, .062, .004);
  drum(c, .053, .046, .005, 0, .097, 0, m.leather);
}

export function cart(g: Node, m: Paint) {
  for (const s of sides) for (const t of sides) {
    const leg = group(g, s * .44, 0, t * .249);
    drum(leg, .024, .033, .786, 0, .083, 0, m.oak);
    for (const y of [.28, .749, .844]) rim(leg, y, .031, .005);
    bead(leg, m.brass, 0, .876, 0, .031);
    const wheel = group(leg, 0, .128, t * .041);
    hoop(wheel, 0, 0, 0, .112, .016);
    bead(wheel, m.bronze, 0, 0, 0, .031);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI / 5, x = .11 * Math.cos(a), y = .11 * Math.sin(a);
      bar(wheel, m.gilt, .006, [x, y, 0], [-x, -y, 0]);
    }
  }
  for (const y of [.271, .748]) {
    soft(g, m.walnut, 0, y, 0, 1.03, .047, .535, .022);
    box(g, .814, .006, .433, 0, y + .025, 0, m.teal);
    for (const t of sides) bar(g, m.brass, .012, [-.44, y + .074, t * .249], [.44, y + .074, t * .249]);
  }
  cord(g, m.brass, .02, [[.44, .85, -.241], [.579, .942, -.237], [.594, .951, 0], [.579, .942, .237], [.44, .85, .241]]);
  for (let i = 0; i < 5; i++) drum(g, .152, .113, .034, -.193, .301 + i * .029, 0, m.porcelain);
  vase(g, m.porcelain, .179, .302, 0, .312);
  for (const s of sides) cup(g, m, s * .283, .778, .064);
  const pot = group(g, 0, .778, -.061);
  turned(pot, m.porcelain, 0, 0, 0, [[.075, 0], [.137, .051], [.152, .119], [.131, .202], [.088, .233], [.108, .25], [.043, .289], [0, .289]]);
  rim(pot, .247, .11, .006);
  bead(pot, m.brass, 0, .298, 0, .021);
  hoop(pot, .141, .154, 0, .084, .014);
  cord(pot, m.linen, .021, [[-.105, .088, 0], [-.171, .139, 0], [-.231, .241, 0], [-.26, .242, 0]]);
}

export function cellar(g: Node, m: Paint) {
  plinth(g, 1.206, .71);
  for (const s of sides) box(g, .058, .789, .59, s * .557, .064, 0, m.walnut);
  for (const y of [.452, .799]) box(g, 1.205, .046, .678, 0, y, 0, m.oak);
  for (const y of [.125, .505]) for (let j = -2; j <= 2; j++) {
    const x = j * .206;
    const rack = group(g, x, y, 0);
    for (const s of sides) {
      box(rack, .027, .137, .559, s * .075, .006, 0, m.oak).rotation.z = -s * .39;
      bead(rack, m.brass, s * .074, .077, .282, .012);
    }
    const bottle = group(rack, 0, .117, -.251);
    bottle.rotation.x = tau / 4;
    turned(bottle, j % 2 ? m.jade : m.blue, 0, 0, 0, [[.067, 0], [.078, .021], [.078, .287], [.073, .31], [.031, .36], [.03, .498], [.034, .509], [.034, .532]]);
    drum(bottle, .027, .024, .031, 0, .531, 0, m.oak);
    drum(bottle, .079, .08, .157, 0, .096, 0, m.linen);
    rim(bottle, .492, .033, .007);
  }
  for (const t of sides) for (const s of sides) {
    soft(g, m.walnut, s * .181, .913, t * .196, .084, .169, .074, .013).rotation.z = -s * .45;
  }
  const keg = group(g, 0, 1.13, 0);
  keg.rotation.x = tau / 4;
  turned(keg, m.oak, 0, 0, 0, [[.252, -.316], [.286, -.178], [.301, 0], [.286, .178], [.252, .316]]);
  for (const t of sides) {
    drum(keg, .253, .253, .014, 0, .296 * t, 0, m.walnut, 32);
    for (const [y, r] of [[.29, .266], [.16, .293]]) drum(keg, r, r, .037, 0, y * t - .018, 0, m.bronze, 32);
  }
  for (let j = 0; j < 18; j++) {
    const stave = group(keg, 0, 0, 0);
    stave.rotation.y = j * tau / 18;
    cord(stave, m.walnut, .004, [[0, -.314, .254], [0, -.17, .287], [0, 0, .301], [0, .17, .287], [0, .314, .254]]);
  }
  hoop(g, 0, 1.13, .314, .223, .009);
  flower(g, 0, 1.171, .321, .106, 12);
  bar(g, m.brass, .024, [0, 1.031, .298], [0, 1.031, .386]);
  bar(g, m.brass, .016, [0, .971, .383], [0, 1.085, .383]);
  bar(g, m.gilt, .013, [-.044, 1.086, .383], [.044, 1.086, .383]);
}

export function hutch(g: Node, m: Paint) {
  plinth(g, 1.411, .574);
  box(g, 1.31, .749, .433, 0, .098, 0, m.walnut);
  plinth(g, 1.415, .572, .795);
  for (const s of sides) {
    const door = group(g, s * .318, .449, .239);
    soft(door, m.oak, 0, 0, 0, .615, .644, .045, .011);
    soft(door, m.walnut, 0, 0, .026, .516, .553, .035, .015);
    panel(door, m.porcelain, 0, 0, .047, .429, .475);
    bead(door, m.gilt, -s * .246, 0, .061, .024);
    box(g, .052, .936, .327, s * .622, .89, -.086, m.oak);
  }
  box(g, 1.24, .915, .042, 0, .879, -.227, m.walnut);
  plinth(group(g, 0, 1.82, -.09), 1.397, .412);
  box(g, 1.254, .041, .352, 0, 1.298, -.073, m.oak);
  for (let i = -1; i <= 1; i++) {
    const plate = group(g, i * .388, 1.527, -.081);
    plate.rotation.x = -.215;
    disk(plate, m.linen, 0, 0, 0, .184);
    disk(plate, m.porcelain, 0, 0, .003, .153);
    hoop(plate, 0, 0, 0, .173, .007);
    flower(plate, 0, 0, .007, .06);
    for (const s of sides) cup(g, m, i * .388 + s * .097, 1.34, .034);
  }
  for (let j = -2; j <= 2; j++) vase(g, m.porcelain, j * .251, .902, -.07, .337 - Math.abs(j) * .047);
}

export function fountain(g: Node, m: Paint) {
  turned(g, m.marble, 0, 0, 0, [[.372, 0], [.387, .051], [.311, .102], [.199, .131], [.19, .185], [.256, .253], [.471, .279],
  [.548, .358], [.577, .442], [.574, .478], [.514, .478], [.487, .374], [.21, .306]]);
  drum(g, .522, .491, .028, 0, .401, 0, m.jade, 48);
  for (const [y, r] of [[.067, .376], [.256, .264], [.441, .581], [.482, .545]]) rim(g, y, r);
  turned(g, m.marble, 0, .423, 0, [[.117, 0], [.086, .067], [.063, .218], [.154, .273], [.243, .301], [.285, .383], [.261, .383], [.226, .331], [0, .299]]);
  drum(g, .263, .234, .024, 0, .758, 0, m.jade, 36);
  rim(g, .802, .28);
  for (let j = 0; j < 16; j++) {
    const stem = group(g, 0, 0, 0);
    stem.rotation.y = j * tau / 16;
    flower(stem, 0, .376, .568, .047, 6);
    if (j % 2 === 0) {
      const pad = group(stem, 0, .437, .327 + .062 * Math.sin(j * 4));
      bead(pad, m.leaf, 0, 0, 0, .089).scale.y = .103;
      for (let i = 0; i < 7; i++) {
        const petal = group(pad, 0, .016, 0);
        petal.rotation.y = i * tau / 7;
        bead(petal, j % 4 ? m.linen : m.berry, 0, .019, .028, .023).scale.set(.67, 1.34, 1.21);
      }
      bead(pad, m.gilt, 0, .041, 0, .019);
    }
    if (j % 4 === 1) cord(stem, m.glass, .008, [[0, .798, .267], [0, .806, .319], [0, .713, .372], [0, .433, .423]]);
  }
  vase(g, m.brass, 0, .772, 0, .23);
  bead(g, m.jewel, 0, 1.027, 0, .048);
}

export function music(g: Node, m: Paint) {
  for (const s of sides) for (const t of sides) leg(g, s * .34, t * .196, .687);
  plinth(g, .89, .568, .675);
  soft(g, m.walnut, 0, .884, 0, .733, .228, .441, .022);
  drawerFront(g, m);
  const lid = group(g, 0, .985, -.212);
  lid.rotation.x = -.289;
  soft(lid, m.walnut, 0, .202, 0, .731, .444, .054, .018);
  panel(lid, m.brocade, 0, .202, .031, .668, .386);
  hoop(lid, 0, .22, .033, .136, .01);
  flower(lid, 0, .22, .044, .111, 12);
  bar(g, m.brass, .073, [-.282, 1.043, .075], [.031, 1.043, .075]);
  for (let i = 0; i < 20; i++) {
    const x = -.261 + i * .014;
    box(g, .007, .029, .132, x, 1.018, -.058, m.gilt);
    bead(g, m.bronze, x, 1.099, .06 + .022 * (i % 3), .009);
  }
  const bird = group(g, .188, 1.037, .038);
  drum(bird, .056, .087, .083, 0, -.047, 0, m.brass);
  bead(bird, m.gilt, 0, .084, 0, .076).scale.x = 1.29;
  bead(bird, m.gilt, -.064, .155, 0, .049);
  bead(bird, m.ebony, -.084, .169, .04, .008);
  bar(bird, m.bronze, .011, [-.098, .157, 0], [-.149, .147, 0]);
  for (const s of sides) bead(bird, m.bronze, .047, .107, s * .062, .046).scale.set(1.65, 1, .43);
  bead(bird, m.gilt, .114, .089, 0, .022).scale.x = 3;
  for (const s of sides) {
    const wing = group(bird, .027, .11, .051 * s);
    wing.rotation.z = .48;
    for (let i = 0; i < 4; i++) {
      const plume = bead(wing, i % 2 ? m.jade : m.teal, .018 * i, .037 - .019 * i, .034 * s, .012);
      plume.scale.set(4, 1, .7);
    }
  }
}

function drawerFront(g: Node, m: Paint) {
  for (const y of [.811, .964]) box(g, .71, .009, .457, 0, y, 0, m.brass);
  for (let i = -3; i <= 3; i++) flower(g, i * .09, .887, .229, .038);
  hoop(g, .396, .895, 0, .049, .009).rotation.y = tau / 4;
  bar(g, m.brass, .012, [.356, .894, 0], [.424, .894, 0]);
}

export function mosaic(g: Node, m: Paint) {
  turned(g, m.walnut, 0, 0, 0, [[.221, 0], [.229, .061], [.127, .126], [.063, .21], [.092, .282], [.069, .328], [.048, .506], [.104, .627], [.267, .707]]);
  for (let i = 0; i < 4; i++) {
    const foot = group(g, 0, 0, 0);
    foot.rotation.y = i * tau / 4;
    cord(foot, m.oak, .041, [[0, .043, .411], [0, .071, .376], [0, .081, .208], [0, .192, .074]]);
    bead(foot, m.brass, 0, .05, .414, .043);
  }
  drum(g, .539, .503, .08, 0, .704, 0, m.oak, 64);
  disk(g, m.compass, 0, .787, 0, .499).rotation.x = -tau / 4;
  for (const [y, r] of [[.077, .207], [.284, .092], [.623, .109], [.716, .513], [.773, .54], [.787, .49]]) rim(g, y, r);
  for (let i = 0; i < 40; i++) bead(g, m.gilt, .524 * Math.sin(tau * i / 40), .743, .524 * Math.cos(tau * i / 40), .009);
}
