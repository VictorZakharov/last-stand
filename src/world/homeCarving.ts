// Fitted to the original frames. The top planes, seat heights and curio anchors stay where they were.
import { Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { bar, cord, flower, group, paint, panel, part, sides, soft, tau } from './joineryKit';
import { box, drum } from './rooms';
import { joinParts } from './stool';

// A dark recessed panel with a narrow fillet of honey oak and two mitred brass lines.
export function raisedPanel(g: Node, x: number, y: number, z: number, w: number, h: number) {
  const m = paint();
  box(g, w, h, .019, x, y - h / 2, z, m.oak);
  box(g, w - .032, h - .032, .013, x, y - h / 2 + .016, z + .012, m.walnut);
  for (const s of sides) {
    box(g, w - .051, .004, .004, x, y + s * (h / 2 - .028) - .002, z + .019, m.brass);
    box(g, .004, h - .055, .004, x + s * (w / 2 - .027), y - h / 2 + .027, z + .019, m.brass);
  }
}

export function pull(g: Node, x: number, y: number, z: number, size = 1) {
  const m = paint(), p = group(g, x, y, z);
  p.scale.setScalar(size);
  box(p, .055, .055, .009, 0, -.0275, 0, m.brass).rotation.z = Math.PI / 4;
  part(p, shapes.cylinder(.012, .016, .027, 10).rotateX(Math.PI / 2), m.gilt, 0, 0, .013);
  part(p, shapes.torus(.03, .005, 5, 16), m.gilt, 0, -.027, .025).rotation.x = -.19;
}

export function dresser(g: Node, w: number, d: number, h: number) {
  const m = paint();
  for (const y of [.075, h - .063]) box(g, w + .015, .013, d + .014, 0, y, 0, m.brass);
  soft(g, m.oak, 0, h - .024, 0, w + .043, .051, d + .034, .013);
  for (const s of sides) {
    const post = s * (w / 2 - .028);
    box(g, .053, h - .15, .04, post, .087, d / 2, m.oak);
    for (const y of [.102, h - .106]) box(g, .057, .026, .049, post, y, d / 2, m.gilt);
    const end = group(g, s * w / 2, h / 2, 0);
    end.rotation.y = s * Math.PI / 2;
    raisedPanel(end, 0, 0, 0, d - .075, h - .26);
    flower(end, 0, 0, .024, .075);
  }
  for (let row = 0; row < 3; row++) {
    const y = .235 + row * .238, z = d / 2;
    raisedPanel(g, 0, y, z + .007, w - .13, .217);
    for (const s of sides) pull(g, s * .305, y + .019, z + .03);
    flower(g, 0, y, z + .032, .044, 6);
  }
}

export function pressDoors(g: Node, x: number, y: number, z: number, w: number, d: number, high: number) {
  const m = paint(), face = group(g, x, y, z + d / 2);
  for (const a of [.097, high - .108]) box(g, w + .024, .016, d + .04, x, y + a, z, m.brass);
  panel(face, m.inlay, 0, high - .04, .037, w, .062);
  for (const s of sides) {
    const dx = s * w / 4;
    raisedPanel(face, dx, .391, .023, .365, .35);
    raisedPanel(face, dx, 1.134, .023, .365, 1.078);
    const arch = group(face, dx, 1.12, .046);
    for (const side of sides) {
      cord(arch, m.oak, .013, [[side * .127, -.458, 0], [side * .127, .225, 0], [side * .094, .36, 0], [0, .47, 0]]);
      for (const h of [-.28, -.17, .17, .28]) {
        const leaf = part(arch, shapes.octahedron(.065, 0), m.brass, side * .034, h, .005);
        leaf.scale.set(.21, .96, .12);
        leaf.rotation.z = -side * Math.sign(h) * .63;
      }
    }
    box(arch, .006, .69, .004, 0, -.34, .002, m.brass);
    flower(arch, 0, 0, .009, .089);
    panel(face, m.inlay, dx, .39, .045, .296, .105);
    pull(face, s * .068, .866, .048, 1.09);
    for (const py of [.34, 1.52]) {
      box(face, .106, .027, .008, s * .372, py, .046, m.bronze);
      box(face, .034, .034, .009, s * .319, py - .003, .05, m.gilt).rotation.z = Math.PI / 4;
    }
    const end = group(g, x + s * w / 2, y + .936, z);
    end.rotation.y = s * Math.PI / 2;
    raisedPanel(end, 0, 0, .003, d - .092, 1.48);
  }
}

export function footChest(g: Node, w: number, d: number, h: number) {
  const m = paint();
  for (const y of [.046, h - .061]) box(g, w + .026, .013, d + .026, 0, y, 0, m.brass);
  for (const s of sides) {
    const side = group(g, s * w / 2, 0, 0);
    side.rotation.y = s * Math.PI / 2;
    raisedPanel(side, 0, h / 2, .003, .455, .288);
    panel(side, m.inlay, 0, h / 2, .026, .388, .107);
    for (const k of sides) {
      box(side, .055, h - .018, .02, k * d * .3, .009, .013, m.bronze);
      for (const py of [.098, .25, .4]) {
        part(side, shapes.octahedron(.014, 0), m.gilt, k * d * .3, py, .024);
      }
    }
    box(side, .092, .14, .016, 0, h - .157, .034, m.brass);
    box(side, .052, .103, .01, 0, h - .134, .044, m.bronze);
    box(side, .015, .046, .005, 0, h - .114, .051, m.ebony);
    const end = group(g, 0, .25, s * d / 2);
    if (s < 0) end.rotation.y = Math.PI;
    raisedPanel(end, 0, 0, .002, w - .061, .31);
    pull(end, 0, .038, .024, 1.56);
    box(g, .006, .005, d - .074, s * (w / 2 - .02), h, 0, m.brass);
    box(g, w - .035, .005, .006, 0, h, s * (d / 2 - .038), m.brass);
    box(g, w + .049, .004, .014, 0, h + .004, s * d * .3, m.brass);
  }
}

export function deskFrame(g: Node, x: number, z: number, writing: boolean) {
  const m = paint(), desk = group(g, x, 0, z);
  desk.rotation.y = -Math.PI / 2;
  box(desk, 1.104, .009, .704, 0, .729, 0, m.brass);
  for (const s of sides) {
    const end = group(desk, .486 * s, .64, 0);
    end.rotation.y = s * Math.PI / 2;
    box(end, .445, .096, .018, 0, -.044, 0, m.walnut);
    panel(end, m.inlay, 0, .004, .011, .402, .071);
    for (const k of sides) {
      const leg = group(desk, s * .45, 0, k * .25);
      for (const py of [.018, .548]) {
        box(leg, .082, .042, .082, 0, py, 0, m.oak);
        box(leg, .084, .009, .084, 0, py + .036, 0, m.brass);
      }
      box(leg, .009, .43, .004, 0, .093, .036 * k, m.oak);
    }
  }
  if (!writing) {
    box(desk, .825, .128, .496, 0, .572, 0, m.walnut);
    for (const s of sides) {
      raisedPanel(desk, .203 * s, .635, .258, .39, .12);
      pull(desk, .203 * s, .652, .281, .68);
    }
  } else {
    for (const s of sides) {
      box(desk, .015, .106, .016, s * .135, .597, .289, m.brass);
      box(desk, .392, .003, .005, s * .29, .761, -.32, m.brass);
    }
  }
}

export function stoolTrim(g: Node, x: number, z: number, clerk: boolean) {
  const m = paint(), seat = group(g, x, 0, z);
  drum(seat, .156, .17, .012, 0, .498, 0, clerk ? m.teal : m.leather, 32);
  for (const [y, r] of [[.51,.14],[.479,.17]]) {
    part(seat, shapes.torus(r, .0035, 4, 32).rotateX(Math.PI / 2), m.gilt, 0, y, 0);
  }
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12;
    const stud = part(seat, shapes.octahedron(.008, 0), m.brass, .154 * Math.sin(a), .508, .154 * Math.cos(a));
    stud.rotation.y = a;
  }
  const centre = group(seat, 0, .511, 0);
  centre.rotation.x = -Math.PI / 2;
  flower(centre, 0, 0, 0, .047, clerk ? 8 : 6);
  const mark = (y: number) => (.1 + (.45 - y) * .141) / Math.SQRT2;
  for (const s of sides) for (const k of sides) {
    for (const low of [.016, .366]) {
      const r = low === .016 ? .022 : .025;
      bar(seat, m.brass, r, [s * mark(low), low, k * mark(low)], [s * mark(low + .024), low + .024, k * mark(low + .024)]);
    }
  }
  joinParts(seat, []);
}

export function bedTrim(g: Node, w: number, d: number) {
  const m = paint();
  for (const s of sides) {
    const px = s * (w / 2 - .04), h = s > 0 ? .95 : .62;
    for (const k of sides) {
      const z = k * (d / 2 - .04);
      box(g, .09, .028, .09, px, h - .046, z, m.brass);
      drum(g, .051, .043, .018, px, h + .043, z, m.gilt);
      part(g, shapes.sphere(.039, 10, 6), m.oak, px, h + .092, z).scale.y = 1.22;
      drum(g, .006, .023, .035, px, h + .13, z, m.brass, 8);
    }
    const board = group(g, px, 0, 0);
    board.rotation.y = s * Math.PI / 2;
    for (const k of sides) {
      const face = group(board, 0, 0, k * .02);
      if (k < 0) face.rotation.y = Math.PI;
      panel(face, m.inlay, 0, s > 0 ? .807 : .399, .002, d - .164, .104);
      if (s > 0) for (const x of [-.31,0,.31]) flower(face, x, .643, .003, .06);
    }
    soft(board, m.oak, 0, s > 0 ? .902 : .47, 0, d - .125, .041, .06, .012);
  }
  const pillow = group(g, w / 2 - .177, .636, 0);
  pillow.rotation.z = -.27;
  soft(pillow, m.velvet, 0, 0, 0, .146, .26, d - .42, .062);
  for (const s of sides) box(pillow, .148, .236, .012, 0, -.118, s * (d / 2 - .308), m.linen);
  const badge = group(pillow, -.074, 0, 0);
  badge.rotation.y = -Math.PI / 2;
  flower(badge, 0, 0, 0, .06);
}

export function legRings(g: Node, x: number, z: number, h: number) {
  for (const y of [.023, h - .158]) {
    drum(g, .035, .035, .017, x, y, z, paint().brass, 10);
    drum(g, .028, .035, .038, x, y + .017, z, paint().oak, 10);
  }
}

export function washTrim(g: Node, w: number, d: number, h: number) {
  const m = paint();
  box(g, w + .003, .007, d + .003, 0, h - .022, 0, m.brass);
  for (const [r, y] of [[.145,h + .091],[.099,h + .029]]) {
    part(g, shapes.torus(r, .004, 5, 28).rotateX(Math.PI / 2), m.brass, 0, y, 0);
  }
  part(g, shapes.circle(.112, 32).rotateX(-Math.PI / 2), m.glass, 0, h + .055, 0);
  cord(g, m.pearl, .013, [[-.18,.46,0],[-.25,.46,0],[-.25,.398,0],[-.2,.34,0]]);
  for (const [y, r] of [[.355,.09],[.511,.062]]) {
    part(g, shapes.torus(r, .005, 5, 20).rotateX(Math.PI / 2), m.brass, -.12, y, 0);
  }
  for (const k of sides) {
    const x = k * (w / 2 - .04);
    bar(g, m.brass, .011, [x,h - .107,d / 2 - .04], [x,h - .107,d / 2 + .044]);
    part(g, shapes.sphere(.018, 8, 5), m.brass, x, h - .107, d / 2 + .042);
  }
  for (const y of [.349,.368]) box(g, .3, .007, .003, .1, y, d / 2 + .045, m.blue);
  for (let i = 0; i < 17; i++) box(g, .008, .025, .005, -.042 + i * .0177, .307, d / 2 + .04, m.linen);
  soft(g, m.oak, .219, h + .014, .068, .128, .025, .109, .01);
  soft(g, m.linen, .219, h + .041, .068, .088, .034, .066, .014);
}
