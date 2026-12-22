// Shop portraits include sample gear. Installed versions mount the owner's gear separately.
import type { Node } from '../../../engine/api/index.ts';
import { showcaseSword } from '../../../world/merchantWares';
import { box, drum } from '../../../world/rooms';
import {
  bar, bead, cord, drawer, flower, group, leg, panel, plinth, rim,
  sides, soft, tau, turned, type Paint,
} from './joineryKit';

function display(g: Node, m: Paint, variant: number, y: number, z: number, size: number) {
  const gold = variant === 1 ? m.gilt : m.brass;
  const ruby = [m.jade, m.berry, m.blue][variant];
  showcaseSword(g, {
    steel: m.polish, blade: m.polish, dark: m.slate, brass: gold, wood: m.oak, engraved: gold,
    leather: gold, leatherDark: m.leather, glow: variant === 1 ? m.blue : m.slate,
  }, { gold, ruby, sapphire: m.jade }, 0, y, z, size);
}

export function rack(g: Node, m: Paint, live = false) {
  plinth(g, 1.42, .53);
  soft(g, m.walnut, 0, .756, -.136, 1.284, 1.342, .086, .02);
  for (let i = -6; i <= 6; i++) box(g, .086, 1.23, .027, .093 * i, .149, -.09, m.oak);
  for (const s of sides) {
    const upright = group(g, .635 * s, .102, 0);
    turned(upright, m.walnut, 0, 0, 0, [[.075, 0], [.062, .16], [.046, .233], [.042, 1.14], [.064, 1.22], [.062, 1.31]]);
    for (const y of [.061, .175, 1.193, 1.298]) rim(upright, y, .064);
    bead(upright, m.brass, 0, 1.354, 0, .051);
    cord(upright, m.walnut, .033, [[0, .51, 0], [0, .246, .051], [0, .07, .212], [0, 0, .226]]);
    bar(g, m.brass, .009, [-.65, .142, s * .14], [.65, .142, s * .14]);
    bar(g, m.brass, .009, [s * .59, .1, .14], [s * .59, .142, .14]);
  }
  for (const y of [.195, 1.081, 1.398]) {
    soft(g, m.walnut, 0, y, -.012, 1.302, .101, .148, .015);
    for (let j = -1; j <= 1; j++) panel(g, m.inlay, .394 * j, y, .064, .394, .073);
  }
  for (let i = -1; i <= 1; i++) {
    const bay = group(g, .39 * i, 0, 0);
    soft(bay, m.ebony, 0, .767, -.037, .369, 1.128, .048, .016);
    soft(bay, i === 0 ? m.velvet : m.peacock, 0, .767, -.009, .326, 1.102, .016, .008);
    for (const s of sides) {
      bar(bay, m.brass, .005, [s * .168, .24, .005], [s * .168, 1.31, .005]);
      cord(bay, m.brass, .006, [[s * .169, .433, .012], [s * .123, .336, .012], [s * .063, .311, .012], [s * .087, .369, .012]]);
      flower(bay, s * .123, .289, .013, .028);
    }
    if (live) {
      for (const s of sides) bar(bay, m.brass, .012, [0, .786 + s * .24, .002], [0, .786 + s * .24, .147]);
    } else display(bay, m, i + 1, 1.081, .067, i === 0 ? .899 : .863);
  }
  for (const s of sides) cord(g, m.brass, .014, [[0, 1.529, 0], [s * .26, 1.481, 0], [s * .56, 1.432, 0]]);
  flower(g, 0, 1.489, .024, .089, 12);
}

export const CASE_TILT = -.54;

export function reliquary(g: Node, m: Paint, live = false) {
  for (const s of sides) {
    for (const t of sides) leg(g, s * .639, t * .213, .642);
    drawer(g, s * .354, .667, .229, .691, .17);
    bar(g, m.oak, .024, [s * .64, .263, -.213], [s * .64, .263, .213]);
  }
  soft(g, m.walnut, 0, .669, 0, 1.433, .175, .457, .021);
  plinth(g, 1.562, .618, .747);
  const antique = m.brass.clone();
  antique.roughness = .68;
  antique.color.setHex(0xb78443);
  const casework = group(g, 0, 1.079, -.03);
  casework.rotation.x = CASE_TILT;
  soft(casework, m.walnut, 0, 0, -.075, 1.484, .568, .072, .024);
  soft(casework, m.velvet, 0, 0, -.024, 1.407, .504, .051, .022);
  for (const s of sides) {
    for (const t of sides) {
      box(casework, 1.451, .028, .036, 0, s * .259 - .014, t * .124 + .094, antique);
      box(casework, .028, .544, .032, s * .713, -.272, t * .124 + .094, antique);
      bar(casework, m.brass, .016, [s * .712, t * .258, -.029], [s * .712, t * .258, .221]);
      flower(casework, s * .657, t * .198, .01, .039);
    }
    panel(casework, m.pane, s * .71, 0, .094, .246, .511).rotation.y = s * tau / 4;
    panel(casework, m.pane, 0, .254 * s, .094, 1.407, .246).rotation.x = -s * tau / 4;
    for (const t of sides) {
      bar(casework, m.gilt, .004, [s * .62, t * .186, .006], [0, t * .186, .006]);
      cord(casework, m.brass, .005, [[s * .652, .042 * t, .009], [s * .589, t * .128, .009],
        [s * .475, t * .171, .009], [s * .518, t * .114, .009], [s * .568, t * .15, .009]]);
      soft(casework, m.bronze, .503 * s, t * .259, .221, .113, .041, .022, .007);
      bead(casework, m.gilt, s * .503, t * .259, .236, .009);
    }
  }
  panel(casework, m.pane, 0, 0, .22, 1.411, .512);
  if (!live) {
    const mount = group(casework, .329, 0, .006);
    mount.rotation.z = -tau / 4;
    display(mount, m, 1, 0, 0, .997);
  }
  soft(g, m.brass, 0, .816, .314, .264, .074, .019, .009);
  panel(g, m.inlay, 0, .816, .326, .234, .06);
}

export function armour(g: Node, m: Paint, live = false) {
  plinth(g, .924, .618);
  turned(g, m.walnut, 0, .104, 0, [[.219, 0], [.218, .05], [.112, .116], [.056, .196], [.044, 1.21], [.083, 1.3]]);
  for (const y of [.233, .32, .554]) rim(g, y, y === .233 ? .114 : .059);
  if (live) {
    for (const s of sides) {
      cord(g, m.walnut, .045, [[0, 1.351, 0], [s * .19, 1.318, 0], [s * .299, 1.241, 0], [s * .334, .951, 0]]);
      bead(g, m.brass, s * .334, .951, 0, .049);
    }
    turned(g, m.walnut, 0, 1.38, 0, [[.069, 0], [.076, .14], [.093, .2], [.077, .248], [0, .264]]);
    const form = group(g, 0, 0, 0);
    form.scale.z = .68;
    turned(form, m.ebony, 0, .892, 0, [[.091, 0], [.122, .121], [.106, .227], [.142, .379], [.109, .462], [.064, .479]]);
    for (const s of sides) {
      for (const h of [1.054, 1.102, 1.15]) rim(group(g, s * .331, 0, 0), h, .047, .006);
    }
    rim(g, 1.491, .078);
    return;
  }
  const torso = group(g, 0, .608, 0);
  torso.scale.z = .73;
  turned(torso, m.slate, 0, 0, 0, [[.295, 0], [.181, .29], [.232, .496], [.286, .612], [.14, .818]]);
  for (let i = 0; i < 5; i++) {
    const y = i * .059, r = .308 - i * .023;
    drum(torso, r - .039, r, .078, 0, y, 0, m.steel, 26);
    rim(torso, y, r, .007);
  }
  drum(torso, .203, .217, .067, 0, .288, 0, m.leather, 24);
  soft(torso, m.brass, 0, .322, .214, .128, .085, .044, .012);
  turned(torso, m.steel, 0, .353, 0, [[.207, 0], [.239, .118], [.299, .238], [.277, .32], [.136, .453]]);
  for (const s of sides) {
    const shoulder = group(g, s * .304, 1.122, 0);
    shoulder.rotation.z = s * .279;
    for (let i = 0; i < 3; i++) {
      const r = .128 + i * .011;
      drum(shoulder, r - .024, r, .081, 0, .066 * i, 0, m.slate, 18);
      rim(shoulder, .066 * i, r, .007);
    }
    bead(shoulder, m.steel, 0, .196, 0, .129).scale.y = .71;
    flower(shoulder, 0, .149, .145, .052);
    for (let j = 0; j < 3; j++) {
      const y = 1.074 + j * .053;
      cord(g, m.brass, .008, [[0, y, .196], [s * .097, y + .043, .205], [s * .19, y + .084, .168], [s * .224, y + .115, .106]]);
    }
  }
  const mantle = group(g, 0, 1.313, -.143);
  for (let k = -6; k <= 6; k++) {
    const pleat = group(mantle, k * .05, 0, 0);
    cord(pleat, k % 2 ? m.berry : m.velvet, .047, [[0, 0, 0], [k * .002, -.305, -.053], [k * .005, -.71, -.075],
      [k * .008, -.936 + .014 * Math.abs(k), -.079]]);
  }
  flower(g, 0, 1.197, .222, .092, 10);
  bead(g, m.jewel, 0, 1.197, .23, .027);
  for (const y of [1.362, 1.398, 1.438]) drum(g, .111, .155, .059, 0, y, 0, m.slate, 24);
  const helm = group(g, 0, 1.571, 0);
  const shell = group(helm, 0, 0, 0);
  shell.scale.z = 1.09;
  turned(shell, m.steel, 0, 0, 0, [[.135, -.134], [.151, -.082], [.152, .049], [.13, .103],
    [.094, .145], [.049, .164], [0, .174]]);
  for (const [y, r] of [[-.129, .137], [.048, .153], [.107, .129]]) rim(shell, y, r, .006);
  drum(shell, .154, .154, .039, 0, -.002, 0, m.ebony, 32);
  for (let i = 0; i < 12; i++) {
    const rivet = group(shell, 0, 0, 0);
    rivet.rotation.y = tau * i / 12;
    bead(rivet, m.brass, 0, .077, .143, .009);
  }
  for (const s of sides) {
    const cheek = group(helm, s * .121, -.064, .109);
    cheek.rotation.y = s * .913;
    soft(cheek, m.slate, 0, 0, 0, .094, .129, .023, .011);
    flower(cheek, 0, -.004, .014, .035);
    bar(helm, m.brass, .008, [0, .044, .174], [s * .127, .023, .108]);
    for (let i = 0; i < 4; i++) bar(helm, m.slate, .006, [s * (.023 + i * .018), -.033, .171 - .006 * i],
      [s * (.021 + i * .018), -.093, .168 - .006 * i]);
  }
  cord(helm, m.brass, .012, [[0, -.126, .152], [0, -.023, .181], [0, .069, .167], [0, .159, .082], [0, .174, 0]]);
  for (let i = 0; i < 14; i++) {
    const seam = group(torso, 0, 0, 0);
    seam.rotation.y = i * tau / 14;
    for (let j = 0; j < 5; j++) bead(seam, m.bronze, 0, j * .059 + .025, .297 - j * .023, .008);
  }
  // The mantle has an embroidered hem and an independent fastening at each shoulder.
  for (const s of sides) {
    cord(g, m.brass, .006, [[s * .344, 1.313, -.089], [s * .373, .975, -.174],
      [s * .388, .664, -.193], [s * .39, .473, -.176], [s * .223, .429, -.181], [0, .385, -.173]]);
    for (let i = 0; i < 4; i++) {
      const clasp = group(g, .293 * s, 1.174, 0);
      clasp.rotation.y = s * (.21 + i * .399);
      bead(clasp, m.brass, 0, 0, .144, .008);
    }
    bar(g, m.brass, .006, [.09 * s, .687, .196], [.063 * s, .904, .142]);
    const hinge = group(helm, s * .153, -.009, 0);
    hinge.rotation.y = s * tau / 4;
    flower(hinge, 0, 0, 0, .034, 10);
    bead(hinge, m.berry, 0, 0, .007, .012);
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * .014;
    cord(helm, i % 2 ? m.berry : m.velvet, .023, [[0, .154, 0], [x, .328 - Math.abs(x), -.031],
      [x * 1.3, .339 - Math.abs(x), -.156], [x * 1.42, .201, -.276], [x * 1.22, .131 - x, -.27]]);
  }
}
