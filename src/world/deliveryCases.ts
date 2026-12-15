// A consignment by the west jamb. Three sizes share the same reserved floor area.
// Further orders travel packed together. The pickup prompt gives the exact count.
import { LitMaterial, Node, Vec3 } from '../engine/api/index.ts';
import { SHOP_DELIVERY } from '../data/decor';
import { AHEAD } from '../engine/pipelinesAside';
import { bead, hoop, paint, panel, soft } from './joineryKit';
import { col, particles } from '../fx/particles';
import { box, drum, keepApart, type Build, type Mats } from './rooms';

const sizes = [[.96, .72, 1.13, -.035], [.85, .57, .98, .065], [.72, .46, .79, -.08]];
let present: ((count: number, pending: boolean, animate: boolean) => void) | undefined;

export function showShipment(count: number, pending: boolean, animate: boolean) {
  present?.(count, pending, animate);
}

function banded(c: Node, m: Mats, w: number, h: number, d: number, hide: LitMaterial, wax: LitMaterial) {
  // Rebated planks and dark backing. Raised oak battens on both faces, riveted brass corner shoes.
  box(c, w - .04, h - .026, d - .04, 0, .012, 0, m.dark);
  const x = w / 2, z = d / 2;
  for (let k = 0; k < 5; k++) {
    const y = k * h / 5;
    box(c, w, h / 5 - .006, d - .018, 0, y, 0, m.oak);
    box(c, w - .012, h / 5 - .006, d, 0, y, 0, m.oak);
    box(c, w / 5 - .005, .02, d, w * (k - 2) / 5, h - .017, 0, m.oak);
  }
  for (const s of [-1, 1]) {
    for (const y of [0, h - .066]) {
      box(c, .038, .066, d, x * s, y, 0, m.timber);
      box(c, w, .066, .038, 0, y, z * s, m.timber);
      box(c, .042, .009, d, x * s, y + .028, 0, m.brass);
      box(c, w, .009, .042, 0, y + .028, z * s, m.brass);
    }
    for (const t of [-1, 1]) {
      box(c, .081, h, .081, (x - .02) * s, 0, (z - .02) * t, m.timber);
      for (const y of [0, h - .109]) {
        soft(c, m.brass, x * s, y + .0545, (z - .049) * t, .055, .109, .142, .008);
        soft(c, m.brass, (x - .049) * s, y + .0545, z * t, .142, .109, .055, .008);
        for (const u of [.028, .079]) bead(c, m.iron, (x + .029) * s, y + u, (z - .071) * t, .009);
      }
    }
    // Leather straps with gilt edges, pierced buckles and a brass tongue.
    const band = d * .289 * s;
    box(c, w + .052, .014, .088, 0, h + .004, band, hide);
    for (const t of [-1, 1]) {
      soft(c, hide, (x + .024) * t, (h + .01) / 2, band, .022, h + .01, .088, .006);
      for (const edge of [-1, 1]) box(c, .003, h, .004, (x + .035) * t, 0, band + edge * .036, m.brass);
      box(c, w + .06, .009, .006, 0, h + .016, band + t * .037, m.brass);
      box(c, .016, .134, .013, x + .044, h * .55, band + t * .049, m.brass);
    }
    for (const offset of [0, .12]) box(c, .017, .014, .107, x + .045, h * .55 + offset, band, m.brass);
    box(c, .015, .079, .012, x + .052, h * .55, band, m.brass);
    for (let k = 0; k < 3; k++) box(c, .012, .012, .012, x + .034, .078 + k * .044, band, m.brass);
    // Recessed end grips.
    box(c, .27, .098, .022, 0, h * .49, s * z, m.iron);
    for (const t of [-1, 1]) box(c, .03, .057, .068, t * .104, h * .53, z * s, m.brass);
    box(c, .23, .029, .031, 0, h * .54, (z + .038) * s, m.brass);
  }
  // Seal a folded waybill on the aisle face. Repeat the merchant's eight-point mark on the lid.
  box(c, .011, .21, .272, x + .009, h * .37, 0, m.paper);
  panel(c, paint().letter, x + .016, h * .37 + .105, 0, .269, .207).rotation.y = Math.PI / 2;
  const seal = drum(c, .055, .055, .019, x + .022, h * .37 + .011, .046, wax, 20);
  seal.rotation.z = Math.PI / 2;
  hoop(c, x + .034, seal.position.y, .046, .046, .003).rotation.y = Math.PI / 2;
  hoop(c, 0, h + .021, 0, .14, .009).rotation.x = Math.PI / 2;
  for (let k = 0; k < 4; k++) {
    box(c, .005, .065, .009, x + .034, seal.position.y - .0325, .046, m.brass).rotation.x = k * Math.PI / 4;
    box(c, .237, .008, .022, 0, h + .017, 0, m.brass).rotation.y = k * Math.PI / 4;
  }
  drum(c, .129, .134, .009, 0, h + .005, 0, hide, 24);
  drum(c, .033, .038, .012, 0, h + .025, 0, m.brass);
}

export function deliveryCases(g: Node, m: Mats, b: Build, packing: Node) {
  const stack = new Node();
  stack.name = 'Furniture delivery';
  stack.position.set(SHOP_DELIVERY.x, 0, SHOP_DELIVERY.z);
  g.add(stack);
  stack.visible = false;
  const hide = paint().leather.clone();
  hide.color.setHex(0xab3432);
  const brass = paint().gilt.clone();
  brass.emissive.setHex(0x301801);
  const timber = paint().walnut, oak = paint().oak;
  const wax = new LitMaterial({ color: 0xba1921, roughness: .39 });
  let top = 0;
  const cases = sizes.map(([w, h, d, turn], index) => {
    const node = new Node();
    node.name = 'Consignment ' + (index + 1);
    stack.add(node);
    banded(node, { ...m, brass, timber, oak }, w, h, d, hide, wax);
    node.traverse(part => { part.userData.noBake = true; });
    keepApart(node, true);
    node.visible = false;
    const y = top;
    top += h + .03;
    return { node, turn, y, w, d, age: Infinity };
  });
  keepApart(stack);
  let levels = 0;
  present = (count, pending, animate) => {
    const next = Math.min(cases.length, count);
    packing.visible = !next && !pending;
    stack.visible = next > 0;
    for (const [i, part] of cases.entries()) {
      if (i < levels && i < next) continue;
      const { node, y, turn } = part;
      part.age = i < next && animate ? -(i - levels) * .47 : Infinity;
      node.visible = i < next && !animate;
      node.position.y = y;
      node.scale.setScalar(1);
      node.rotation.y = turn;
    }
    levels = next;
    AHEAD.propsRev++;
  };
  const p = new Vec3();
  b.updaters.push(dt => {
    if (!stack.visible) return;
    for (const part of cases) {
      if (!Number.isFinite(part.age)) continue;
      const prev = part.age;
      part.age += dt;
      if (part.age < 0) continue;
      const { node, y, w, d, turn, age } = part;
      // A short suspended turn, accelerating fall, then a much smaller rebound.
      const t = Math.min(1, age / .49), bounce = Math.min(1, Math.max(0, (age - .49) / .18));
      node.visible = true;
      node.position.y = y + .66 * (1 - t * t) + .16 * bounce * (1 - bounce);
      node.rotation.y = turn + .38 * (1 - t) ** 2;
      node.scale.setScalar(.1 + .9 * (1 - (1 - Math.min(1, t * 1.75)) ** 3));
      if (prev < .49 && age >= .49) {
        for (let i = 0; i < 30; i++) {
          const a = i * Math.PI / 15;
          const x = Math.cos(a), z = Math.sin(a), radius = .52 / Math.max(Math.abs(x), Math.abs(z));
          stack.localToWorld(p.set(w * x * radius, y + .048, d * z * radius));
          particles.glow.spawn({ x: p.x, y: p.y, z: p.z, vx: x * .39, vy: .48 + i % 5 * .21, vz: z * .39,
            life: .48 + i % 4 * .072, size: .042, sizeEnd: .003, color: col(0xffc04c, 1.6),
            colorEnd: col(0xff7a20, 0), gravity: -1.8, drag: 1.15 });
        }
      }
      if (age > .67) { part.age = Infinity; AHEAD.propsRev++; }
    }
  });
}
