// Worn Mage items share the existing grip, finger, book and coat joints.
// Merge the static parts of each variant by material, then switch its mount.
import { type Geometry, type Material, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Gear, Slot } from '../../types';
import { clamp, lerp, smooth, TAU } from '../../util';
import { belt, gem, plate, taperTube, type SurfaceFn } from './armor';
import type { Hand } from './hands';
import { necklaces, rings } from './mageJewelry';
import { beltLine, facingUV, ribbonUV, waistBlend } from './mageBrocade';
import { lozenge } from './mageRegalia';
import { joint, type Joints } from './rig';
import { lathe, Sculpt } from './shapes';
import { tunicBack, tunicFront } from './tunic';

interface Fabrics {
  orb: Node;
  lantern: Node;
  gold: Material; brass: Material; silver: Material; stone: Material; bezel: Material;
  steel: Material; amber: Material; crimson: Material; paper: Material; brocade: Material; leather: Material; coat: Material; wood: Material;
}

export function* wardrobe(j: Joints, left: Hand, book: Node, bookTop: Vec3, turn: number, staff: Node, m: Fabrics) {
  const { gold, brass, silver, steel, stone, bezel, paper, leather, coat, wood } = m;
  const mounts = new Map<Slot, Node[]>();
  const mount = (slot: Slot, base: string, parent: Node) => {
    const node = joint(parent);
    node.visible = false;
    node.name = base;
    const set = mounts.get(slot) ?? [];
    set.push(node);
    mounts.set(slot, set);
    return node;
  };
  const s = new Sculpt();
  // Match the coat harness' weights at the waist. Otherwise the panel's
  // bottom swings through the coat whenever he twists to cast.
  const layer = (geo: Geometry, material: Material, parent: Node) => {
    if (!mounts.get('chest')?.includes(parent)) return s.add(geo, material, parent);
    return s.skinChain(waistBlend(geo), material, parent, [j.chest, j.spine]);
  };
  const line = (parent: Node, points: Vec3[], r: number, metal = gold) =>
    layer(taperTube(points, () => r, points.length - 1, 5), metal, parent);

  rings(s, left, (base, parent) => mount('ring', base, parent), m);
  yield;
  necklaces(s, j.chest, (base, parent) => mount('amulet', base, parent), m);
  yield;

  // Tome uses the existing bound volume. Alternatives pivot about the same
  // hanging point when he sits, leaving the casting hand free.
  for (const base of ['Orb', 'Focus', 'Codex', 'Lantern']) {
    const node = mount('offhand', base, book);
    node.position.copy(bookTop);
    node.rotation.y = turn;
    s.add(shapes.torus(0.024, 0.004, 5, 12), brass, node, [0, -0.016, 0]);
    if (base === 'Codex') {
      s.add(shapes.box(0.146, 0.17, 0.043), paper, node, [0, -0.119, 0]);
      for (const z of [-0.026, 0.026]) s.add(shapes.box(0.15, 0.178, 0.009), coat, node, [0, -0.119, z]);
      for (const y of [-0.081, -0.157]) {
        s.add(shapes.box(0.154, 0.019, 0.065), leather, node, [0, y, 0]);
        s.add(shapes.box(0.035, 0.026, 0.013), gold, node, [0.069, y, 0.034]);
      }
      s.add(shapes.torus(0.031, 0.003, 4, 16), gold, node, [0, -0.119, 0.031]);
      s.add(gem(0.015), stone, node, [0, -0.119, 0.034]);
    } else if (base === 'Lantern') {
      // Open between the cap and the oil reservoir. The six rails follow
      // the pane corners, leaving the flame visible from either side.
      const cage = joint(node);
      cage.position.z = 0.028;
      cage.rotation.y = -0.14;
      cage.add(m.lantern);
      s.add(lathe([[0.001, -0.202], [0.052, -0.202], [0.066, -0.19],
        [0.062, -0.178], [0.026, -0.174], [0.023, -0.17], [0.001, -0.17]], 6), steel, cage);
      s.add(lathe([[0.001, -0.079], [0.064, -0.079], [0.067, -0.074],
        [0.031, -0.048], [0.028, -0.037], [0.001, -0.037]], 6), steel, cage);
      s.add(lathe([[0.021, -0.172], [0.015, -0.165], [0.008, -0.164], [0.007, -0.159]], 8), brass, cage);
      s.add(shapes.cylinder(0.003, 0.003, 0.009, 6), steel, cage, [0, -0.161, 0]);
      // Brass lips, vent cap and the seat of the bail.
      s.add(lathe([[0.065, -0.188], [0.067, -0.184], [0.064, -0.179]], 6), brass, cage);
      s.add(lathe([[0.066, -0.08], [0.069, -0.076], [0.067, -0.073]], 6), brass, cage);
      s.add(lathe([[0.032, -0.049], [0.034, -0.045], [0.029, -0.043]], 6), brass, cage);
      s.add(lathe([[0.029, -0.038], [0.03, -0.034], [0.013, -0.029], [0.001, -0.029]], 8), brass, cage);
      for (let i = 0; i < 6; i++) {
        const a = TAU * i / 6;
        const corner = (r: number, y: number) => new Vec3(r * Math.sin(a), y, r * Math.cos(a));
        s.add(taperTube([corner(0.057, -0.18), corner(0.049, -0.078)], () => 0.004, 1, 5), steel, cage);
        for (const y of [-0.173, -0.084]) {
          s.add(shapes.octahedron(0.007), brass, cage, corner(y < -0.1 ? 0.057 : 0.049, y).toArray(),
            [0, a, 0], [1, 1.9, 1]);
        }
        s.add(taperTube([corner(0.066, -0.075), corner(0.031, -0.047)], () => 0.0018, 1, 4), brass, cage);
      }
    } else if (base === 'Orb') {
      // A bail over the globe, with four talons rising from the cup.
      // The feet land on a stepped rim instead of a solid pedestal.
      const z = 0.036;
      m.orb.position.set(0, -0.112, z);
      node.add(m.orb);
      s.add(lathe([[0.035, -0.056], [0.031, -0.047], [0.015, -0.043], [0.009, -0.034]], 12), brass, node, [0, 0, z]);
      s.add(shapes.torus(0.019, 0.004, 5, 12), gold, node, [0, -0.029, 0.018], [0, Math.PI / 2, 0]);
      s.add(lathe([[0.006, -0.179], [0.037, -0.174], [0.059, -0.148], [0.063, -0.14]], 16), brass, node, [0, 0, z]);
      s.add(lathe([[0.001, -0.205], [0.059, -0.205], [0.068, -0.199], [0.064, -0.193],
        [0.036, -0.19], [0.022, -0.169]], 16), steel, node, [0, 0, z]);
      for (const y of [-0.196, -0.141]) s.add(shapes.torus(0.064, 0.003, 4, 16), gold, node, [0, y, z], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        const point = (r: number, y: number, turn = 0) => new Vec3(r * Math.sin(a + turn), y, z + r * Math.cos(a + turn));
        s.add(taperTube([point(0.054, -0.195), point(0.044, -0.166), point(0.064, -0.14),
          point(0.068, -0.115, 0.08), point(0.063, -0.088, 0.17)], t => 0.009 * (1 - t) + 0.001, 7, 5), gold, node);
        s.add(shapes.octahedron(0.012), gold, node, point(0.067, -0.14).toArray(), [0, a, 0], [1, 1.55, 0.55]);
        s.add(shapes.octahedron(0.007), m.amber, node, point(0.072, -0.14).toArray(), [0, a, 0], [1, 1.4, 0.55]);
      }
    } else {
      s.add(shapes.octahedron(0.087), stone, node, [0, -0.115, 0.015], [0, 0, 0], [0.417, 1, 0.47]);
      for (const side of [-1, 1]) s.add(shapes.octahedron(0.048), silver, node,
        [side * 0.056, -0.142, 0.015], [0, 0, -0.22 * side], [0.47, 1, 0.47]);
      s.add(shapes.torus(0.079, 0.005, 5, 18), gold, node, [0, -0.197, 0.015], [Math.PI / 2, 0, 0], [1, 0.49, 1]);
    }
    yield;
  }

  // One continuous facing, opening out from the throat. Carry the thread
  // over the chest/spine bend right down to the top of the belt.
  for (const base of ['Vestments', 'Raiment']) {
    const node = mount('chest', base, j.chest);
    const vest = base === 'Vestments';
    const panel: SurfaceFn = (u, v, out) => {
      const a = 2 * u - 1;
      const y = lerp(0.282 - 0.026 * a * a, beltLine(j), v);
      const x = a * (vest ? 0.048 + 0.011 * v : lerp(0.123, 0.054, v));
      const lift = lerp(0.02, 0.018, smooth(clamp((v - 0.82) / 0.18, 0, 1))) - 0.01 * (1 - v) ** 12;
      return out.copy(tunicFront(x, y, lift));
    };
    layer(plate(panel, 12, 12, 0, facingUV), m.brocade, node);
    if (!vest) continue; // The broad raiment carries its own woven borders.
    for (const u of [0, 1]) {
      const seam = Array.from({ length: 13 }, (_, i) => panel(u, i / 12, new Vec3()));
      line(node, seam, 0.002, silver);
    }
  }
  yield;
  // Under a raised hood the moving cape takes the whole shoulder.
  // Let the Mantle emerge from beneath it as two long stole ends.
  {
    const node = mount('chest', 'Mantle', j.chest);
    for (const side of [-1, 1]) {
      const stole: SurfaceFn = (u, v, out) => {
        const x = side * (lerp(0.076, 0.09, v) + (u - 0.5) * 0.053);
        const y = lerp(0.259, beltLine(j), v);
        return out.copy(tunicFront(x, y, lerp(0.012, 0.024, smooth(clamp(v * 5, 0, 1)))));
      };
      layer(plate(stole, 5, 12, 0, (u, v) => ribbonUV(u, 0.5 * v)), m.brocade, node);
    }
  }
  yield;
  // Both ends of the sash tuck under the belt. Round the shoulder in
  // one strip so there is no cut edge even without the ceremonial stole.
  const garb = mount('chest', 'Garb', j.chest);
  const sashTop = joint(garb);
  {
    const sash: SurfaceFn = (u, v, out) => {
      const a = 2 * u - 1, t = Math.abs(2 * v - 1);
      const drop = Math.max(0, (t - 0.2) / 0.8);
      const x = lerp(0.116, -0.065, drop) + a * 0.037;
      const shoulder = 0.258 - 0.009 * a;
      const y = lerp(shoulder, beltLine(j), drop);
      const face = (v <= 0.5 ? tunicFront : tunicBack)(x, y, 0.012);
      if (t >= 0.2) return out.copy(face);
      const arc = t * Math.PI / 0.4;
      return out.set(face.x, y + (0.04 - 0.004 * a) * Math.cos(arc), face.z * Math.sin(arc));
    };
    // End under the cape when one is worn. Its hidden middle section
    // would otherwise poke through when the shoulder turns forward.
    const strip = (start: number, end: number, rows: number) =>
      plate((u, v, out) => sash(u, lerp(start, end, v), out), 6, rows, 0,
        (u, v) => ribbonUV(u, lerp(start, end, v)));
    layer(strip(0, 0.3, 9), m.brocade, garb);
    s.add(strip(0.3, 0.7, 12), m.brocade, sashTop);
    layer(strip(0.7, 1, 9), m.brocade, garb);
  }
  yield;
  for (const [side, elbow] of [[1, j.elbowL], [-1, j.elbowR]] as const) {
    for (const base of ['Wraps', 'Grips', 'Handguards']) {
      const node = mount('hands', base, elbow);
      if (base === 'Wraps') {
        for (let k = 0; k < 7; k++) {
          const r = 0.036 + k * 0.00255;
          s.add(belt(r, r - 0.007 + k * 0.001, -0.257 + k * 0.02, 0.026, 0.004, 0.009 * Math.sin(k), 12), paper, node);
        }
      } else if (base === 'Grips') {
        for (const y of [-0.213, -0.255]) s.add(belt(0.042, 0.037, y, 0.034, 0.005, 0, 12), leather, node);
        for (const y of [-0.2, -0.264]) s.add(belt(0.046, 0.041, y, 0.007, 0.004, 0, 12), gold, node);
      } else {
        for (let k = 0; k < 3; k++) {
          const r = 0.044 + k * 0.006;
          s.add(lathe([[r, 0], [r + 0.007, 0.046], [r + 0.005, 0.051]], 12), silver, node, [0, -0.27 + k * 0.049, 0]);
          s.add(belt(r + 0.007, r + 0.007, -0.225 + k * 0.049, 0.008, 0.002, 0, 12), gold, node);
        }
        s.add(lozenge(0.063), bezel, node, [side * 0.057, -0.19, 0], [0, side * Math.PI / 2, 0]);
      }
      yield;
    }
  }

  // The same school cut, shot origin and animation travel to the end of
  // each haft. Leave room inside the cage for the rotating satellites.
  const cuts = [
    { base: 'Wand', foot: -0.16, top: 0.46, scale: 0.38, tines: 0 },
    { base: 'Rod', foot: -0.5, top: 0.58, scale: 0.64, tines: 0 },
    { base: 'Spire', foot: -1.06, top: 0.68, scale: 1, tines: 3 },
    { base: 'Scepter', foot: -0.24, top: 0.5, scale: 0.52, tines: 6 },
  ];
  const chased: Node[] = [];
  for (const { base, foot, top, scale, tines } of cuts) {
    const node = mount('weapon', base, staff);
    if (base === 'Wand') {
      // Keep the staff's grip only inside the fingers. Ivory tapers from
      // the ferrule to a fine point beneath the floating school crystal.
      s.add(lathe([[0.014, foot + 0.012], [0.022, -0.092], [0.026, -0.058], [0.026, 0.049],
        [0.019, 0.081]], 12), leather, node);
      s.add(lathe([[0.002, foot], [0.017, foot + 0.012], [0.018, foot + 0.021],
        [0.016, foot + 0.03]], 10), brass, node);
      s.add(lathe([[0.022, 0.064], [0.022, 0.076], [0.013, 0.084], [0.011, 0.101]], 10), gold, node);
      s.add(lathe([[0.011, 0.098], [0.007, 0.24], [0.004, top]], 10), paper, node);
      s.add(lathe([[0.004, top - 0.03], [0.008, top - 0.023], [0.005, top],
        [0.012, top + 0.019], [0.001, top + 0.025]], 8), brass, node);
      const petals = joint(node);
      chased.push(petals);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        const p = (r: number, y: number) => new Vec3(r * Math.sin(a), y, r * Math.cos(a));
        s.add(taperTube([p(0.018, 0.08), p(0.011, 0.102), p(0.009, 0.165)],
          t => 0.004 * (1 - t) + 0.0007, 4, 4), brass, node);
        s.add(taperTube([p(0.007, top), p(0.019, top + 0.019), p(0.027, top + 0.04)],
          t => 0.0045 * (1 - t) + 0.0007, 4, 4), gold, petals);
        s.add(shapes.octahedron(0.006), gold, petals, p(0.019, -0.097).toArray(), [0, a, 0], [1, 3, 0.55]);
      }
      yield;
      continue;
    }
    const rod = base === 'Rod', scepter = base === 'Scepter';
    const metal = rod || base === 'Spire' ? silver : gold;
    // Slim the shaft outside the fist. The fingers close on the same grip for every cut.
    const end = scepter ? 0.016 : rod ? 0.018 : 0.026;
    if (rod || scepter) {
      s.add(lathe([[end, foot + 0.024], [end, -0.1], [0.026, -0.08], [0.026, 0.08],
        [end, 0.1], [end, top]], 12), scepter ? gold : steel, node);
    } else {
      s.add(lathe([[0.024, foot + 0.024], [0.026, -0.08], [0.026, 0.08], [end, top]], 12), wood, node);
    }
    s.add(lathe([[0.004, foot], [end + 0.006, foot + 0.022], [end + 0.001, foot + 0.058]], 10), brass, node);
    for (const y of [-0.079, 0.078]) s.add(belt(0.026, 0.026, y, 0.019, 0.005, 0, 12), brass, node);
    s.add(lathe([[end, -0.065], [end + 0.008, -0.059], [end + 0.002, -0.04],
      [0.068 * scale, -0.012], [0.065 * scale, 0], [0.001, 0.012]], 10), metal, node, [0, top, 0]);
    if (scepter) {
      // A short gilded baton with a jeweled pommel just below the wrist.
      s.add(lathe([[0.028, -0.078], [0.027, 0.079]], 12), leather, node);
      s.add(lathe([[end, foot + 0.035], [0.03, foot + 0.05], [0.029, foot + 0.065],
        [end, foot + 0.08]], 8), gold, node);
      for (const y of [0.11, 0.128, top - 0.089, top - 0.07]) {
        s.add(lathe([[end, y - 0.005], [0.021, y], [end, y + 0.005]], 10), brass, node);
      }
      const inlay = joint(node);
      chased.push(inlay);
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6;
        const at = (r: number, y: number) => new Vec3(r * Math.sin(a), y, r * Math.cos(a));
        s.add(shapes.octahedron(0.007), brass, node, at(end, 0.27).toArray(), [0, a, 0], [1, 18, 0.4]);
        for (const y of [0.17, top - 0.13]) {
          s.add(shapes.octahedron(0.01), gold, inlay, at(end, y).toArray(), [0, a, 0], [1, 2.5, 0.6]);
          s.add(shapes.octahedron(0.006), m.crimson, inlay, at(end + 0.005, y).toArray(), [0, a, 0], [1, 2.2, 0.45]);
        }
        s.add(shapes.octahedron(0.007), stone, inlay, at(0.028, foot + 0.057).toArray(), [0, a, 0], [1, 1.3, 0.6]);
      }
    }
    if (rod) {
      for (let i = 0; i < 4; i++) s.add(belt(end, end, 0.128 + i * 0.114, 0.009, 0.003, 0.014, 10), gold, node);
      for (const side of [-1, 1]) {
        line(node, [new Vec3(0, top - 0.02, 0), new Vec3(side * 0.103, top + 0.026, 0),
          new Vec3(side * 0.115, top + 0.24 * scale, 0)], 0.009, silver);
      }
      for (const angle of [-0.38, 0.38]) s.add(shapes.torus(0.115, 0.006, 5, 20), gold, node,
        [0, top + 0.24 * scale, 0], [Math.PI / 2 + angle, 0, 0]);
    }
    for (let i = 0; i < tines; i++) {
      const a = TAU * i / tines;
      const p = (r: number, h: number) => new Vec3(Math.sin(a) * scale * r, top + h * scale, Math.cos(a) * scale * r);
      s.add(taperTube([p(0.043, -0.028), p(0.153, 0.056), p(0.17, 0.19), scepter ? p(0.09, 0.37) : p(0.15, 0.5)],
        t => scale * (0.026 - 0.024 * t), 6, 5), metal, node);
      s.add(shapes.octahedron(0.024 * scale), brass, node, p(0.153, 0.056).toArray(), [0, a, 0], [1, 1.75, 1]);
    }
    yield;
  }
  s.build();
  return {
    parts: (slot: Slot) => mounts.get(slot) ?? [],
    set(gear: Gear, gloved: boolean, overShoulders: boolean) {
      for (const [slot, nodes] of mounts) {
        const base = slot === 'weapon' ? gear.weapon : gear.bases?.[slot];
        for (const node of nodes) {
          node.visible = node.name === base && (slot !== 'chest' || gear.chest) && (slot !== 'hands' || gear.hands);
          if (slot === 'chest' && node.name === 'Mantle' && overShoulders) node.visible = false;
          // Let the chain follow the outer layer at the chest.
          if (slot === 'amulet' && base !== 'Choker') {
            const panel = gear.chest && (gear.bases?.chest === 'Vestments' || gear.bases?.chest === 'Raiment');
            node.scale.z = overShoulders ? 1.105 : panel ? 1.04 : 0.951;
          }
          if (slot === 'ring') node.scale.setScalar(gloved ? 1.1 : 1);
        }
      }
      sashTop.visible = !overShoulders;
      const rarity = gear.rarity.weapon;
      for (const detail of chased) detail.visible = rarity === 'legendary' || rarity === 'ascendant' || rarity === 'ultimate';
      return cuts.find(c => c.base === gear.weapon);
    },
  };
}
