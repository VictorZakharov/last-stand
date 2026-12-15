// Music, textiles and navigation. Each instrument is made in its own local frame.
import type { Node } from '../engine/api/index.ts';
import { plane } from '../engine/api/shapes/index.ts';
import { box, drum } from './rooms';
import {
  bar, bead, cord, disk, flower, group, hoop, leg, panel, part, plinth, rim,
  sides, soft, tau, turned, type Paint,
} from './joineryKit';

export function spinet(g: Node, m: Paint) {
  for (const s of sides) {
    for (const t of sides) leg(g, .716 * s, .294 * t, .716);
    soft(g, m.walnut, s * .765, .792, 0, .107, .245, .764, .018);
    flower(g, s * .765, .818, .387, .047);
  }
  plinth(g, 1.669, .774, .638);
  soft(g, m.walnut, 0, .787, -.102, 1.546, .139, .519, .023);
  for (let i = 0; i < 35; i++) {
    const x = -.68 + i * .04;
    box(g, .036, .041, .226, x, .744, .26, m.ivory);
    if (![2, 6].includes(i % 7)) box(g, .024, .059, .134, x + .02, .774, .218, m.ebony);
    bar(g, m.brass, .002, [x, .86, .109], [x, .86, -.31 + i * .008]);
  }
  bar(g, m.brass, .011, [-.69, .869, -.31], [.69, .869, -.042]);
  soft(g, m.walnut, 0, .867, .143, 1.452, .092, .056, .014);
  for (let i = -1; i <= 1; i++) panel(g, m.inlay, .459 * i, .866, .173, .459, .066);
  const lid = group(g, 0, .865, -.344);
  lid.rotation.x = .394;
  soft(lid, m.walnut, 0, .327, 0, 1.644, .674, .048, .023);
  panel(lid, m.landscape, 0, .335, .026, 1.5, .531);
  for (const s of sides) {
    box(lid, 1.54, .01, .014, 0, .33 + s * .275, .03, m.gilt);
    box(lid, .01, .546, .014, s * .763, .061, .03, m.gilt);
    const page = group(g, .116 * s, 1.022, .061);
    page.rotation.x = -.39;
    page.rotation.y = s * -.12;
    soft(page, m.leather, 0, 0, 0, .235, .292, .035, .011);
    panel(page, m.score, 0, 0, .019, .212, .269);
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
      bar(g, m.brass, .061, [s * .596, y, 0], [s * .667, y, 0]);
      flower(g, s * .57, y, .067, .038);
    }
  }
  for (const y of [.339, 1.528]) bar(g, m.walnut, .061, [-.647, y, 0], [.647, y, 0]);
  for (let i = -21; i <= 21; i++) bar(g, m.linen, .003, [i * .022, 1.07, .059], [i * .022, 1.53, .059]);
  panel(g, m.landscape, 0, .728, .064, .863, .789);
  panel(g, m.brocade, 0, .728, .057, .863, .789).rotation.y = Math.PI;
  for (const s of sides) box(g, .048, .79, .015, s * .453, .333, .059, m.brocade);
  soft(g, m.walnut, 0, 1.128, .067, 1.083, .074, .078, .012);
  panel(g, m.inlay, 0, 1.128, .108, 1.011, .06);
  soft(g, m.oak, 0, .246, .161, 1.124, .052, .31, .018);
  for (let i = -2; i <= 2; i++) {
    const spool = group(g, i * .187, .272, .211);
    drum(spool, .049, .049, .197, 0, 0, 0, m.walnut);
    drum(spool, .059, .059, .131, 0, .032, 0, [m.berry, m.linen, m.teal, m.sage, m.blue][i + 2]);
    for (const y of [.023, .172]) rim(spool, y, .058, .006);
  }
}

export function wheel(g: Node, m: Paint) {
  for (const s of sides) for (const t of sides) leg(g, .434 * s, .214 * t, .33);
  soft(g, m.walnut, 0, .343, 0, 1.147, .084, .527, .02);
  panel(g, m.inlay, 0, .343, .266, 1.076, .062);
  const hub = group(g, -.227, .819, 0);
  for (const s of sides) {
    bar(hub, m.oak, .032, [0, -.438, s * .164], [0, .092, s * .141]);
    bead(hub, m.brass, 0, .111, s * .14, .041);
    hoop(hub, 0, 0, s * .041, .364, .018);
    hoop(hub, 0, 0, s * .042, .392, .011);
  }
  bar(hub, m.walnut, .058, [0, 0, -.2], [0, 0, .201]);
  flower(hub, 0, 0, .206, .051);
  for (let i = 0; i < 14; i++) {
    const spoke = group(hub, 0, 0, 0);
    spoke.rotation.z = tau * i / 14;
    turned(spoke, m.oak, 0, 0, 0, [[.019, .046], [.013, .111], [.025, .157], [.012, .214], [.01, .364], [.022, .391]]);
    bar(spoke, m.walnut, .019, [0, .377, -.049], [0, .377, .049]);
  }
  for (const x of [.214, .484]) {
    turned(g, m.oak, x, .38, 0, [[.047, 0], [.028, .085], [.024, .506], [.036, .541], [.019, .68]]);
    bead(g, m.brass, x, 1.058, 0, .034);
  }
  bar(g, m.linen, .08, [.264, .927, 0], [.423, .927, 0]);
  for (const x of [.26, .429]) hoop(g, x, .927, 0, .095, .014).rotation.y = tau / 4;
  for (const s of sides) bar(g, m.linen, .004, [-.227, .819 + s * .38, 0], [.25, .927 + s * .089, 0]);
  soft(g, m.oak, -.176, .103, .132, .387, .043, .294, .014).rotation.z = -.215;
  bar(g, m.brass, .012, [-.269, .097, .249], [-.227, .819, .229]);
}

export function ship(g: Node, m: Paint) {
  plinth(g, 1.46, .602);
  for (const s of sides) {
    soft(g, m.walnut, s * .446, .219, 0, .099, .224, .426, .022);
    flower(g, s * .446, .192, .22, .039);
  }
  const hull = group(g, 0, .247, 0);
  hull.scale.set(3.01, 1, 1);
  turned(hull, m.oak, 0, 0, 0, [[.118, 0], [.198, .132], [.245, .269], [.241, .327], [0, .327]]);
  for (const [r, y] of [[.202, .142], [.242, .264], [.244, .326]]) rim(hull, y, r, .007);
  for (const s of sides) for (let i = -5; i <= 5; i++) {
    const z = s * .225 * Math.sqrt(1 - (i * .113 / .676) ** 2);
    disk(g, m.ebony, .113 * i, .45, z, .029).rotation.y = s > 0 ? 0 : Math.PI;
    hoop(g, .113 * i, .45, z, .031, .005);
  }
  for (let i = -1; i <= 1; i++) {
    const mast = group(g, i * .422, .56, 0);
    const h = 1.055 - Math.abs(i) * .205;
    drum(mast, .012, .027, h, 0, 0, 0, m.walnut);
    bead(mast, m.brass, 0, h, 0, .022);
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
        const cloth = part(mast, sail, !i && !j ? m.silk : m.ivory, 0, y - high / 2, .023);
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
}

export function chart(g: Node, m: Paint) {
  for (const s of sides) {
    for (const t of sides) bar(g, m.oak, .036, [s * .529, .029, t * .329], [s * .469, 1.518, -.138]);
    soft(g, m.walnut, s * .529, .032, 0, .113, .064, .726, .022);
  }
  const board = group(g, 0, 1.073, 0);
  board.rotation.x = -.243;
  soft(board, m.walnut, 0, 0, 0, 1.323, 1.122, .084, .028);
  panel(board, m.map, 0, 0, .044, 1.191, .998);
  for (const s of sides) {
    box(board, 1.225, .013, .01, 0, s * .506, .048, m.brass);
    box(board, .013, 1.033, .01, .61 * s, -.51, .048, m.brass);
    for (const t of sides) flower(board, s * .622, t * .516, .057, .035);
    bar(board, m.gilt, .011, [.237, .24, .071], [.237 + .109 * s, -.165, .074]);
  }
  bead(board, m.brass, .237, .24, .076, .041);
  soft(g, m.walnut, 0, .513, .153, 1.348, .062, .321, .018);
  for (let i = 0; i < 2; i++) {
    const scroll = group(g, -.253, .591, .174 + .093 * i);
    bar(scroll, m.linen, .044, [-.311, 0, 0], [.311, 0, 0]);
    for (const s of sides) hoop(scroll, s * .161, 0, 0, .045, .009).rotation.y = tau / 4;
  }
  disk(g, m.compass, .386, .546, .188, .103).rotation.x = -tau / 4;
}

export function orrery(g: Node, m: Paint) {
  turned(g, m.walnut, 0, 0, 0, [[.319, 0], [.32, .063], [.201, .116], [.081, .216], [.058, .435], [.121, .553], [.291, .636], [.299, .706]]);
  for (const [y, r] of [[.058, .321], [.112, .221], [.429, .069], [.641, .298], [.694, .308]]) rim(g, y, r);
  disk(g, m.compass, 0, .708, 0, .294).rotation.x = -tau / 4;
  drum(g, .021, .039, .486, 0, .701, 0, m.brass);
  const sun = group(g, 0, 1.146, 0);
  bead(sun, m.gilt, 0, 0, 0, .137);
  for (let i = 0; i < 5; i++) {
    const arm = group(sun, 0, 0, 0), r = .228 + i * .089;
    arm.rotation.y = 2.49 * i;
    arm.rotation.x = .66 - .242 * i;
    rim(arm, 0, r, .006);
    bar(arm, m.bronze, .007, [0, 0, 0], [0, 0, r]);
    const globe = group(arm, 0, 0, r);
    bead(globe, [m.jade, m.berry, m.map, m.blue, m.terra][i], 0, 0, 0, .046 + i * .008);
    if (i === 4) rim(globe, 0, .121, .008).rotation.x = 1.14;
    if (i % 2) bead(globe, m.pearl, .072, .078, 0, .019);
  }
  hoop(sun, 0, 0, 0, .466, .009).rotation.y = -.24;
  for (let i = 0; i < 16; i++) {
    const ray = group(sun, 0, 0, 0);
    ray.rotation.z = tau * i / 16;
    drum(ray, 0, .024, .071, 0, .129, 0, m.brass, 6);
  }
}
