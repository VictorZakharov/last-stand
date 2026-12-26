// The six original commissions keep their footprints and surface heights in old saves.
import { Node } from '../../../engine/api/index.ts';
import { box, drum, keepApart } from '../../../world/rooms';
import { bar, bead, cord, disk, drawer, flower, group, hoop, leg, orrery, panel, rim, sides, soft, tau, turned, type Paint } from './joineryKit';

export function trestle(g: Node, m: Paint): void {
  for (const s of sides) {
    const x = s * .55;
    soft(g, m.walnut, x, .084, 0, .15, .092, .76, .025);
    for (const k of sides) box(g, .135, .047, .13, x, 0, .29 * k, m.oak);
    turned(g, m.oak, x, .11, 0, [[.12, 0], [.12, .05], [.08, .1], [.063, .21], [.095, .34],
    [.09, .39], [.067, .45], [.1, .51], [.095, .57]]);
    box(g, .14, .08, .74, x, .666, 0, m.walnut);
    box(g, .024, .13, .035, s * .671, .2, 0, m.walnut).rotation.z = s * .13;
    soft(g, m.oak, s * .781, .779, 0, .102, .07, .841, .009);
    for (const y of [.193, .215, .479, .608]) drum(g, .091, .091, .012, x, y, 0, m.brass, 20);
    for (const t of sides) {
      cord(g, m.walnut, .035, [[x, .343, 0], [x, .504, t * .117], [x, .639, t * .319], [x, .701, t * .35]]);
      bar(g, m.walnut, .034, [x, .34, 0], [s * .222, .694, 0]);
      soft(g, m.oak, x, .119, .272 * t, .169, .047, .159, .02);
    }
    for (const z of [-.32, -.15, .15, .32]) drum(g, .012, .012, .005, s * .78, .813, z, m.walnut);
  }
  box(g, 1.4, .082, .065, 0, .23, 0, m.oak);
  for (let i = -2; i <= 2; i++) box(g, 1.46, .07, .165, 0, .744, i * .168, m.oak, false);
  box(g, .46, .006, .854, 0, .814, 0, m.velvet);
  panel(g, m.brocade, 0, .821, 0, .35, .86).rotation.x = -tau / 4;
  for (const s of sides) {
    const edge = group(g, s * .485, .816, 0);
    edge.rotation.x = -tau / 4;
    for (const u of sides) {
      bar(edge, m.brass, .003, [-.213, u * .367, 0], [.213, u * .367, 0]);
      flower(edge, .185 * s, u * .316, 0, .039);
    }
    soft(g, m.walnut, 0, .687, .349 * s, 1.271, .107, .08, .016);
    for (const t of sides) {
      const a = group(g, t * .441, .689, s * .39);
      if (s < 0) a.rotation.y = Math.PI;
      flower(a, 0, 0, .004, .047);
      for (const k of sides) cord(a, m.brass, .005, [[k * .042, 0, 0], [k * .117, .028, 0], [k * .158, -.016, 0], [k * .129, -.015, 0]]);
    }
    panel(g, m.brocade, 0, .725, .43 * s, .35, .18).rotation.y = s > 0 ? 0 : Math.PI;
  }
  for (const s of sides) {
    box(g, .46, .19, .01, 0, .63, s * .423, m.velvet);
    for (const t of sides) {
      box(g, .012, .003, .84, s * (.186 + t * .018), .82, 0, m.linen);
      box(g, .442, .009, .005, 0, .67 + t * .016, .43 * s, m.linen);
    }
    for (let i = -8; i <= 8; i++) drum(g, .004, .008, .045, i * .026, .59, s * .423, m.linen, 6);
  }
}

export function atlas(g: Node, m: Paint): void {
  box(g, 1.15, 1.42, .042, 0, .08, -.21, m.walnut);
  for (const s of sides) {
    box(g, .081, 1.47, .445, s * .57, .06, 0, m.walnut);
    for (const t of sides) box(g, .009, 1.37, .01, s * .57 + .022 * t, .12, .223, m.brass);
    drawer(g, s * .264, .222, .195, .512, .207);
    const post = group(g, s * .57, 0, .216);
    turned(post, m.oak, 0, .113, 0, [[.053, 0], [.053, .08], [.032, .12], [.026, 1.23], [.044, 1.29], [.048, 1.365]]);
    for (const y of [.189, .224, 1.34, 1.39]) rim(post, y, .041, .007);
    for (const k of sides) {
      soft(g, m.oak, .613 * s, .78, .173 * k, .023, 1.298, .048, .009);
      box(g, .014, 1.3, .01, s * .626, .235, k * .169, m.brass);
    }
    for (let i = 0; i < 3; i++) {
      const y = .54 + i * .368;
      const motif = group(g, s * .617, y, 0);
      motif.rotation.y = s * Math.PI / 2;
      flower(motif, 0, 0, 0, .091);
      hoop(motif, 0, 0, 0, .109, .005);
    }
  }
  for (const y of [0, 1.48]) {
    box(g, 1.248, .063, .474, 0, y, 0, m.walnut);
    box(g, 1.264, .014, .49, 0, y + .063, 0, m.brass);
    soft(g, m.oak, 0, y + .092, 0, 1.312, .04, .522, .013);
  }
  for (let i = -11; i <= 11; i++) box(g, .029, .038, .038, i * .049, 1.479, .22, m.oak);
  const skins = [m.teal, m.leather, m.blue, m.berry, m.walnut, m.jade, m.terra];
  for (let j = 0; j < 3; j++) {
    const y = .34 + j * .377;
    box(g, 1.09, .038, .45, 0, y, 0, m.oak);
    box(g, 1.074, .008, .009, 0, y + .014, .228, m.brass);
    for (let i = 0; i < 12; i++) {
      const x = -.47 + .085 * i, h = .212 + (i * 5 + j * 3) % 7 * .015;
      const z = .023 + .009 * Math.sin(i + j);
      const cover = skins[(i * 3 + j + Math.floor(i / 3)) % skins.length];
      const base = y + .038;
      box(g, .069, h - .012, .276, x, base + .006, z, m.linen);
      for (const s of sides) box(g, .006, h, .287, x + .037 * s, base, z, cover);
      soft(g, cover, x, base + h / 2, z + .132, .081, h, .04, .014);
      for (const t of [.09, .89]) box(g, .062, .004, .006, x, base + t * h, z + .152, m.gilt);
      box(g, .025, .025, .005, x, base + .32 * h, z + .153, m.brass).rotation.z = .785;
      for (const band of [.19, .78]) box(g, .069, .01, .007, x, y + .038 + band * h, z + .149, m.brass);
      panel(g, i % 3 ? m.letter : m.inlay, x, base + .57 * h, z + .154, .047, h * .246);
      if ((i + j) % 4 === 1) box(g, .016, h * .16, .008, x - .018, base + .82 * h, z + .153, m.berry);
    }
  }
  orrery(g, .85, 1.592);
}

export function lodge(g: Node, m: Paint): void {
  soft(g, m.walnut, 0, .28, 0, 1.105, .51, .59, .048);
  for (let i = -2; i <= 2; i++) box(g, 1.065, .087, .61, 0, .052 + (i + 2) * .093, 0, m.leather);
  soft(g, m.leather, 0, .55, 0, 1.122, .122, .627, .034);
  box(g, 1.115, .019, .627, 0, .49, 0, m.brass);
  for (const s of sides) {
    box(g, .083, .606, .637, .343 * s, .014, 0, m.walnut);
    for (const k of sides) {
      for (let i = 0; i < 5; i++) bead(g, m.brass, s * .341, .096 + .112 * i, .318 * k, .011);
      box(g, .078, .56, .076, s * .512, 0, .268 * k, m.brass);
    }
    const roll = drum(g, .126, .126, .04, s * .28, .715, -.056, m.leather, 24);
    roll.rotation.z = Math.PI / 2;
    const rim = hoop(g, s * .436, .735, -.056, .069, .012);
    rim.rotation.y = Math.PI / 2;
  }
  drum(g, .12, .12, .867, 0, .301, -.056, m.plaid, 36).rotation.z = Math.PI / 2;
  for (const s of sides) {
    const side = group(g, s * .558, .278, 0);
    side.rotation.y = s * tau / 4;
    cord(side, m.bronze, .022, [[-.139, .022, .017], [-.11, -.049, .054], [0, -.072, .073], [.11, -.049, .054], [.139, .022, .017]]);
    for (const t of sides) {
      flower(side, t * .14, .023, .013, .047);
      box(g, .096, .069, .012, s * .499, .535, t * .318, m.gilt);
      box(g, .107, .074, .012, s * .499, .017, t * .31, m.gilt);
      box(g, .012, .512, .012, s * .343 + t * .027, .052, .322, m.bronze);
    }
    const buckle = group(g, s * .344, .365, .333);
    for (const k of sides) {
      box(buckle, .113, .012, .016, 0, k * .057, 0, m.brass);
      box(buckle, .012, .116, .016, k * .051, -.056, 0, m.brass);
    }
    box(buckle, .009, .073, .01, 0, -.013, .01, m.gilt);
    soft(g, m.leather, s * .28, .734, .07, .04, .057, .023, .008);
    bead(g, m.gilt, s * .28, .728, .086, .011);
    // The rolled blanket shows a spiral at both ends.
    const end = group(g, s * .436, .735, -.056);
    end.rotation.y = s * tau / 4;
    cord(end, m.linen, .004, Array.from({ length: 26 }, (_, i) => [(.018 + i * .0036) * Math.cos(i * .6), (.018 + i * .0036) * Math.sin(i * .6), .003]));
  }
  for (const s of sides) {
    const front = group(g, 0, .265, s * .308);
    front.rotation.y = s > 0 ? 0 : Math.PI;
    soft(front, m.bronze, 0, 0, 0, .496, .231, .012, .006);
    panel(front, m.inlay, 0, 0, .008, .481, .215);
    disk(front, m.compass, 0, 0, .011, .102);
    hoop(front, 0, 0, .012, .101, .006);
    for (const t of sides) {
      for (let i = 0; i < 8; i++) {
        box(front, .044, .004, .004, t * (.062 + i * .056), -.169, 0, m.linen);
      }
      for (const y of [-.205, .26]) bead(front, m.bronze, t * .499, y, .017, .013);
    }
  }
  const lid = group(g, 0, .612, .199);
  lid.rotation.x = -tau / 4;
  panel(lid, m.inlay, 0, 0, 0, .523, .122);
  for (const s of sides) {
    for (const t of sides) {
      bar(lid, m.bronze, .004, [s * .263, t * .067, 0], [0, t * .067, 0]);
      bead(lid, m.brass, s * .487, t * .059, 0, .012);
    }
  }
  soft(g, m.brass, 0, .466, .317, .14, .162, .026, .012);
  hoop(g, 0, .437, .345, .048);
  bead(g, m.walnut, 0, .486, .342, .02);
}

export function beacon(g: Node, m: Paint, live = false): void {
  turned(g, m.ebony, 0, 0, 0, [[.25, 0], [.25, .048], [.22, .079], [.2, .122], [.086, .194],
  [.063, .302], [.05, .624], [.066, .75], [.12, .81], [.163, .852], [.185, .88], [.17, .91], [0, .914]]);
  for (const [y, r] of [[.052, .25], [.125, .199], [.3, .073], [.733, .078], [.885, .19]]) {
    drum(g, r, r, .023, 0, y, 0, m.brass, 24);
  }
  for (let i = 0; i < 8; i++) {
    const vane = group(g, 0, 0, 0);
    vane.rotation.y = tau * i / 8;
    cord(vane, m.brass, .01, [[0, .105, .209], [0, .19, .116], [0, .412, .053], [0, .652, .055], [0, .811, .13]]);
    bead(vane, m.jewel, 0, .131, .19, .027).scale.set(1, 1.3, .65);
    cord(vane, m.gilt, .009, [[0, .861, .173], [0, .936, .213], [0, 1.04, .227], [0, 1.086, .193]]);
    cord(vane, m.bronze, .011, [[0, 1.31, .241], [0, 1.414, .176], [0, 1.502, .04]]);
    bead(vane, m.brass, 0, 1.173, .26, .022);
    cord(vane, m.brass, .005, [[0, 1.312, .222], [.088, 1.222, .222], [.161, 1.312, .161]]);
    bar(vane, m.brass, .004, [0, 1.157, .26], [0, 1.071, .26]);
    turned(vane, m.jewel, 0, .982, .26, [[0, 0], [.023, .045], [0, .09]]);
  }
  rim(g, 1.137, .262, .005);
  rim(g, 1.199, .262, .005);
  const gem = group(g, 0, .926, 0);
  drum(gem, .112, 0, .144, 0, 0, 0, m.jewel, 6);
  drum(gem, .103, .112, .219, 0, .144, 0, m.jewel, 6);
  drum(gem, 0, .103, .135, 0, .363, 0, m.jewel, 6);
  gem.name = 'Vesper crystal';
  if (live) keepApart(gem, true);
  for (let i = 0; i < 4; i++) {
    const a = i * tau / 4;
    const ring = group(g, 0, 1.167, 0);
    ring.name = 'Vesper ring ' + i;
    const cage = hoop(ring, 0, 0, 0, .255, .012);
    cage.scale.y = 1.23;
    cage.rotation.y = a * .5;
    if (live) keepApart(ring, true);
    bead(g, m.jewel, .255 * Math.cos(a), 1.17, .255 * Math.sin(a), .029);
  }
  hoop(g, 0, 1.17, 0, .263, .012).rotation.x = Math.PI / 2;
  bead(g, m.brass, 0, 1.485, 0, .046);
  turned(g, m.brass, 0, 1.512, 0, [[.034, 0], [.022, .032], [0, .121]]);
}

export function consoleTable(g: Node, m: Paint): void {
  for (const s of sides) {
    for (const k of sides) leg(g, .576 * s, k * .192, .77);
    box(g, 1.255, .16, .056, 0, .666, s * .19, m.ebony);
    box(g, .062, .16, .4, s * .58, .666, 0, m.walnut);
    for (const z of sides) {
      // A raised panel on each side of the fan, edged in gold leaf.
      soft(g, m.walnut, s * .383, .737, z * .224, .392, .103, .02, .008);
      for (const t of sides) box(g, .36, .006, .007, .383 * s, .734 + t * .039, z * .238, m.brass);
    }
    for (const y of [.665, .8]) box(g, 1.26, .013, .012, 0, y, s * .221, m.brass);
    for (let i = -4; i <= 4; i++) {
      const a = i * .296;
      box(g, .016, .138, .017, Math.sin(a) * .145, .723 - Math.cos(a) * .131, .242 * s, m.brass).rotation.z = a;
    }
    hoop(g, 0, .726, s * .247, .085);
    bead(g, m.brass, 0, .726, s * .251, .068).scale.z = .36;
    for (let k = 0; k < 6; k++) {
      box(g, .034, .034, .012, s * (.224 + .06 * k), .722, .24, m.brass).rotation.z = Math.PI / 4;
    }
  }
  for (const s of sides) {
    for (const t of sides) {
      const knee = group(g, t * .576, 0, s * .192);
      cord(knee, m.brass, .016, [[0, .38, 0], [-t * .047, .52, 0], [-t * .151, .639, 0], [-t * .23, .672, 0]]);
      cord(knee, m.bronze, .024, [[0, .416, 0], [t * .035, .549, 0], [t * .013, .664, 0]]);
      flower(knee, 0, .713, s * .052, .062);
      rim(knee, .114, .042, .006);
      rim(knee, .475, .057, .008);
    }
    for (const t of sides) {
      const curl = group(g, t * .362, .73, s * .239);
      cord(curl, m.gilt, .006, [[-.138, 0, 0], [-.09, .029, 0], [0, -.022, 0], [.092, .034, 0], [.126, -.011, 0], [.103, -.019, 0]]);
    }
  }
  soft(g, m.walnut, 0, .839, 0, 1.31, .047, .49, .014);
  box(g, 1.351, .017, .532, 0, .862, 0, m.brass);
  soft(g, m.marble, 0, .909, 0, 1.41, .062, .59, .022);
  for (const s of sides) {
    for (const t of sides) {
      const inlay = group(g, s * .522, .942, t * .153);
      inlay.rotation.x = -tau / 4;
      flower(inlay, 0, 0, 0, .072);
      hoop(inlay, 0, 0, 0, .084, .004);
    }
    const band = group(g, 0, .942, .211 * s);
    band.rotation.x = -tau / 4;
    for (const t of sides) panel(band, m.inlay, .21 * t, 0, 0, .42, .048);
    box(g, 1.308, .002, .008, 0, .94, s * .25, m.brass);
    box(g, .008, .002, .502, s * .65, .94, 0, m.brass);
  }
}
