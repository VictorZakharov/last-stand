// The castle's horses in their stalls (data/castle.ts `STALLS`): each stands with its head out over the half door,
// looking about, shaking its mane, flicking its ears and its tail. Its body stands still, so only its neck, its head and
// its tail are parts of their own.
import { valueNoise3 } from '../../core/patterns';
import { PLACES, STABLE_DEEP, STALLS } from '../../data/castle';
import { fromFrame, groundAt, within } from '../../data/castlePlan';
import { Color, floats, LitMaterial, Node, Vec3, type Geometry, type Mesh } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { rowsSurface } from '../../entities/models/merchant';
import { Sculpt, taperTube } from '../../entities/models/shapes';
import { clamp, damp, mulberry, TAU } from '../../util';
import { Laid } from './eased';
import { muscled, muscleLight } from './horseMuscle';
import { surface } from './surfaceMaps';

const COATS = {
  // sorted
  bay: { coat: 0x5e3b28, dark: 0x17100c, sock: 0x17100c, muzzle: 0x2b1a12, blaze: false },
  chestnut: { coat: 0x84543a, dark: 0x4a2a1b, sock: 0xd8cbb8, muzzle: 0x6b4632, blaze: true },
  grey: { coat: 0xaaa79e, dark: 0x494341, sock: 0x716c67, muzzle: 0x544b44, blaze: false },
} as const;

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

export interface Horse {
  root: Node;
  head: Node;
  /** `seenFrom`: where a talk with its groom is watched from, while he's talked to */
  update(dt: number, t: number, hero: { x: number; z: number }, groom?: Node, seenFrom?: Vec3 | null): void;
}

/** A form's sections with `between` steps from each to the next, on a smooth line through them. */
function filled(rows: number[][], between: number): number[][] {
  if (between < 2) return rows;
  return rows.slice(1).flatMap((next, k) => {
    const [before, from, after] = [rows[Math.max(0, k - 1)], rows[k], rows[Math.min(rows.length - 1, k + 2)]];
    return Array.from({ length: between }, (_, step) => {
      const t = step / between;
      return from.map((p, i) => {
        const [a, b, c] = [before[i], next[i], after[i]];
        return Math.max(i > 1 ? 0.005 : -Infinity, 0.5 * (2 * p + (b - a) * t + (2 * a - 5 * p + 4 * b - c) * t * t + (3 * p - a - 3 * b + c) * t ** 3));
      });
    });
  }).concat([rows[rows.length - 1]]);
}

/** how far round it looks away while its groom talks (rad) */
const ALOOF = 0.75;

/** One horse, its hooves on the floor and its middle at its root, looking along +z. */
function* buildHorse(coat: keyof typeof COATS, seed: number): Generator<void, Horse> {
  const { coat: hide, dark, sock, muzzle, blaze } = COATS[coat];
  const material = (color: number, roughness = 0.62): LitMaterial => new LitMaterial({ color, roughness });
  const M = { brass: new LitMaterial({ color: 0xd5a75e, metalness: 0.62, roughness: 0.36 }),
    leather: material(0x38211a), inner: material(0x543a33), hide: material(hide), dark: material(dark, 0.8), sock: material(sock), muzzle: material(muzzle, 0.7),
    streak: material(coat === 'grey' ? 0x696369 : coat === 'bay' ? 0x30201d : 0x643a26, 0.86),
    eye: material(0x0c0806, 0.12), white: material(0xe6ddd0) };
  const root = new Node();
  const neck = new Node();
  neck.position.set(0, 1.42, 0.62);
  const head = new Node();
  head.name = 'horse head';
  head.position.set(0, 0.62, 0.46);
  neck.add(head);
  const tail = new Node();
  tail.position.set(0, 1.42, -0.86);
  const ears = [-1, 1].map((side) => {
    const ear = new Node();
    ear.position.set(side * 0.065, 0.089, -0.018);
    head.add(ear);
    return ear;
  });
  const barrel = new Node();
  barrel.name = 'horse barrel';
  root.add(neck, tail, barrel);
  const body = new Sculpt().shareCorners();
  const tube = (points: Vec3[], radii: number[], segments = 24, radial = 16): Geometry => taperTube(points, (t) => {
    const at = clamp(t, 0, 1) * (radii.length - 1);
    const k = Math.min(radii.length - 2, Math.floor(at));
    return radii[k] + (radii[k + 1] - radii[k]) * (at - k);
  }, segments, radial);
  // Cross sections normal to the back or up the neck. Varying depth separately keeps the jaw
  // deep at the throat and the withers high without rounding the breast into a ball.
  function sections(rows: number[][], upright = false, between = 1): Geometry {
    return rowsSurface(filled(rows, between).map(([along, centre, width, depth]) => Array.from({ length: 21 + 8 * (between - 1) }, (_, k) => {
      const a = TAU * k / (20 + 8 * (between - 1));
      const x = (upright ? width : -width) * Math.sin(a), h = centre + depth * Math.cos(a);
      return upright ? V(x, along, h) : V(x, h, along);
    })));
  }
  body.add(sections([
    [-0.93, 1.23, 0.005, 0.01], [-0.89, 1.22, 0.17, 0.21], [-0.77, 1.22, 0.284, 0.324],
    [-0.62, 1.23, 0.328, 0.365], [-0.44, 1.24, 0.31, 0.325], [-0.26, 1.2, 0.312, 0.325],
    [0, 1.17, 0.349, 0.362], [0.25, 1.18, 0.337, 0.393], [0.45, 1.21, 0.31, 0.414],
    [0.63, 1.22, 0.275, 0.371], [0.76, 1.2, 0.2, 0.27], [0.835, 1.21, 0.01, 0.01],
  ], false, 3), M.hide, barrel);
  for (const side of [-1, 1]) {
    body.add(shapes.sphere(0.27, 18, 12).scale(0.62, 1.05, 0.95), M.hide, root, [side * 0.15, 1.12, -0.6]);
    body.add(shapes.sphere(0.23, 18, 12).scale(0.6, 1.15, 0.8), M.hide, root, [side * 0.15, 1.12, 0.52]);
    // (the hind leg's hock behind its hoof, the foreleg straight)
    const hind = side * 0.17, fore = side * 0.155;
    body.add(tube([V(hind, 1.06, -0.62), V(hind, 0.78, -0.55), V(hind, 0.52, -0.78), V(hind, 0.3, -0.74), V(hind, 0.12, -0.71)],
      [0.19, 0.13, 0.066, 0.045, 0.05], 22, 12), M.hide, root);
    body.add(tube([V(fore, 1.05, 0.5), V(fore, 0.78, 0.53), V(fore, 0.5, 0.53), V(fore, 0.3, 0.52), V(fore, 0.12, 0.54)],
      [0.15, 0.09, 0.062, 0.043, 0.05], 22, 12), M.hide, root);
    for (const [x, z] of [[hind, -0.72], [fore, 0.535]]) {
      body.add(sections([[0.07, 0.025, 0.047, 0.05], [0.13, 0.01, 0.048, 0.05],
        [0.18, -0.012, 0.062, 0.067], [0.23, 0, 0.053, 0.056], [0.32, 0, 0.047, 0.049]], true),
        M.sock, root, [x, 0, z]);
      body.add(sections([[0, 0.042, 0.075, 0.093], [0.018, 0.042, 0.076, 0.093],
        [0.09, 0.02, 0.061, 0.064], [0.102, 0.02, 0.046, 0.05]], true), M.muzzle, root, [x, 0, z]);
    }
  }
  yield;
  // --- its neck, crest and mane ---
  body.add(sections([
    [-0.34, -0.1, 0.17, 0.22], [-0.12, -0.026, 0.238, 0.265], [0.08, 0.04, 0.213, 0.25],
    [0.23, 0.127, 0.172, 0.231], [0.39, 0.214, 0.139, 0.194], [0.54, 0.296, 0.112, 0.169],
    [0.65, 0.37, 0.097, 0.125], [0.71, 0.417, 0.057, 0.075], [0.72, 0.425, 0.01, 0.01],
  ], true, 2), M.hide, neck);
  const strand = mulberry(seed);
  // A continuous fall of hair on each side of the crest. Its lower edge
  // follows the neck's widening base, with shorter locks on the off side.
  const fall = new Laid();
  for (const side of [-1, 1]) {
    let prev: number[] = [];
    const wind = V(side, 0.54, -0.69);
    for (let k = 0; k <= 46; k++) {
      const t = k / 46;
      const y = 0.062 + t * 0.62, z = -0.22 + t * 0.48 + t ** 6 * 0.068;
      const long = (side > 0 ? 0.225 : 0.107) * (0.88 + 0.12 * Math.sin(18 * t) + 0.19 * strand())
        * (0.55 + 0.45 * Math.sin(t * Math.PI));
      const comb = 0.007 * Math.sin(3.9 * k), wave = 0.021 * Math.cos(1.48 * k);
      const path: Vec3[] = [];
      const row: number[] = [];
      for (let j = 0; j <= 7; j++) {
        const u = j / 7;
        const drop = u * u * long;
        const wide = (0.222 - t * 0.12 + 0.19 * drop + comb) * side;
        const sweep = Math.sin(u * Math.PI / 2);
        const at = V(wide * sweep, y + 0.035 * (1 - u) - drop,
          z - 0.024 + u * (0.042 + wave) + u ** 2 * (0.06 - t * 0.024));
        path.push(at);
        const n = V(side * sweep, 0.57 * (1 - u) + 0.19 * Math.cos(k * 2.6), -1 + u * 0.93 + 0.18 * Math.sin(k * 2.6)).normalize();
        row.push(fall.corner(at, n, t, u));
        if (k && j) fall.quad(prev[j - 1], prev[j], row[j], row[j - 1], wind);
      }
      if (k % 3 === 1) {
        const wisp = [path[0], path[2], path[4], path[6], path[7].clone().add(V(side * 0.01, -0.025 - strand() * 0.047, -0.012))];
        body.add(taperTube(wisp, u => (k % 2 ? 0.006 : 0.012) * (1 - 0.95 * u ** 2), 8, 5), k % 2 ? M.streak : M.dark, neck);
      }
      prev = row;
    }
  }
  body.add(fall.geometry(), M.dark, neck);
  yield;
  // Poll to lips. The blaze and noseband follow these very rings, even where the face narrows.
  const skull = [[-0.13, 0, 0.01, 0.015], [-0.09, -0.01, 0.091, 0.093], [-0.02, -0.026, 0.12, 0.147],
    [0.055, -0.043, 0.132, 0.167], [0.12, -0.065, 0.123, 0.157], [0.17, -0.08, 0.11, 0.135],
    [0.24, -0.117, 0.094, 0.114], [0.31, -0.17, 0.084, 0.106], [0.375, -0.222, 0.084, 0.1],
    [0.415, -0.255, 0.082, 0.092], [0.46, -0.274, 0.041, 0.05]];
  body.add(sections(skull), M.hide, head);
  if (blaze || coat === 'bay') {
    const widths = blaze ? [0.012, 0.037, 0.031, 0.018, 0.022, 0.011, 0.017, 0.004] : [0.003, 0.022, 0.003];
    body.add(rowsSurface(widths.map((width, k) => {
      const [z, y, w, h] = skull[k + 2];
      return [-1, -0.5, 0, 0.5, 1].map(f => V(f * width, y + h * Math.sqrt(1 - (f * width / w) ** 2) + 0.003, z));
    }).reverse()), M.white, head);
  }
  body.add(shapes.sphere(1, 18, 12).scale(0.097, 0.079, 0.109), M.muzzle, head, [0, -0.266, 0.425], [0.62, 0, 0]);
  body.add(shapes.sphere(1, 14, 9).scale(0.083, 0.042, 0.081), M.muzzle, head, [0, -0.328, 0.398], [0.47, 0, 0]);
  const eyes = new Node();
  head.add(eyes);
  const strap = (points: Vec3[], radius: number, mat = M.leather): void => {
    body.add(shapes.tube(new shapes.CatmullRom3(points), 10, radius, 6), mat, head);
  };
  for (const side of [-1, 1]) {
    const s = side;
    const ear = ears[s < 0 ? 0 : 1];
    body.add(sections([[-0.018, 0, 0.021, 0.016], [0.052, 0, 0.04, 0.027],
      [0.108, 0.008, 0.029, 0.018], [0.165, 0.026, 0.003, 0.004]], true), M.hide, ear);
    body.add(shapes.sphere(1, 10, 7).scale(0.022, 0.059, 0.009), M.inner, ear, [0, 0.078, 0.023], [0.06, 0, 0]);
    body.add(shapes.sphere(1, 14, 9).scale(0.022, 0.023, 0.031), M.eye, eyes, [s * 0.111, 0, 0.127]);
    body.add(shapes.sphere(0.004, 6, 4), M.white, eyes, [s * 0.129, 0.009, 0.137]);
    strap([V(s * 0.12, 0.002, 0.09), V(s * 0.124, 0.024, 0.126), V(s * 0.107, 0.003, 0.163)], 0.009, M.hide);
    body.add(shapes.sphere(1, 10, 8).scale(0.015, 0.019, 0.031), M.eye, head,
      [s * 0.064, -0.263, 0.493], [0.55, -s * 0.46, 0]);
    strap([V(s * 0.074, -0.3, 0.384), V(s * 0.071, -0.327, 0.429), V(s * 0.025, -0.344, 0.477)], 0.004, M.eye);
    strap([V(0, 0.111, -0.067), V(s * 0.109, 0.067, -0.054), V(s * 0.14, -0.053, 0.045),
      V(s * 0.105, -0.146, 0.232), V(s * 0.094, -0.19, 0.326)], 0.011);
    for (const [x, y, z] of [[0.14, -0.053, 0.045], [0.095, -0.19, 0.326]]) {
      body.add(shapes.torus(0.021, 0.005, 6, 14).rotateY(Math.PI / 2), M.brass, head, [s * x, y, z]);
    }
    // Tooled browband, brass rosettes at the temple, a curb ring and downy whiskers.
    strap([V(0, 0.096, 0.137), V(s * 0.073, 0.079, 0.123), V(s * 0.121, 0.032, 0.073),
      V(s * 0.136, -0.039, 0.044)], 0.013);
    for (const [x, y, z] of [[0.027, 0.104, 0.137], [0.076, 0.084, 0.131], [0.111, 0.058, 0.101]]) {
      body.add(shapes.sphere(0.008, 7, 5), M.brass, head, [s * x, y, z]);
    }
    body.add(shapes.torus(0.033, 0.005, 6, 18).rotateY(Math.PI / 2), M.brass, head, [s * 0.094, -0.278, 0.381]);
    strap([V(s * 0.095, -0.19, 0.308), V(s * 0.109, -0.229, 0.337), V(s * 0.091, -0.25, 0.377)], 0.009);
    body.add(shapes.cylinder(0.021, 0.023, 0.009, 12).rotateZ(Math.PI / 2), M.brass, head, [s * 0.147, -0.053, 0.044]);
    body.add(shapes.sphere(0.012, 9, 6), M.streak, head, [s * 0.155, -0.053, 0.044]);
    for (let k = 0; k < 6; k++) {
      const a = k * 0.182;
      body.add(shapes.cone(0.0018, 0.038, 4).rotateX(Math.PI * 0.64).rotateY(s * a), M.white, head,
        [s * (0.022 + k * 0.011), -0.312 + 0.003 * k, 0.512 - 0.006 * k]);
    }
    // The cheek pieces are doubled back through the buckle and studded.
    strap([V(s * 0.143, -0.052, 0.048), V(s * 0.132, -0.093, 0.131),
      V(s * 0.112, -0.14, 0.231), V(s * 0.101, -0.181, 0.317)], 0.006);
    for (const [x, y, z] of [[0.137, -0.092, 0.126], [0.118, -0.14, 0.229]]) {
      body.add(shapes.sphere(0.007, 7, 5), M.brass, head, [s * x, y, z]);
    }
    strap([V(s * 0.136, -0.058, 0.033), V(s * 0.119, -0.163, 0.061), V(0, -0.225, 0.085)], 0.01);
  }
  body.add(sections([[0.303, -0.166, 0.091, 0.114], [0.335, -0.19, 0.091, 0.112]]), M.leather, head);
  for (let k = -4; k <= 4; k++) {
    const a = k * 0.26;
    body.add(shapes.sphere(0.005, 6, 4), M.brass, head, [0.092 * Math.sin(a), -0.177 + 0.113 * Math.cos(a), 0.318]);
  }
  for (let k = -5; k <= 5; k++) {
    const x = k * 0.011;
    body.add(taperTube([V(x, 0.11, -0.033), V(x * 1.3, 0.146, 0.04),
      V(x * 1.2 + 0.016, 0.113, 0.118), V(x + 0.045, 0.056 - strand() * 0.034, 0.18 + strand() * 0.028)],
      (u) => 0.018 * (1 - u ** 2 * 0.96), 7, 6), M.dark, head);
  }
  yield;
  // --- its tail ---
  for (let k = 0; k < 9; k++) {
    const angle = (TAU * k) / 9;
    const x = Math.cos(angle) * 0.035, z = Math.sin(angle) * 0.025;
    body.add(taperTube([V(x * 0.4, 0, 0), V(x, -0.16, -0.1 + z), V(x * 1.7, -0.5, -0.11 + z), V(x * 1.2, -0.86, -0.06 + z)],
      (s) => 0.032 * (1 - s * 0.7), 10, 6), M.dark, tail);
  }
  yield;
  // Wash the coat towards the points and under the belly. Work on merged vertices in
  // their joint's coordinates so the colour stays on the animal when the neck bends.
  const base = new Color(hide), point = new Color(muzzle);
  const built = body.build();
  const hides = built.filter((mesh) => mesh.material === M.hide);
  yield;
  muscled(hides, barrel, neck);
  muscled(hides.filter(mesh => mesh.parent === root), root, neck);
  for (const mesh of built) {
    yield;
    if (mesh.material !== M.hide) continue;
    const { position } = mesh.geometry.attributes;
    const uv = new Float32Array(position.count * 2);
    const rgb = new Float32Array(position.count * 3);
    const p = new Vec3(), colour = new Color();
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      // (on round the breast and over the back from the flank, each side the other's mirror)
      uv[2 * i] = (p.z - Math.abs(p.x)) * 1.39;
      uv[2 * i + 1] = (p.y - Math.abs(p.x) * 0.6) * 1.42;
      const forward = mesh.parent === head;
      const low = mesh.parent === root || mesh.parent === barrel ? clamp((1.23 - p.y) / 0.92, 0, 1) : 0;
      const shade = forward ? clamp((p.z - 0.19) * 3.9, 0, 1) : low * (coat === 'chestnut' ? 0.42 : 0.88);
      const dapple = 3 * (valueNoise3(p.x * 13, p.y * 13, p.z * 13, seed) - 0.5);
      const fleck = forward ? 0 : coat === 'grey' ? dapple : dapple * 0.3;
      // (light along the back and the crest, dark in the hollows of the flank, the elbow and the stifle)
      const hollow = (y: number, z: number, wide: number): number => Math.exp(-((p.y - y) ** 2 + (p.z - z) ** 2) / wide);
      // (the neck's foot takes the shoulder's own light, so there's no edge between them)
      const joined = mesh.parent === neck ? clamp((0.36 - p.y) / 0.3, 0, 1) : 0;
      const ofNeck = 0.14 * Math.cos(6 * p.z) + 0.05 * Math.sin(p.y * 21 + p.z * 9);
      if (joined) p.add(neck.position);
      const ofBody = 0.17 * Math.sin((p.y - 1.17) * 5.5) - 0.08 * Math.cos(8 * p.z)
          - 0.34 * hollow(1.02, -0.34, 0.02) - 0.3 * hollow(0.98, 0.36, 0.016) + 0.16 * hollow(1.3, -0.62, 0.03) + 0.14 * hollow(1.28, 0.5, 0.03);
      const own = mesh.parent === neck ? neck.position : null;
      const muscle = forward ? 0 : own && !joined ? muscleLight(p.x + own.x, p.y + own.y, p.z + own.z) : muscleLight(p.x, p.y, p.z);
      const highlight = (mesh.parent === root || mesh.parent === barrel ? ofBody : mesh.parent === neck ? ofNeck + (ofBody - ofNeck) * joined : 0) + muscle;
      colour.copy(base).lerp(point, shade).multiplyScalar(1.31 + highlight + 0.095 * fleck - low * 0.28);
      rgb[i * 3] = colour.r;
      rgb[i * 3 + 1] = colour.g;
      rgb[i * 3 + 2] = colour.b;
    }
    mesh.geometry.setAttribute('uv', floats(uv, 2));
    mesh.geometry.setAttribute('color', floats(rgb, 3));
  }
  shoulders(hides, barrel, neck);
  M.hide.map = surface(coat);
  M.hide.color.set(0xffffff);
  M.hide.vertexColors = true;

  const rest = seed * 1.7;
  /** its stall's frame, as it's stood in it */
  const stood = { x: 0, z: 0, turn: 0 };
  let turn = 0, nod = 0, attention = 0, relaxed = 0, still = 0, aloof = 0;
  return {
    root, head,
    update(dt, t, hero, groom, seenFrom) {
      Object.assign(stood, { x: root.position.x, z: root.position.z, turn: root.rotation.y });
      const [aside, before] = groom ? fromFrame(stood, groom.position.x, groom.position.z) : [Infinity, Infinity];
      const brushed = groom && groom.userData.action && Math.abs(aside) < 0.4 && before > 0 && before < 2.4;
      const pet = brushed && (groom.userData.action === 'pat' || groom.userData.action === 'bridle');
      const combed = brushed && groom.userData.action === 'groom';
      const eating = brushed && groom.userData.action === 'feed';
      // (let go as its groom turned from it to the hero, it looked round at him too, its head across the groom's face: it
      // looks off to the other side of him till they're done)
      // Tobin now pauses with his hands in place. Keep the nose under the brush
      // or over the oats until he lets go, even if someone starts talking to him.
      const talkedBy = groom && seenFrom && !combed && !eating && Math.abs(aside) < 1.7 && before > 0 && before < 3.2;
      if (!talkedBy) aloof = 0;
      else if (!aloof) aloof = fromFrame(stood, seenFrom.x, seenFrom.z)[0] > aside ? -1 : 1;
      relaxed = damp(relaxed, pet || eating ? 1 : 0, 6, dt);
      still = damp(still, brushed || aloof ? 1 : 0, 8, dt);
      const slow = Math.sin(t * 0.23 + rest) + 0.6 * Math.sin(t * 0.61 + rest * 2);
      const dx = hero.x - root.position.x, dz = hero.z - root.position.z;
      const off = Math.atan2(dx, dz) - root.rotation.y;
      const side = Math.atan2(Math.sin(off), Math.cos(off));
      const near = !aloof && Math.hypot(dx, dz) < 5 && Math.abs(side) < 1.2;
      attention = damp(attention, near ? 1 : 0, 4, dt);
      const blink = Math.max(0, Math.cos(t * (1.28 + seed * 0.024) + rest) - 0.985) / 0.015;
      eyes.scale.y = 1 - 0.96 * blink;
      const looked = brushed ? 0.015 : near ? clamp(side, -0.55, 0.55) : slow * 0.2;
      turn = damp(turn, aloof ? ALOOF * aloof + slow * 0.03 : looked, aloof ? 3.5 : 2, dt);
      const waiting = near ? 0.05 : 0.1 * Math.sin(t * 0.37 + rest);
      const offered = pet ? 0.219 + Math.sin(t * 2.6) * 0.022 : combed ? 0.298 + 0.008 * slow : waiting;
      nod = damp(nod, eating ? 0.31 : offered, combed ? 4 : 2, dt);
      // (a shake of the head now and then)
      const shake = (1 - still) * Math.max(0, Math.sin(t * 0.29 + rest * 3) - 0.965) / 0.035;
      neck.rotation.set(0.12 + nod, turn * 0.6, 0);
      head.rotation.set(0.1 + nod * 0.8, turn * 0.4, Math.sin(t * 16) * 0.13 * shake);
      ears.forEach((ear, k) => {
        const flick = Math.max(0, Math.sin(t * (0.8 + k * 0.23) + rest * (k + 1)) - 0.9) / 0.1;
        ear.rotation.set(-0.12 + (attention * 0.3 * (1 - relaxed) - 0.33 * relaxed) + flick * 0.22, (k ? -1 : 1) * flick * 0.8, (k ? -1 : 1) * (0.31 - attention * 0.15 + flick * 0.19));
      });
      tail.rotation.set(0.1, 0, 0.1 * Math.sin(t * 1.1 + rest) + 0.3 * Math.max(0, Math.sin(t * 0.5 + rest)) * Math.sin(t * 5.2));
      // A slow breath through the barrel, keeping the feet planted at ground level.
      barrel.scale.x = 1 + 0.009 * Math.sin(t * 1.5 + rest);
    },
  };
}

/** how near each other's skin the neck and the shoulders are lit as one (m) */
const BLEND = 0.13;

/** The neck and the body it stands on lit as one skin where they meet: each corner near the other's skin turned towards
 *  the light it has there, half way on the line itself. Each lit as its own, a hard edge ran round the neck's foot. */
function shoulders(hides: readonly Mesh[], root: Node, neck: Node): void {
  const trunk = hides.find((mesh) => mesh.parent === root), crest = hides.find((mesh) => mesh.parent === neck);
  if (!trunk || !crest) return;
  const read = (mesh: Mesh, by: Vec3): { at: Vec3; way: Vec3 }[] => {
    const { position, normal } = mesh.geometry.attributes;
    return Array.from({ length: position.count }, (_, k) => ({
      at: new Vec3().fromBufferAttribute(position, k).add(by), way: new Vec3().fromBufferAttribute(normal, k),
    }));
  };
  const [body, up] = [read(trunk, V(0, 0, 0)), read(crest, neck.position)];
  const near = ({ at: { y, z } }: { at: Vec3 }): boolean => y > 0.95 && y < 1.8 && z > 0.15;
  const blend = (mesh: Mesh, own: typeof body, other: typeof body): void => {
    own.forEach(({ at, way }, k) => {
      if (!near({ at })) return;
      const mixed = way.clone();
      for (const { at: there, way: theirs } of other) {
        const share = 1 - at.distanceTo(there) / BLEND;
        if (share > 0) mixed.addScaledVector(theirs, share * share);
      }
      mixed.normalize();
      mesh.geometry.attributes.normal.setXYZ(k, mixed.x, mixed.y, mixed.z);
    });
  };
  blend(trunk, body, up.filter(near));
  blend(crest, up, body.filter(near));
}

/** The horses in their stalls. */
export function* buildHorses(parent: Node): Generator<void, Horse[]> {
  const horses: Horse[] = [];
  for (const [k, stall] of STALLS.entries()) {
    if (!stall.coat) continue;
    const horse = yield* buildHorse(stall.coat, k + 3);
    horse.root.name = `horse ${stall.name}`;
    const { x, z, turn } = within(PLACES.stable, stall.left, STABLE_DEEP - 1.22);
    horse.root.position.set(x, groundAt(x, z), z);
    horse.root.rotation.y = turn;
    parent.add(horse.root);
    horses.push(horse);
    yield;
  }
  return horses;
}
