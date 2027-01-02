// A consignment just inside the Homestead. Three sizes share the same reserved floor area.
// Further orders travel packed together. The pickup prompt gives the exact count.
import { LitMaterial, Node, Vec3 } from '../../engine/api/index.ts';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { CASE_HEIGHT, CASE_STEP, type CaseSize } from '../data/delivery';
import { HOME_DELIVERY } from '../../data/houses/records';
import { roomAt } from '../../data/houses';
import { AHEAD } from '../../engine/pipelinesAside';
import { consignment } from '../../core/sounds/consignment';
import { bead, disk, group, hoop, paint, panel, soft } from './joinery/joineryKit';
import { lining } from './deliveryLining';
import { col, particles } from '../../fx/particles';
import { box, drum, keepApart, type Build, type Mats, type Room } from '../../world/rooms';

function handlingLabel() {
  const paper = canvasOf(384, 128), pen = ctx2d(paper);
  pen.fillStyle = '#fff4cd';
  pen.fillRect(0, 0, 384, 128);
  pen.strokeStyle = pen.fillStyle = '#921120';
  pen.lineWidth = 7;
  pen.strokeRect(7, 7, 370, 114);
  pen.fillRect(16, 16, 352, 96);
  pen.fillStyle = '#fff2c4';
  pen.textAlign = 'center';
  pen.font = 'bold 76px Georgia';
  pen.fillText('FRAGILE', 192, 91, 321);
  return new LitMaterial({ map: textureFromCanvas(paper), roughness: .83 });
}
let present: ((room: Room, boxes: CaseSize[], animate: boolean, carried?: Node) => void) | undefined;
let unpack: (() => void) | undefined;
let cancel: (() => void) | undefined;
export function leaveShipment() { cancel?.(); }
export let unpacking = false;
// Existing orders may still be waiting when the courier returns. Leave
// space beside them instead of lowering the next case through a lid.
export let freeParcelOffset = 0;
export function openShipment() { unpack?.(); }
const ease = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};
export const UNPACK_SECONDS = 1.54;

export function showShipment(room: Room, boxes: CaseSize[], animate: boolean, carried?: Node) {
  present?.(room, boxes, animate, carried);
}

function banded(c: Node, m: Mats, w: number, h: number, d: number, hide: LitMaterial, wax: LitMaterial, label: LitMaterial, index: number) {
  const x = w / 2, z = d / 2, seam = h - .098, p = paint();
  // The hinge is on the wall side. Keep the boards in case coordinates at rest.
  const hinge = group(c, -x, seam, 0), lid = group(hinge, x, -seam, 0);
  hinge.name = 'Delivery lid ' + (index + 1);
  const clasps: Node[] = [];
  const rail = (on: Node, y: number, depth: number, wood: LitMaterial) => {
    for (const s of [-1, 1]) {
      // Terminate both mouldings at the corner blocks. The inlay sits on
      // the outer wall only, clear of the boards and perpendicular rails.
      box(on, .045, depth, d - .116, x * s, y, 0, wood);
      box(on, w - .116, depth, .045, 0, y, z * s, wood);
      box(on, .004, .008, d - .116, (x + .024) * s, y + depth * .42, 0, m.brass);
      box(on, w - .116, .008, .004, 0, y + depth * .42, (z + .024) * s, m.brass);
    }
  };
  // An actual hollow carcass, lined and rebated behind the slats.
  box(c, w - .074, .04, d - .074, 0, 0, 0, m.timber);
  rail(c, 0, .057, m.timber);
  rail(c, seam - .032, .03, m.timber);
  rail(lid, seam + .003, .084, m.timber);
  for (let k = 0; k < 6; k++) {
    const y = seam * k / 6;
    for (const s of [-1, 1]) {
      box(c, .037, seam / 6 - .004, d, s * (x - .018), y, 0, m.oak);
      box(c, w - .076, seam / 6 - .004, .037, 0, y, s * (z - .018), m.oak);
    }
    box(lid, w / 6 - .004, .051, d, w * (k - 2.5) / 6, h - .051, 0, m.oak);
  }
  for (const s of [-1, 1]) {
    box(c, .016, seam - .04, d - .075, s * (x - .045), .04, 0, m.timber);
    box(c, w - .08, seam - .04, .016, 0, .04, s * (z - .045), m.timber);
    for (const t of [-1, 1]) {
      for (const [part, height, base] of [[c, seam, 0], [lid, .094, seam + .004]] as const) {
        soft(part, m.timber, (x - .016) * s, base + height / 2, (z - .016) * t, .084, height, .084, .005);
      }
      // Raised studs on both edges of the corner stiles.
      for (const y of [.135, seam - .067]) {
        bead(c, m.brass, (x + .027) * s, y, (z - .016) * t, .009);
        bead(c, m.brass, (x - .016) * s, y, (z + .027) * t, .009);
      }
      for (const [where, y] of [[c, 0], [lid, h - .09]] as const) {
        soft(where, m.brass, (x + .027) * s, y + .045, (z - .053) * t, .012, .09, .171, .004);
        soft(where, m.brass, (x - .06) * s, y + .045, (z + .027) * t, .162, .09, .012, .004);
        for (const u of [.025, .067]) {
          bead(where, m.iron, (x + .034) * s, y + u, (z - .099) * t, .009);
          bead(where, m.iron, (x - .099) * s, y + u, (z + .034) * t, .009);
        }
      }
    }
    const band = d * .3 * s;
    soft(lid, hide, 0, h + .009, band, w + .059, .018, .087, .006);
    for (const t of [-1, 1]) {
      soft(c, hide, (x + .024) * t, seam / 2, band, .022, seam, .088, .006);
      soft(lid, hide, (x + .024) * t, h - .04, band, .022, .092, .088, .006);
      box(lid, w + .06, .005, .006, 0, h + .018, band + t * .036, m.brass);
      box(c, .004, seam, .004, x + .035, 0, band + t * .036, m.brass);
      for (let k = 0; k < 10; k++)
        box(c, .004, .013, .003, x + .036, .025 + k * (seam - .14) / 10, band + t * .027, p.linen);
    }
    drum(c, .022, .022, .146, -x, seam - .073, band, m.brass).rotation.x = Math.PI / 2;
    // Separate buckle pivots let each tongue kick outward before the lid rises.
    const clasp = group(lid, x + .052, h - .041, band);
    clasps.push(clasp);
    drum(lid, .016, .016, .12, x + .052, h - .101, band, m.brass).rotation.x = Math.PI / 2;
    for (const t of [-1, 1]) soft(clasp, m.brass, 0, -.069, t * .05, .018, .145, .014, .004);
    soft(clasp, m.brass, 0, -.134, 0, .021, .021, .11, .005);
    soft(clasp, m.brass, 0, -.063, 0, .017, .122, .014, .004);
    bead(c, m.brass, x + .037, seam - .068, band, .017);
    // Swing handles with two cast sockets.
    soft(c, m.iron, 0, seam * .55, z * s, .29, .107, .023, .009);
    for (const t of [-1, 1]) {
      bead(c, m.brass, .107 * t, seam * .58, (z + .018) * s, .026);
      box(c, .02, .078, .021, .107 * t, seam * .58 - .077, (z + .034) * s, m.brass);
    }
    soft(c, m.brass, 0, seam * .58 - .078, (z + .034) * s, .23, .027, .03, .009);
  }
  const bill = group(c, x + .009, seam * .54, 0);
  bill.rotation.x = -.075;
  box(bill, .01, .194, .254, 0, -.097, 0, m.paper);
  panel(bill, p.letter, .006, 0, 0, .252, .19).rotation.y = Math.PI / 2;
  const seal = drum(bill, .042, .046, .017, .016, -.091, .047, wax, 20);
  seal.rotation.z = Math.PI / 2;
  hoop(bill, .026, seal.position.y, .047, .035, .003).rotation.y = Math.PI / 2;
  // Eight individual rays leave the face of the wax exposed in the middle.
  bead(bill, m.brass, .026, seal.position.y, .047, .008);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    box(bill, .005, .017, .005, .027, seal.position.y + .019 * Math.cos(a) - .0085,
      .047 - .019 * Math.sin(a), m.brass).rotation.x = -a;
  }
  // An enamel compass set into the top, repeated in the tufted lining.
  drum(lid, .124, .14, .014, 0, h + .002, 0, m.brass, 32);
  for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6;
    bead(lid, m.brass, .133 * Math.cos(a), h + .01, .133 * Math.sin(a), .0055);
  }
  disk(lid, p.compass, 0, h + .017, 0, .119).rotation.x = -Math.PI / 2;
  hoop(lid, 0, h + .019, 0, .124, .005).rotation.x = Math.PI / 2;
  // The top stamp reads from above, the second one from a walk up to the latches.
  const stamps = [panel(lid, label, .274, h + .006, 0, .485, .162),
    panel(c, label, x + .033, seam * .59, 0, .446, .149)];
  stamps[0].rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  stamps[1].rotation.y = Math.PI / 2;
  for (const stamp of stamps) {
    stamp.name = 'Fragile stamp';
    stamp.visible = false;
    keepApart(stamp, true);
  }
  const parcel = lining(c, lid, p, w, d, seam, index);
  // The gift lifts independently of the case, lining, lid and hasps.
  for (const moving of [hinge, parcel, ...clasps]) keepApart(moving, true);
  return { hinge, parcel, clasps, stamps, rest: parcel.position.y };
}

export function deliveryCases({ g, M: m, updaters }: Build) {
  const stack = new Node();
  stack.name = 'Furniture delivery';
  const { x, z, scale } = HOME_DELIVERY;
  stack.position.set(x, 0, z);
  stack.scale.setScalar(scale);
  // The joined room's walker caches by obstacle-array identity. Never leave
  // a solid footprint when the last crate is gone, including on a visit.
  const foot = { x, z: z + roomAt('records'), r: .38, h: 0, aloft: false };
  let active: Room | undefined;
  g.add(stack);
  stack.visible = false;
  const hide = paint().leather.clone();
  hide.color.setHex(0xab3432);
  const brass = paint().gilt.clone();
  brass.emissive.setHex(0x301801);
  const timber = paint().walnut, oak = paint().oak;
  const wax = new LitMaterial({ color: 0xba1921, roughness: .39 });
  const label = handlingLabel();
  const cases = [-.035, .065, -.08].map((turn, index) => {
    const w = .96, h = CASE_HEIGHT, d = 1.13;
    const node = new Node();
    node.name = 'Consignment ' + (index + 1);
    stack.add(node);
    const moving = banded(node, { ...m, brass, timber, oak }, w, h, d, hide, wax, label, index);
    node.traverse(part => { part.userData.noBake = true; });
    keepApart(node, true);
    node.visible = false;
    return { node, turn, y: 0, size: 1, w, d, ...moving, age: Infinity };
  });
  keepApart(stack);
  let levels = 0, opening = -1, elapsed = 0;
  let placed: Node | undefined;
  const beside: { node: Node; base: typeof foot }[] = [];
  function onFloor(carried: Node, offset: number) {
    const handoff = carried.clone();
    handoff.name = 'Delivered by hand';
    handoff.visible = true;
    handoff.position.set(0, 0, offset / scale);
    handoff.rotation.y = -Math.PI / 2;
    handoff.scale.setScalar(1 / scale);
    stack.add(handoff);
    return handoff;
  }
  let queued: [CaseSize[], boolean] = [[], false];
  function begin(i: number) {
    opening = i;
    elapsed = 0;
    consignment.open();
  }
  unpack = () => {
    if (!levels || opening >= 0) return;
    // Accept E even during a landing. Save the receipt immediately and play the reveal separately.
    for (const part of cases.slice(0, levels)) {
      part.age = Infinity;
      part.node.visible = !placed;
      part.node.scale.setScalar(part.size);
      part.node.position.y = part.y;
      part.node.rotation.y = part.turn;
    }
    unpacking = true;
    begin(levels - 1);
  };
  cancel = () => {
    if (!active) return;
    opening = -1;
    unpacking = false;
    queued = [[], false];
    present?.(active, [], false);
  };
  present = (room, boxes, animate, carried) => {
    if (opening >= 0) { queued = [boxes, animate]; return; }
    // Items packed on the same journey share their case. The pickup
    // still reads all due receipts and can outlive this room.
    if (levels && boxes.length && carried) {
      const offset = carried.position.z - foot.z;
      if (Math.abs(offset) > .5 && !beside.some(o => Math.abs(o.base.z - carried.position.z) < .2)) {
        const base = { ...foot, z: foot.z + offset, r: .24, h: .398 };
        room.obstacles = [...room.obstacles, base];
        beside.push({ node: onFloor(carried, offset), base });
        freeParcelOffset = beside.length === 1 ? -.72 : 0;
        AHEAD.propsRev++;
      }
      return;
    }
    if ((placed || beside.length) && boxes.length) return;
    if (carried && !levels) boxes = boxes.slice(0, 1);
    const next = boxes.length;
    if (levels === next && boxes.every((box, i) => cases[i].size === box.scale
      && cases[i].stamps[0].visible === box.fragile)) return;
    placed?.removeFromParent();
    placed = undefined;
    // Keep the very same case on the floor as the porter releases it.
    // The scene can be retired separately from the worker and his donkey.
    if (next === 1 && carried) placed = onFloor(carried, carried.position.z - foot.z);
    freeParcelOffset = next ? .72 : 0;
    if (!next) {
      room.obstacles = room.obstacles.filter(o => o !== foot && !beside.some(p => p.base === o));
      for (const { node } of beside) node.removeFromParent();
      beside.length = 0;
    } else {
      foot.h = boxes.reduce((h, box) => h + CASE_STEP * box.scale, 0) * scale;
      if (placed) foot.h = .398;
      foot.r = placed ? .24 : .38 * boxes[0].scale;
      room.obstacles = levels ? [...room.obstacles] : [...room.obstacles, foot];
    }
    active = next ? room : undefined;
    stack.visible = next > 0;
    let y = 0;
    for (const [i, part] of cases.entries()) {
      const { node, turn } = part;
      const box = boxes[i];
      if (!box) { node.visible = false; part.age = Infinity; continue; }
      const unchanged = i < levels && y === part.y && part.size === box.scale
        && part.stamps[0].visible === box.fragile;
      part.y = y;
      part.size = box.scale;
      y += CASE_STEP * box.scale;
      if (unchanged) continue;
      for (const stamp of part.stamps) stamp.visible = box.fragile;
      const drop = animate && !carried && i >= levels;
      part.age = drop ? -(i - levels) * .47 : Infinity;
      node.visible = !drop && !placed;
      node.position.y = part.y;
      node.scale.setScalar(box.scale);
      node.rotation.y = turn;
      part.hinge.rotation.z = 0;
      for (const clasp of part.clasps) clasp.rotation.z = 0;
      part.parcel.position.y = part.rest;
      part.parcel.scale.setScalar(1);
      part.parcel.rotation.y = 0;
    }
    levels = next;
    AHEAD.propsRev++;
  };
  const p = new Vec3();
  updaters.push(dt => {
    if (!stack.visible) return;
    if (opening >= 0) {
      const { node, hinge, clasps, parcel, rest, y, size } = cases[opening];
      const prev = elapsed;
      elapsed += dt;
      if (placed) {
        placed.position.y = .22 * ease((elapsed - .42) / .7);
        placed.scale.setScalar(Math.max(.001, 1 - ease((elapsed - .82) / .52)) / scale);
      }
      if (opening === 0) for (const { node: side } of beside) {
        side.position.y = .22 * ease((elapsed - .42) / .7);
        side.scale.setScalar(Math.max(.001, 1 - ease((elapsed - .82) / .52)) / scale);
      }
      for (const [i, clasp] of clasps.entries()) {
        clasp.rotation.z = 1.24 * ease((elapsed - i * .077) / .105);
      }
      const lift = ease((elapsed - .145) / .5);
      hinge.rotation.z = 1.47 * lift + .045 * Math.sin(Math.PI * ease((elapsed - .61) / .16));
      parcel.position.y = rest + .50 * ease((elapsed - .47) / .65);
      parcel.rotation.y = .44 * ease((elapsed - .80) / .45);
      parcel.scale.setScalar(Math.max(.001, 1 - ease((elapsed - .99) / .32)));
      if (prev < .79 && elapsed >= .79) {
        for (let i = 0; i < 36; i++) {
          const a = i * Math.PI / 18, x = Math.cos(a), z = Math.sin(a);
          stack.localToWorld(p.set(.31 * x * size, y + (rest + .21) * size, .36 * z * size));
          particles.glow.spawn({ x: p.x, y: p.y, z: p.z, vx: x * .29, vy: .53 + i % 5 * .18, vz: z * .29,
            life: .42 + (i % 5) * .09, size: .058, sizeEnd: .004, color: col(0xffce68, 2),
            colorEnd: col(0xffb45d, 0), gravity: -.28, drag: 1.35 });
        }
      }
      node.scale.setScalar(size * Math.max(.001, 1 - ease((elapsed - 1.25) / (UNPACK_SECONDS - 1.25))));
      if (elapsed >= UNPACK_SECONDS) {
        node.visible = false;
        if (opening > 0) begin(opening - 1);
        else {
          opening = -1;
          unpacking = false;
          // Reset the previous stack even if a new order arrived mid-opening.
          const room = active!;
          present?.(room, [], false);
          if (queued[0].length) present?.(room, ...queued);
        }
      }
      return;
    }
    for (const part of cases) {
      if (!Number.isFinite(part.age)) continue;
      const prev = part.age;
      part.age += dt;
      if (part.age < 0) continue;
      const { node, y, w, d, turn, age, size } = part;
      // A short suspended turn, accelerating fall, then a much smaller rebound.
      const t = Math.min(1, age / .49), bounce = Math.min(1, Math.max(0, (age - .49) / .18));
      node.visible = true;
      node.position.y = y + .66 * (1 - t * t) + .16 * bounce * (1 - bounce);
      node.rotation.y = turn + .38 * (1 - t) ** 2;
      node.scale.setScalar(size * (.1 + .9 * (1 - (1 - Math.min(1, t * 1.75)) ** 3)));
      if (prev < .49 && age >= .49) {
        consignment.land();
        for (let i = 0; i < 30; i++) {
          const a = i * Math.PI / 15;
          const x = Math.cos(a), z = Math.sin(a), radius = .52 * size / Math.max(Math.abs(x), Math.abs(z));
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
