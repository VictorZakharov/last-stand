// What the castle's people wear on their heads: caps, kerchiefs, hoods and hats fitted to the head under them, and the
// watch's closed helm.
import { Geometry, mergeGeometries, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { toGroup } from '../../entities/models/head';
import { rowsSurface } from '../../entities/models/rowSurface';
import type { Joints } from '../../entities/models/rig';
import { lerp, TAU } from '../../util';
import type { Dress, Weights } from './dress';
import { hairCard, type Head } from './folkHead';
import { MAIL, type Look } from './looks';
import { LIVERY } from './livery';
import { smooth, V } from './tailoring';

/** A shell over the head `lift` mm off its skin, from the crown down to `edge` (the height round it, rad up). */
function headShell(head: Head, lift: number, edge: (around: number) => number): Geometry {
  const rows = 14, across = 40;
  // Turn the lining in against the face, including behind the ears. Draw
  // the final ring to one shared pole instead of leaving a pinhole.
  const angles = Array.from({ length: across + 1 }, (_, k) => TAU * k / across - Math.PI);
  const lining = angles.map(a => head.surface(a, edge(Math.abs(a)), -0.6));
  const shell = Array.from({ length: rows }, (_, row) => angles.map(a => {
    const up = lerp(edge(Math.abs(a)), Math.PI / 2, (row / rows) ** 0.85);
    return head.surface(a, up, lift);
  }));
  const pole = head.surface(0, Math.PI / 2, lift);
  const grid = [lining, ...shell];
  const made = new Geometry().setFromPoints([...grid.flat(), pole]);
  const faces: number[] = [];
  const last = rows * angles.length;
  for (let i = 0; i < last; i++) {
    if (i % angles.length === across) continue;
    const next = i + angles.length;
    faces.push(i, i + 1, next, i + 1, next + 1, next);
  }
  for (let i = 0; i < across; i++) faces.push(last + i, last + i + 1, last + angles.length);
  made.setIndex(faces);
  made.computeVertexNormals();
  return made;
}

/** Seat a round pattern on the wearer's oval brow. Measure the temples separately from the
 * forehead and occiput so the lining, brim and its fittings all share the same centre and scale. */
function hatBlock(head: Head, elevation: number, lining: number) {
  const front = head.surface(0, elevation, lining), back = head.surface(Math.PI, elevation, lining);
  const left = head.surface(Math.PI / 2, elevation, lining), right = head.surface(-Math.PI / 2, elevation, lining);
  const width = (left.x - right.x) * 0.5;
  const depth = (front.z - back.z) * 0.5;
  const y = (front.y + back.y + left.y + right.y) * 0.25;
  const z = (front.z + back.z) * 0.5;
  const crown = head.surface(0, Math.PI / 2, lining).y - y;
  return { width: Math.abs(width), depth, y, z, crown };
}

/** Hair wound up at `back` of a head: two locks coiled in to the middle of it, and the pins that hold them. */
function coiled(dress: Dress, at: Node, back: Vec3): void {
  const [round, turns] = [0.047, 2.4];
  const place = (geometry: Geometry): Geometry => geometry.rotateX(-0.3).rotateY(Math.PI).translate(back.x, back.y, back.z);
  const on = (angle: number, down: number, out = 1): Vec3 => new Vec3(
    Math.sin(down) * Math.cos(angle) * round * 1.08 * out, Math.sin(down) * Math.sin(angle) * round * out, Math.cos(down) * round * 0.72 * out);
  dress.add(place(shapes.sphere(round, 14, 10).scale(1.05, 0.98, 0.7)), 0x77736f, at);
  for (const lock of [0, 1]) {
    const line = Array.from({ length: 34 }, (_, k) => on(lock * Math.PI + (TAU * turns * k) / 33, lerp(1.75, 0.12, k / 33)));
    dress.add(place(shapes.tube(new shapes.CatmullRom3(line), 80, 0.0098, 7)), lock ? 0x9a9692 : 0x868380, at);
  }
  for (const angle of [0.6, 2.7]) {
    const [head, point] = [on(angle, 1.35, 1.42), on(angle + 2.4, 1.2, 0.9)];
    dress.add(place(shapes.tube(new shapes.CatmullRom3([head, point]), 1, 0.0022, 5)), 0xc9a24a, at, 'metal');
    dress.add(place(shapes.sphere(0.0062, 8, 6).translate(head.x, head.y, head.z)), 0xc9a24a, at, 'metal');
  }
}

/** Comb the centre front into Isolde's bun. At ward detail the two sides
 * of the part left a bare patch of the flat grey cap above the circlet. */
function sweptFront(head: Head): void {
  const locks = head.hair[1];
  if (!locks) return;
  const centre = toGroup(0, 128, -12);
  const fringe = Array.from({ length: 15 }, (_, i) => {
    const az = (i - 7) * 0.065;
    const hairline = toGroup(0, 188 + Math.abs(az) * 14 + (i % 3), 0).y;
    let root = 0.35;
    while (root < 1.25 && head.surface(az, root).y < hairline) root += 0.012;
    const pts = Array.from({ length: 10 }, (_, k) => {
      const t = k / 9;
      const angle = az * (1 + 1.8 * t) - 0.06 * Math.sin(t * Math.PI);
      const lift = (8 + i % 5) * Math.sin(t * Math.PI) ** 0.58;
      return head.surface(angle, lerp(root, 1.52 - 0.055 * (i % 4), t), lift);
    });
    return hairCard(pts, t => 0.015 * (0.2 + 0.8 * smooth(0, 0.2, t)), centre, 14, az * 0.35,
      t => (0.61 + 0.1 * (i % 4)) * (0.6 + 0.4 * smooth(0, 0.25, t)));
  });
  // Keep the portrait's shared geometry untouched, and retain its strand material.
  locks.geometry = mergeGeometries([locks.geometry, ...fringe]);
  for (const card of fringe) card.dispose();
}

/** What's worn on a head with a face. */
export function dressHead(dress: Dress, j: Joints, head: Head, look: Look): void {
  const at = head.group;
  if (look.bun) {
    sweptFront(head);
    const back = head.surface(Math.PI, 0.35, 18);
    coiled(dress, at, back);
    const circlet = Array.from({ length: 28 }, (_, k) => {
      const a = TAU * k / 28 - Math.PI;
      // Ease the gold against the bare brow before it slips into the hair.
      const lift = lerp(2.3, 5, smooth(0.44, 0.96, Math.abs(a)));
      return head.surface(a, 0.62 - 0.1 * Math.cos(a), lift);
    });
    dress.add(shapes.tube(new shapes.CatmullRom3(circlet, true), 56, 0.0036, 6, true), 0xc9a24a, at, 'metal');
  }
  if (!look.hat) return;
  const { kind, colour } = look.hat;
  if (kind === 'cap' || kind === 'kerchief') {
    const trim = Array.from({ length: 32 }, (_, k) => {
      const a = TAU * k / 32 - Math.PI;
      const edge = kind === 'cap' ? lerp(0.52, 0.08, smooth(0.6, 2.4, Math.abs(a))) : lerp(0.72, -0.12, smooth(0.7, 2.3, Math.abs(a)));
      return head.surface(a, edge + 0.055, 15);
    });
    dress.add(shapes.tube(new shapes.CatmullRom3(trim, true), 36, 0.006, 5, true), kind === 'cap' ? LIVERY : 0xe1ab68, at);
  }
  if (kind === 'cap') {
    for (const lock of head.hair) lock.visible = false;
    dress.add(headShell(head, 11, (a) => lerp(0.52, 0.08, smooth(0.6, 2.4, a))), colour, at);
    const { width, depth, y, z, crown } = hatBlock(head, 0.42, 14);
    dress.add(shapes.sphere(1, 24, 14).scale(width * 1.14, crown * 0.65, depth * 1.08)
      .translate(0, y + crown * 0.61, z - 0.009), colour, at);
  } else if (kind === 'kerchief') {
    head.hair.slice(1).forEach((lock) => { lock.visible = false; });
    dress.add(headShell(head, 13, (a) => lerp(0.72, -0.12, smooth(0.7, 2.3, a))), colour, at);
    const knot = head.surface(Math.PI, -0.1, 18);
    dress.add(shapes.sphere(0.023, 10, 8).translate(knot.x, knot.y, knot.z), colour, at);
    for (const side of [-1, 1]) {
      dress.add(shapes.cone(0.026, 0.13, 8).scale(1, 1, 0.35).rotateZ(Math.PI + side * 0.35)
        .translate(knot.x + side * 0.03, knot.y - 0.06, knot.z - 0.006), colour, at);
    }
  } else if (kind === 'straw') {
    for (const lock of head.hair.slice(1)) lock.visible = false;
    const { width, depth, y, z, crown } = hatBlock(head, 0.46, 16);
    const fit = (g: Geometry) => g.scale(width / 0.104, (crown + 0.023) / 0.126, depth / 0.107).translate(0, y, z);
    const brim = [[0.105, 0.004], [0.128, -0.004], [0.232, -0.014], [0.237, -0.004], [0.18, 0.008],
      [0.128, 0.018], [0.118, 0.07], [0.104, 0.105], [0.06, 0.122], [0, 0.126]];
    const straw = fit(shapes.lathe(brim.map(([r, h]) => new Vec2(r, h)), 40));
    dress.add(straw, colour, at);
    const angles = Array.from({ length: 41 }, (_, k) => TAU * k / 40);
    const seat = angles.map(a => head.surface(a > Math.PI ? a - TAU : a, 0.46, -0.6));
    const lip = angles.map((_, k) => new Vec3().fromBufferAttribute(straw.attributes.position, k * brim.length));
    dress.add(rowsSurface([seat, lip]), 0x8e5933, at);
    const band = [[0.126, 0.019], [0.129, 0.019], [0.123, 0.049], [0.12, 0.049]];
    dress.add(fit(shapes.lathe(band.map(([r, h]) => new Vec2(r, h)), 40)), 0x6b2f2a, at);
  } else if (kind === 'hood') {
    // (down, in a roll round the neck, on the back whatever the head does)
    dress.add(shapes.torus(0.108, 0.036, 10, 28).rotateX(Math.PI / 2 + 0.2).translate(0, 1.492, -0.018), colour, j.root,
      'cloth', (_at, by) => by(j.chest, 1));
  } else {
    for (const lock of head.hair) lock.visible = false;
    const { width, depth, y, z, crown } = hatBlock(head, 0.52, 19);
    const fit = (g: Geometry) => g.scale(width / 0.106, (crown + 0.035) / 0.138, depth / 0.117)
      .rotateX(-0.055).translate(0, y, z);
    const profile = [[0.09, -0.003], [0.178, -0.015], [0.182, -0.009], [0.128, 0.004], [0.121, 0.02], [0.112, 0.068], [0.078, 0.112], [0.03, 0.134], [0, 0.138]];
    dress.add(fit(shapes.lathe(profile.map(([r, h]) => new Vec2(r, h)), 32)), colour, at, 'metal');
    // (the mail coif under it, round the face)
    for (const [r, h] of [[0.179, -0.012], [0.124, 0.015], [0.119, 0.031]]) {
      dress.add(fit(shapes.torus(r, 0.005, 5, 32).rotateX(Math.PI / 2).translate(0, h, 0)), 0xc2924f, at, 'metal');
    }
    for (let k = 0; k < 14; k++) {
      const a = k * TAU / 14;
      dress.add(fit(shapes.sphere(0.006, 7, 4).translate(0.12 * Math.sin(a), 0.025, 0.12 * Math.cos(a))),
        0xf1c878, at, 'metal');
    }
    dress.add(headShell(head, 9, (a) => lerp(0.55, -0.75, smooth(0.95, 1.4, a))), MAIL, at, 'metal');
  }
}

/** A closed helm on the head's joint, its mail (or a `quilted` coif) down into the collar, a plume if he has one. */
export function dressHelm(dress: Dress, j: Joints, { plate, plume }: NonNullable<Look['helm']>, quilted = false): void {
  const helm = [[0.098, -0.012], [0.106, 0.03], [0.112, 0.09], [0.115, 0.14], [0.106, 0.19], [0.078, 0.235], [0.036, 0.268], [0, 0.284]];
  dress.add(shapes.lathe(helm.map(([r, y]) => new Vec2(r, y)), 28).scale(0.92, 1, 1.12), plate, j.head, 'metal');
  // A hinged visor with a recessed eye band, a rolled lip and two banks of vents.
  // Make every fitting from the same sections so it stays seated on the curve.
  const rim = 0xd3a354;
  const front = (a: number, y: number, depth: number, lift = 0): Vec3 =>
    V(Math.sin(a) * (0.116 + lift), y, Math.cos(a) * (depth + lift) + 0.017 * (1 - Math.abs(Math.sin(a))) ** 4);
  const plateRow = (rows: number[][], colour: number) => {
    const visor = rowsSurface(rows.map(([y, d]) => Array.from({ length: 25 }, (_, i) => front((i - 12) * 0.119, y, d))));
    dress.add(visor, colour, j.head, 'metal');
  };
  plateRow([[0.018, 0.116], [0.045, 0.14], [0.093, 0.151], [0.118, 0.145], [0.125, 0.15]], plate);
  plateRow([[0.122, 0.139], [0.151, 0.137]], 0x111923);
  plateRow([[0.148, 0.153], [0.156, 0.151], [0.186, 0.128], [0.198, 0.107]], plate);
  plateRow([[0.145, 0.153], [0.153, 0.155]], rim);
  plateRow([[0.119, 0.152], [0.126, 0.152]], 0x485668);
  plateRow([[0.036, 0.137], [0.044, 0.144]], rim);
  const ridgeLine = [V(0, 0.041, 0.16), V(0, 0.093, 0.171), V(0, 0.132, 0.166), V(0, 0.152, 0.17), V(0, 0.182, 0.15)];
  dress.add(shapes.tube(new shapes.CatmullRom3(ridgeLine), 10, 0.009, 6), rim, j.head, 'metal');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const a = side * (0.17 + i * 0.167);
      const line = [front(a, 0.057, 0.143, 0.002), front(a, 0.093, 0.151, 0.002), front(a, 0.109, 0.148, 0.002)];
      dress.add(shapes.tube(new shapes.CatmullRom3(line), 5, 0.0048, 6), 0x0d1319, j.head);
    }
    const pivot = side * 0.117;
    dress.add(shapes.cylinder(0.033, 0.033, 0.013, 12).rotateZ(Math.PI / 2).translate(pivot, 0.136, 0.01), 0x404956, j.head, 'metal');
    dress.add(shapes.sphere(0.014, 8, 6).translate(side * 0.128, 0.136, 0.01), rim, j.head, 'metal');
  }
  const ridge = [V(0, 0.172, 0.133), V(0, 0.232, 0.095), V(0, 0.288, 0.012),
    V(0, 0.255, -0.071), V(0, 0.19, -0.12), V(0, 0.09, -0.129)];
  dress.add(shapes.tube(new shapes.CatmullRom3(ridge), 20, 0.008, 6), rim, j.head, 'metal');
  // The visor stands out from the bowl at the front. Along the back the
  // steel follows the narrower oval, so seat the rear rivets on that oval.
  const level = 0.174;
  const bowl = lerp(0.115, 0.106, (level - 0.14) / (0.19 - 0.14));
  const visor = lerp(0.151, 0.128, (level - 0.156) / (0.186 - 0.156));
  for (let k = 0; k < 12; k++) {
    const a = k * TAU / 12;
    const at = Math.cos(a) > 0.1 ? front(a, level, visor, 0.002)
      : V((bowl * 0.92 + 0.002) * Math.sin(a), level, (bowl * 1.12 + 0.002) * Math.cos(a));
    dress.add(shapes.sphere(0.0065, 6, 4).translate(at.x, at.y, at.z), 0xe3bc71, j.head, 'metal');
  }
  for (const y of [0.017, 0.178]) {
    dress.add(shapes.torus(y > 0.1 ? 0.108 : 0.105, 0.007, 5, 24).rotateX(Math.PI / 2)
      .scale(0.94, 1, 1.14).translate(0, y, 0), rim, j.head, 'metal');
  }
  for (const side of [-1, 1]) {
    dress.add(shapes.cylinder(0.022, 0.022, 0.014, 10).rotateZ(Math.PI / 2).translate(side * 0.105, 0.136, 0.01),
      rim, j.head, 'metal');
  }
  // (tucked in at the mantle's collar: spread over it, the steel came through its front in a ragged patch)
  const drape = [[0.096, -0.105], [0.099, -0.07], [0.101, -0.03], [0.101, 0.02]];
  const under: Weights = (at, by) => {
    const share = smooth(1.42, 1.56, at.y);
    by(j.head, share);
    by(j.chest, 1 - share);
  };
  for (let i = 0; i < 4; i++) {
    const y = 0.006 - 0.023 * i;
    // Follow the oval and the bend into the collar with the mail itself.
    const n = drape.findIndex(([, high]) => high >= y);
    const [r, low] = drape[n - 1], [next, high] = drape[n];
    const radius = lerp(r, next, (y - low) / (high - low));
    dress.add(shapes.torus(radius + 0.001, 0.006, 4, 24).rotateX(Math.PI / 2)
      .scale(1.05, 1, 0.98).translate(0, y, 0), i === 3 ? rim : 0x526070, j.head, 'metal', under);
  }
  dress.add(shapes.lathe(drape.map(([r, y]) => new Vec2(r, y)), 28).scale(1.05, 1, 0.98), quilted ? 0x7d6845 : plume ? MAIL : 0x525862, j.head,
    quilted ? 'cloth' : 'metal', under);
  if (plume) {
    const tail = shapes.tube(new shapes.CatmullRom3([V(0, 0.27, -0.01), V(0, 0.345, -0.05), V(0, 0.33, -0.15), V(0, 0.22, -0.2)]), 14, 0.03, 8);
    dress.add(tail.scale(0.7, 1, 1), plume, j.head);
    for (let k = -2; k <= 2; k++) {
      const x = k * 0.012;
      const plumeLine = [V(0, 0.279, -0.02), V(x, 0.348, -0.07), V(x * 1.7, 0.316 - 0.015 * k, -0.164),
        V(x * 1.3, 0.189 + 0.024 * k, -0.203 - 0.009 * k)];
      dress.add(shapes.tube(new shapes.CatmullRom3(plumeLine), 10, 0.013, 5), k === 0 ? rim : plume, j.head);
    }
    dress.add(shapes.cylinder(0.038, 0.025, 0.035, 12).translate(0, 0.29, -0.014), rim, j.head, 'metal');
  }
}
