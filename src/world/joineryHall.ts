// These three displays are sculptures. They never own or refer to a player's items.
import type { Node } from '../engine/api/index.ts';
import { box, drum } from './rooms';
import {
  bar, bead, cord, drawer, flower, group, hoop, leg, panel, plinth, rim,
  sides, soft, tau, turned, type Paint,
} from './joineryKit';

function regalia(g: Node, m: Paint, variant: number) {
  const gem = [m.jade, m.berry, m.jewel][variant], trim = variant === 1 ? m.bronze : m.brass;
  const silver = group(g, 0, 0, 0);
  silver.rotation.y = tau / 8;
  drum(silver, .066, 0, .187, 0, 0, 0, m.steel, 4);
  drum(silver, .083, .066, .642, 0, .187, 0, m.steel, 4);
  silver.scale.z = .34;
  for (const s of sides) {
    bar(g, trim, .004, [0, .173, .016 * s], [0, .791, .022 * s]);
    const y = variant === 1 ? -.079 : .075;
    cord(g, trim, .019, [[0, .829, 0], [.075 * s, .822, 0], [.134 * s, .829 + y * .54, 0], [.169 * s, .829 + y * .44, 0]]);
    bead(g, gem, .166 * s, .829 + y * .44, 0, .019);
    for (let i = 0; i < 3; i++) {
      const petal = bead(g, trim, s * (.026 + .017 * i), .766 + .015 * i, .022, .011);
      petal.scale.y = 2.77;
      petal.rotation.z = .59 * s;
    }
  }
  drum(g, .021, .026, .221, 0, .828, 0, m.ebony);
  for (let i = 0; i < 7; i++) rim(g, .864 + .027 * i, .025, .004);
  bead(g, trim, 0, 1.071, 0, .045).scale.y = 1.29;
  bead(g, gem, 0, 1.072, .031, .023);
  hoop(g, 0, .819, .024, .045, .011);
  bead(g, gem, 0, .819, .026, .041);
}

export function rack(g: Node, m: Paint) {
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
  }
  for (const y of [.195, .991, 1.398]) {
    soft(g, m.walnut, 0, y, -.012, 1.302, .101, .148, .015);
    for (let j = -1; j <= 1; j++) panel(g, m.inlay, .394 * j, y, .064, .394, .073);
  }
  for (let i = -1; i <= 1; i++) {
    const mount = group(g, .39 * i, .243, .134);
    mount.scale.y = i === 0 ? .99 : .917;
    regalia(mount, m, i + 1);
    for (const s of sides) bar(g, m.bronze, .013, [.39 * i + s * .077, .963, .04], [.39 * i + s * .077, .988, .172]);
  }
  for (const s of sides) cord(g, m.brass, .014, [[0, 1.529, 0], [s * .26, 1.481, 0], [s * .56, 1.432, 0]]);
  flower(g, 0, 1.489, .024, .089, 12);
}

export function reliquary(g: Node, m: Paint) {
  for (const s of sides) {
    for (const t of sides) leg(g, s * .639, t * .213, .642);
    drawer(g, s * .354, .667, .229, .691, .17);
    bar(g, m.oak, .024, [s * .64, .263, -.213], [s * .64, .263, .213]);
  }
  soft(g, m.walnut, 0, .669, 0, 1.433, .175, .457, .021);
  plinth(g, 1.562, .618, .747);
  const casework = group(g, 0, 1.079, -.03);
  casework.rotation.x = -.54;
  soft(casework, m.walnut, 0, 0, -.075, 1.484, .568, .072, .024);
  soft(casework, m.velvet, 0, 0, -.024, 1.407, .504, .051, .022);
  for (const s of sides) {
    for (const t of sides) {
      box(casework, 1.451, .028, .036, 0, s * .259 - .014, t * .088 + .058, m.brass);
      box(casework, .028, .544, .032, s * .713, -.272, t * .088 + .058, m.brass);
      bar(casework, m.brass, .016, [s * .712, t * .258, -.029], [s * .712, t * .258, .15]);
      flower(casework, s * .657, t * .198, .01, .039);
    }
    panel(casework, m.pane, s * .71, 0, .056, .17, .511).rotation.y = s * tau / 4;
    panel(casework, m.pane, 0, .254 * s, .056, 1.407, .164).rotation.x = -s * tau / 4;
    soft(casework, m.bronze, .321 * s, -.026, .034, .046, .113, .073, .015);
  }
  panel(casework, m.pane, 0, 0, .148, 1.411, .512);
  const mount = group(casework, -.635, 0, .077);
  mount.rotation.z = -tau / 4;
  mount.scale.setScalar(1.13);
  regalia(mount, m, 2);
  soft(g, m.brass, 0, .816, .314, .264, .074, .019, .009);
  panel(g, m.inlay, 0, .816, .326, .234, .06);
}

export function armour(g: Node, m: Paint) {
  plinth(g, .924, .618);
  turned(g, m.walnut, 0, .104, 0, [[.219, 0], [.218, .05], [.112, .116], [.056, .196], [.044, 1.21], [.083, 1.3]]);
  for (const y of [.233, .32, .554]) rim(g, y, y === .233 ? .114 : .059);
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
  for (let i = -3; i <= 3; i++) {
    const x = i * .014;
    cord(helm, i % 2 ? m.berry : m.velvet, .023, [[0, .154, 0], [x, .328 - Math.abs(x), -.031],
      [x * 1.3, .339 - Math.abs(x), -.156], [x * 1.42, .201, -.276], [x * 1.22, .131 - x, -.27]]);
  }
}
