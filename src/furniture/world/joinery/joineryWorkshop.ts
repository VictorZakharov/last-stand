// Music, textiles and navigation. Each instrument is made in its own local frame.
import type { Node } from '../../../engine/api/index.ts';
import { plane, sphere } from '../../../engine/api/shapes/index.ts';
import { keepApart, box, drum } from '../../../world/rooms';
import {
  bar, bead, cord, disk, flower, group, hoop, leg, panel, part, plinth, rim,
  sides, soft, tau, turned, type Paint,
} from './joineryKit';

export function spinet(g: Node, m: Paint, live = false) {
  for (const s of sides) {
    for (const t of sides) leg(g, .716 * s, .294 * t, .716);
    soft(g, m.walnut, s * .765, .792, 0, .107, .245, .764, .018);
    flower(g, s * .765, .818, .387, .047);
  }
  plinth(g, 1.669, .774, .638);
  soft(g, m.walnut, 0, .787, -.102, 1.546, .139, .519, .023);
  // Fifty-five naturals. The ivory cap overhangs a thinner key stick. A low bevel
  // runs down each ebony sharp, with a longer slope on the player's end.
  const ivory = m.ivory.clone(), ebony = m.ivory.clone();
  ivory.color.setHex(0xb9ad98);
  ivory.roughness = .72;
  ebony.color.setHex(0x201919);
  ebony.roughness = .58;
  soft(g, m.walnut, 0, .732, .253, 1.422, .046, .244, .005);
  soft(g, m.velvet, 0, .799, .177, 1.398, .014, .014, .004);
  for (let i = -10; i <= 44; i++) {
    const x = (i - 17) * .0254;
    const key = group(g, x, .744, .147);
    soft(key, m.ivory, 0, .021, .111, .0239, .026, .219, .0019);
    soft(key, ivory, 0, .0355, .114, .0244, .011, .225, .0023);
    if (live && i >= -2 && i <= 37) {
      key.name = 'Ivory ' + i;
      keepApart(key, true);
    }
    if (![2, 6].includes((i + 14) % 7) && i < 44) {
      const raised = group(g, x + .0127, .744, .147);
      if (live && i >= 0 && i < 37) {
        raised.name = 'Ebony ' + i;
        keepApart(raised, true);
      }
      const sharp = soft(raised, ebony, 0, .051, .078, .0145, .033, .112, .0027);
      const geo = sharp.geometry, p = geo.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const up = p.getY(j) / .033 + .5;
        p.setXYZ(j, p.getX(j) * (1 - .23 * up), p.getY(j), p.getZ(j) - .009 * up * (p.getZ(j) / .112 + .5));
      }
      geo.computeVertexNormals();
    }
    bar(g, m.brass, .0016, [x, .86, .109], [x, .86, -.31 + (i + 10) * .005]);
  }
  bar(g, m.brass, .011, [-.69, .869, -.31], [.69, .869, -.042]);
  soft(g, m.walnut, 0, .867, .143, 1.452, .092, .056, .014);
  for (let i = -1; i <= 1; i++) panel(g, m.inlay, .459 * i, .866, .173, .459, .066);
  // A scalloped gallery with brackets and a gilded key slip.
  for (let j = -2; j <= 2; j++) {
    const bay = group(g, j * .289, .652, .353);
    cord(bay, m.brass, .006, [[-.144, 0, 0], [-.089, -.04, 0], [0, -.057, 0], [.089, -.04, 0], [.144, 0, 0]]);
    flower(bay, 0, -.017, .004, .032);
  }
  for (const s of sides) {
    for (const t of sides) {
      cord(g, m.oak, .019, [[s * .715, .392, t * .294], [s * .668, .531, t * .294],
        [s * .553, .619, t * .294], [s * .409, .641, t * .294]]);
    }
    box(g, 1.382, .005, .008, 0, .74 + .009 * s, .377, m.brass);
  }
  // A low upholstered bench slides out from under the keybed for the seated pose.
  const stool = group(g, 0, 0, .245);
  stool.name = 'Piano bench';
  for (const s of sides) for (const t of sides) leg(stool, s * .236, t * .13, .376);
  soft(stool, m.walnut, 0, .371, 0, .616, .071, .354, .016);
  soft(stool, m.brass, 0, .405, 0, .611, .012, .353, .005);
  soft(stool, m.velvet, 0, .438, 0, .621, .068, .366, .028);
  for (let j = -5; j <= 5; j++) bead(stool, m.gilt, j * .051, .435, .183, .006);
  if (live) keepApart(stool, true);
  const lid = group(g, 0, .865, -.344);
  lid.rotation.x = .394;
  soft(lid, m.walnut, 0, .327, 0, 1.644, .674, .048, .023);
  panel(lid, m.landscape, 0, .335, .026, .79, .531);
  for (const s of sides) {
    soft(lid, m.ebony, .574 * s, .334, .027, .347, .529, .019, .009);
    for (const t of sides) {
      const inset = group(lid, .572 * s, .335 + t * .161, .042);
      inset.rotation.z = t > 0 ? 0 : Math.PI;
      cord(inset, m.gilt, .006, [[-.132, .065, 0], [-.072, -.021, 0], [0, .016, 0], [.081, -.027, 0], [.132, .065, 0]]);
      flower(inset, 0, .017, 0, .051);
    }
    disk(lid, m.silk, .574 * s, .332, .042, .116);
    hoop(lid, .574 * s, .332, .047, .122, .006);
    box(lid, .008, .54, .016, s * .398, .064, .032, m.gilt);
  }
  for (const s of sides) {
    box(lid, 1.54, .01, .014, 0, .33 + s * .275, .03, m.gilt);
    box(lid, .01, .546, .014, s * .763, .061, .03, m.gilt);
    const page = group(g, .116 * s, 1.022, .072);
    page.rotation.x = -.39;
    page.rotation.y = s * -.12;
    soft(page, m.leather, 0, 0, 0, .235, .292, .035, .011);
    panel(page, m.score, 0, 0, .021, .212, .269);
    bar(g, m.brass, .009, [s * .696, .886, .051], [s * .696, 1.327, -.147]);
    bar(g, m.oak, .024, [s * .509, .751, 0], [s * .053, .129, 0]);
    bead(g, m.brass, s * .053, .125, .057, .035).scale.z = 2.5;
  }
}

export function loom(g: Node, m: Paint) {
  for (const s of sides) {
    soft(g, m.walnut, .57 * s, .051, 0, .153, .102, .684, .028);
    soft(g, m.oak, .57 * s, .846, 0, .107, 1.608, .128, .018);
    bar(g, m.walnut, .034, [.57 * s, .061, .263], [.57 * s, .61, 0]);
    bead(g, m.brass, .57 * s, 1.671, 0, .06);
    for (const y of [.339, 1.528]) {
      bar(g, m.brass, .064, [s * .596, y, 0], [s * .667, y, 0]);
      flower(g, s * .57, y, .067, .038);
    }
  }
  for (const y of [.339, 1.528]) bar(g, m.walnut, .061, [-.647, y, 0], [.647, y, 0]);
  for (let i = -21; i <= 21; i++) bar(g, m.linen, .003, [i * .022, 1.07, .059], [i * .022, 1.53, .059]);
  panel(g, m.woven, 0, .728, .064, .863, .789);
  panel(g, m.brocade, 0, .728, .057, .863, .789).rotation.y = Math.PI;
  for (const s of sides) box(g, .048, .79, .015, s * .453, .333, .059, m.brocade);
  for (let i = -16; i <= 16; i++) {
    const x = i * .025;
    bar(g, i % 2 ? m.ivory : m.brass, .004, [x, .348, .071], [x + .003, .293 + .006 * (i % 3), .077]);
  }
  for (const s of sides) {
    for (const t of sides) {
      box(g, .004, 1.03, .008, s * .57 + .031 * t, .405, .066, m.brass);
      flower(g, s * .57, .448 + (t + 1) * .457, .072, .039);
    }
    cord(g, m.berry, .004, [[s * .476, .39, .192], [s * .518, .601, .123], [s * .51, 1.027, .123], [s * .441, 1.14, .104]]);
  }
  soft(g, m.walnut, 0, 1.128, .067, 1.083, .074, .078, .012);
  panel(g, m.inlay, 0, 1.128, .108, 1.011, .06);
  soft(g, m.oak, 0, .246, .161, 1.124, .052, .31, .018);
  for (let i = -2; i <= 2; i++) {
    const spool = group(g, i * .187, .272, .211);
    drum(spool, .049, .049, .197, 0, 0, 0, m.walnut);
    drum(spool, .059, .059, .131, 0, .032, 0, [m.berry, m.linen, m.teal, m.sage, m.blue][i + 2]);
    const thread = Array.from({ length: 56 }, (_, k) => [.06 * Math.cos(k), .036 + k * .0022, .06 * Math.sin(k)]);
    cord(spool, i % 2 ? m.ivory : m.bronze, .002, thread);
    for (const y of [.023, .172]) rim(spool, y, .058, .006);
  }
}

export function wheel(g: Node, m: Paint, live = false) {
  for (const s of sides) for (const t of sides) leg(g, .434 * s, .214 * t, .33);
  soft(g, m.walnut, 0, .343, 0, 1.147, .084, .527, .02);
  panel(g, m.inlay, 0, .343, .266, 1.076, .062);
  const hub = group(g, -.227, .819, 0);
  const fly = group(g, -.227, .819, 0);
  fly.name = 'Flywheel';
  for (const s of sides) {
    bar(hub, m.oak, .032, [0, -.438, s * .164], [0, .092, s * .141]);
    bead(hub, m.brass, 0, .111, s * .14, .041);
    hoop(fly, 0, 0, s * .041, .364, .018);
    hoop(fly, 0, 0, s * .042, .392, .011);
  }
  bar(hub, m.walnut, .058, [0, 0, -.2], [0, 0, .201]);
  flower(fly, 0, 0, .206, .051);
  for (let i = 0; i < 14; i++) {
    const spoke = group(fly, 0, 0, 0);
    spoke.rotation.z = tau * i / 14;
    turned(spoke, m.oak, 0, 0, 0, [[.019, .046], [.013, .111], [.025, .157], [.012, .214], [.01, .364], [.022, .391]]);
    for (const y of [.115, .169, .332]) rim(spoke, y, y === .169 ? .024 : .012, .003);
    bead(spoke, m.jade, 0, .378, .056, .014);
    bar(spoke, m.walnut, .019, [0, .377, -.049], [0, .377, .049]);
  }
  if (live) keepApart(fly, true);
  for (const x of [.214, .484]) {
    turned(g, m.oak, x, .38, 0, [[.047, 0], [.028, .085], [.024, .506], [.036, .541], [.019, .68]]);
    bead(g, m.brass, x, 1.058, 0, .034);
  }
  const distaff = group(g, .491, .951, -.049);
  bar(distaff, m.walnut, .012, [0, 0, 0], [0, .307, 0]);
  for (let i = 0; i < 12; i++) {
    const tuft = group(distaff, 0, .189, 0);
    tuft.rotation.y = i * 2.4;
    const fibre = bead(tuft, i % 2 ? m.ivory : m.linen, 0, .009 * Math.sin(i), .042, .032);
    fibre.scale.y = 3.4 + .61 * Math.cos(i);
    fibre.rotation.x = -.243;
  }
  rim(distaff, .218, .067, .004);
  cord(g, m.ivory, .003, [[.437, 1.134, -.021], [.329, 1.083, .013], [.303, .97, .064]]);
  for (let i = 0; i < 12; i++) hoop(g, .273 + i * .012, .927, 0, .081, .003).rotation.y = tau / 4;
  bar(g, m.linen, .08, [.264, .927, 0], [.423, .927, 0]);
  for (const x of [.26, .429]) hoop(g, x, .927, 0, .095, .014).rotation.y = tau / 4;
  for (const s of sides) bar(g, m.linen, .004, [-.227, .819 + s * .38, 0], [.25, .927 + s * .089, 0]);
  soft(g, m.oak, -.176, .103, .132, .387, .043, .294, .014).rotation.z = -.215;
  bar(g, m.brass, .012, [-.269, .097, .249], [-.227, .819, .229]);
}

export function ship(g: Node, m: Paint, live = false) {
  plinth(g, 1.46, .602);
  for (const s of sides) {
    soft(g, m.walnut, s * .446, .219, 0, .099, .224, .426, .022);
    flower(g, s * .446, .192, .22, .039);
  }
  for (let j = -1; j <= 1; j++) panel(g, m.enamel, j * .429, .042, .303, .429, .054);
  const keel = group(g, 0, .42, 0);
  keel.name = 'Keel';
  g = group(keel, 0, -.42, 0);
  const hull = group(g, 0, .247, 0);
  hull.scale.set(3.01, 1, 1);
  turned(hull, m.oak, 0, 0, 0, [[.118, 0], [.198, .132], [.245, .269], [.241, .327], [0, .327]]);
  for (const [r, y] of [[.202, .142], [.242, .264], [.244, .326]]) rim(hull, y, r, .007);
  for (const s of sides) for (let i = -5; i <= 5; i++) {
    const z = s * .225 * Math.sqrt(1 - (i * .113 / .676) ** 2);
    disk(g, m.ebony, .113 * i, .45, z, .029).rotation.y = s > 0 ? 0 : Math.PI;
    hoop(g, .113 * i, .45, z, .031, .005);
  }
  for (let j = 0; j < 2; j++) {
    const rail = rim(hull, .386 + .028 * j, .233, .004);
    if (!j) rail.material = m.walnut;
  }
  for (let j = 0; j < 36; j++) {
    const a = tau * j / 36;
    bar(hull, m.walnut, .004, [.233 * Math.cos(a), .324, .233 * Math.sin(a)], [.233 * Math.cos(a), .414, .233 * Math.sin(a)]);
  }
  for (let i = -1; i <= 1; i++) {
    const mast = group(g, i * .422, .56, 0);
    const h = 1.055 - Math.abs(i) * .205;
    drum(mast, .012, .027, h, 0, 0, 0, m.walnut);
    bead(mast, m.brass, 0, h, 0, .022);
    drum(mast, .057, .026, .038, 0, .496 * h, 0, m.oak);
    rim(mast, .496 * h + .038, .059, .005);
    for (const s of sides) {
      for (let j = 0; j < 4; j++) bar(mast, m.bronze, .003, [(j - 1.5) * .082, .038, s * .129], [0, h * .503, 0]);
    }
    for (const s of sides) bar(mast, m.bronze, .004, [0, h - .042, 0], [s * .18, 0, s * .131]);
    for (let j = 0; j < 2; j++) {
      const y = h * (.467 + .378 * j), w = .373 - j * .071, high = h * .327;
      bar(mast, m.oak, .012, [-w * .57, y, .019], [w * .57, y, .019]);
      for (const s of sides) {
        const sail = plane(w, high, 10, 10), p = sail.attributes.position;
        for (let k = 0; k < p.count; k++) {
          const u = p.getX(k) / w, v = p.getY(k) / high;
          p.setXYZ(k, w * u * (1 - .27 * v), v * high + .094 * u * u,
            s * (.079 * (1 - 4 * v * v) + .023 * (1 - 4 * u * u)));
        }
        sail.computeVertexNormals();
        const cloth = part(mast, sail, !i && !j ? m.silk : j ? m.sail : m.ivory, 0, y - high / 2, .023);
        if (s < 0) cloth.rotation.y = Math.PI;
      }
    }
    for (const s of sides) {
      bar(mast, m.bronze, .005, [s * .17, .01, .093], [s * .199, h * .467, .015]);
      bar(mast, m.bronze, .004, [s * .199, h * .467, .015], [0, h, 0]);
    }
    for (const s of sides) panel(mast, m.brocade, -.086, h - .063, 0, .174, .083).rotation.y = s > 0 ? 0 : Math.PI;
  }
  bar(g, m.walnut, .018, [-.584, .547, 0], [-.828, .747, 0]);
  if (live) keepApart(keel, true);
}

export function chart(g: Node, m: Paint) {
  for (const s of sides) {
    for (const t of sides) {
      bar(g, m.oak, .036, [s * .529, .029, t * .329], [s * .529, .513, -.038]);
      soft(g, m.brass, s * .529, .072, t * .297, .085, .041, .094, .008);
    }
    bar(g, m.oak, .04, [s * .529, .506, -.038], [s * .529, 1.518, -.216]);
    bead(g, m.brass, s * .529, .324, .116, .02);
    soft(g, m.walnut, s * .529, .032, 0, .113, .064, .726, .022);
  }
  const board = group(g, 0, 1.073, 0);
  board.rotation.x = -.243;
  soft(board, m.walnut, 0, 0, 0, 1.323, 1.122, .084, .028);
  soft(board, m.ebony, 0, 0, .039, 1.251, 1.062, .009, .004);
  for (const s of sides) {
    panel(board, m.inlay, 0, .537 * s, .045, 1.244, .032);
    for (let k = -4; k <= 4; k++) bead(board, m.brass, .636 * s, .104 * k, .048, .008);
    box(board, 1.246, .005, .009, 0, .522 * s, .047, m.gilt);
  }
  panel(board, m.chart, 0, 0, .046, 1.191, .998);
  for (const s of sides) {
    box(board, 1.225, .013, .01, 0, s * .506, .048, m.brass);
    box(board, .013, 1.033, .01, .61 * s, -.51, .048, m.brass);
    for (const t of sides) flower(board, s * .622, t * .516, .057, .035);
    const tip = .422 + .076 * s;
    bar(board, m.brass, .009, [.422, .349, .061], [tip, .097, .062]);
    bar(board, m.ebony, .005, [tip, .097, .062], [tip + s * .023, .018, .062]);
    bead(board, m.gilt, tip, .097, .062, .013);
  }
  disk(board, m.compass, .411, -.32, .052, .12);
  for (let i = 0; i < 16; i++) {
    const a = tau * i / 16;
    bead(board, m.gilt, .411 + .128 * Math.cos(a), -.32 + .128 * Math.sin(a), .056, .004);
  }
  hoop(board, .411, -.32, .056, .122, .005);
  for (const [x, y] of [[-.304, -.103], [-.049, .135], [.154, -.065], [.386, .07]]) {
    bar(board, m.bronze, .004, [x, y, .044], [x, y, .069]);
    bead(board, m.berry, x, y, .077, .012);
  }
  for (let j = 0; j < 31; j++) {
    const u = (j / 30 - .5);
    box(board, .005, j % 5 ? .016 : .03, .006, u * 1.16, -.493, .051, m.walnut);
    box(board, j % 5 ? .016 : .03, .005, .006, -.583, u * .94, .051, m.walnut);
  }
  hoop(board, .422, .368, .063, .03, .006);
  bead(board, m.brass, .422, .349, .064, .022);
  bead(board, m.jade, .422, .349, .083, .01);
  bar(g, m.walnut, .026, [-.528, .235, .092], [.528, .235, .092]);
  soft(g, m.walnut, 0, .513, .153, 1.348, .062, .321, .018);
  for (let i = 0; i < 2; i++) {
    const scroll = group(g, -.253, .591, .174 + .093 * i);
    bar(scroll, m.linen, .044, [-.311, 0, 0], [.311, 0, 0]);
    for (const s of sides) hoop(scroll, s * .161, 0, 0, .045, .009).rotation.y = tau / 4;
  }
  const compass = group(g, .386, .57, .188);
  compass.rotation.x = -tau / 4;
  disk(compass, m.compass, 0, 0, .002, .092);
  hoop(compass, 0, 0, 0, .097, .009);
  hoop(compass, 0, .119, 0, .019, .004);
  bar(compass, m.berry, .004, [0, 0, .009], [.033, .075, .009]);
  bead(compass, m.gilt, 0, 0, .012, .01);
  drum(g, .096, .105, .026, .386, .544, .188, m.brass, 32);
}

/** Pierced wheels on the compass dial. Each pinion turns on its own raised axle. */
function dialWheel(g: Node, m: Paint, r: number, teeth: number) {
  drum(g, .018, .024, .054, 0, -.007, 0, m.bronze);
  bead(g, m.jade, 0, .022, 0, .013);
  rim(g, 0, r, .009);
  for (let i = 0; i < teeth; i++) {
    const tooth = group(g, 0, 0, 0);
    tooth.rotation.y = i * tau / teeth;
    box(tooth, .014, .015, .02, 0, 0, r + .006, m.gilt);
    if (i % 4 === 0) box(tooth, .011, .01, r, 0, 0, r / 2, m.brass);
  }
}

export function orrery(g: Node, m: Paint, live = false) {
  turned(g, m.walnut, 0, 0, 0, [[.319, 0], [.32, .063], [.201, .116], [.081, .216], [.058, .435], [.121, .553], [.291, .636], [.299, .706]]);
  for (const [y, r] of [[.058, .321], [.112, .221], [.429, .069], [.641, .298], [.694, .308]]) rim(g, y, r);
  disk(g, m.compass, 0, .708, 0, .294).rotation.x = -tau / 4;
  turned(g, m.bronze, 0, .708, 0, [[.081, 0], [.081, .021], [.047, .045], [.029, .095],
    [.029, .248], [.052, .263], [.052, .286], [.022, .309], [.022, .438]]);
  const drive = group(g, 0, .783, 0);
  drive.name = 'Sun gear';
  dialWheel(drive, m, .115, 24);
  if (live) keepApart(drive, true);
  for (const y of [.805, .861, .917, .957]) rim(g, y, .031, .006);
  drum(g, .302, .296, .044, 0, .65, 0, m.enamel, 48);
  for (let k = 0; k < 6; k++) {
    const arc = group(g, 0, 0, 0);
    arc.rotation.y = k * tau / 6;
    cord(arc, m.brass, .01, [[0, .099, .252], [0, .189, .124], [0, .408, .081], [0, .539, .16],
      [0, .602, .24], [0, .65, .272]]);
    bead(arc, m.jade, 0, .157, .171, .024);
    bead(arc, m.gilt, 0, .65, .302, .017);
    drum(arc, .014, .031, .049, 0, .735, .197, m.bronze);
    dialWheel(group(arc, 0, .783, .197), m, .046, 12);
  }
  const sun = group(g, 0, 1.146, 0);
  part(sun, sphere(.111, 32, 20), m.gilt, 0, 0, 0);
  for (const side of sides) {
    hoop(sun, 0, 0, side * .082, .076, .005);
    hoop(sun, 0, 0, side * .106, .036, .006);
    bead(sun, m.jade, 0, 0, side * .106, .029);
  }
  // Each planet rides its own inclined track. Set the phase in the track's
  // frame so the arm, sphere and engraved bands stay centred on that orbit.
  const planets = [
    { finish: m.jade, size: .043, tilt: -.71, phase: .85 },
    { finish: m.berry, size: .054, tilt: -.55, phase: -2.34 },
    { finish: m.map, size: .069, tilt: .77, phase: 2.49 },
    { finish: m.blue, size: .071, tilt: .42, phase: 1.07 },
    { finish: m.terra, size: .08, tilt: -.29, phase: -1.38 },
  ];
  planets.forEach(({ finish, size, tilt, phase }, i) => {
    const arm = group(sun, 0, 0, 0), r = .24 + i * .08;
    arm.rotation.x = tilt;
    rim(arm, 0, r, .005);
    const spoke = group(arm, 0, 0, 0);
    spoke.rotation.y = phase;
    spoke.name = 'Planet ' + i;
    bar(spoke, m.bronze, .006, [0, 0, 0], [0, 0, r]);
    const globe = group(spoke, 0, 0, r);
    globe.rotation.z = .32;
    part(globe, sphere(size, 24, 16), finish, 0, 0, 0);
    for (const side of sides) {
      bead(globe, m.gilt, 0, side * size, 0, .01);
      if (i !== 2) rim(globe, side * size * .26, size * .967, .003);
    }
    if (i === 4) {
      const belt = group(globe, 0, 0, 0);
      belt.rotation.z = .64;
      for (const radius of [.098, .11, .123]) rim(belt, 0, radius, radius === .11 ? .007 : .003);
    }
    if (i === 2 || i === 3) {
      bar(globe, m.gilt, .003, [0, 0, 0], [.067, .094, 0]);
      bead(globe, m.pearl, .067, .094, 0, .021);
    }
    if (live) keepApart(spoke, true);
  });
  const meridian = group(sun, 0, 0, 0);
  meridian.rotation.y = -.24;
  for (const r of [.451, .476]) hoop(meridian, 0, 0, 0, r, .006);
  for (let j = 0; j < 48; j++) {
    const mark = group(meridian, 0, 0, 0);
    mark.rotation.z = tau * j / 48;
    box(mark, j % 3 ? .005 : .009, j % 3 ? .024 : .044, .006, 0, .462, 0, m.gilt);
    if (j % 6 === 0) {
      bead(mark, m.jade, 0, .464, .007, .026);
      hoop(mark, 0, .464, .013, .026, .004);
    }
  }
  meridian.name = 'Meridian';
  if (live) keepApart(meridian, true);
  for (let i = 0; i < 16; i++) {
    const ray = group(sun, 0, 0, 0);
    ray.rotation.z = tau * i / 16;
    drum(ray, 0, .021, i % 2 ? .1 : .163, 0, .1, 0, m.bronze, 6);
    bead(ray, m.gilt, 0, .114, .014, .012);
  }
}
