// The castle's horses in their stalls (data/castle.ts `STALLS`): each stands with its head out over the half door,
// looking about, shaking its mane, flicking its ears and its tail. Its body stands still, so only its neck, its head and
// its tail are parts of their own.
import { Node, Vec3, type Geometry, LitMaterial } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { PLACES, STALLS } from '../../data/castle';
import { Sculpt, taperTube } from '../../entities/models/shapes';
import { clamp, damp, mulberry, TAU } from '../../util';

const COATS = {
  // sorted
  bay: { coat: 0x6b3a1e, dark: 0x17100c, sock: 0x17100c, muzzle: 0x2b1a12, blaze: false },
  chestnut: { coat: 0x96501f, dark: 0x8a4a1e, sock: 0xd8cbb8, muzzle: 0x7c4527, blaze: true },
  grey: { coat: 0x9a9b9c, dark: 0x5d5f63, sock: 0x6d6e72, muzzle: 0x4a4a4e, blaze: false },
} as const;

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

export interface Horse {
  root: Node;
  update(dt: number, t: number, hero: { x: number; z: number }): void;
}

/** One horse, its hooves on the floor and its middle at its root, looking along +z. */
function buildHorse(coat: keyof typeof COATS, seed: number): Horse {
  const { coat: hide, dark, sock, muzzle, blaze } = COATS[coat];
  const material = (color: number, roughness = 0.62): LitMaterial => new LitMaterial({ color, roughness });
  const M = { hide: material(hide), dark: material(dark, 0.8), sock: material(sock), muzzle: material(muzzle, 0.7),
    eye: material(0x0c0806, 0.12), white: material(0xe6ddd0) };
  const root = new Node();
  const neck = new Node();
  neck.position.set(0, 1.42, 0.62);
  const head = new Node();
  head.position.set(0, 0.62, 0.46);
  neck.add(head);
  const tail = new Node();
  tail.position.set(0, 1.42, -0.86);
  const ears = [-1, 1].map((side) => {
    const ear = new Node();
    ear.position.set(side * 0.062, 0.115, -0.035);
    head.add(ear);
    return ear;
  });
  root.add(neck, tail);
  const body = new Sculpt();
  const tube = (points: Vec3[], radii: number[], segments = 24, radial = 16): Geometry => taperTube(points, (t) => {
    const at = clamp(t, 0, 1) * (radii.length - 1);
    const k = Math.min(radii.length - 2, Math.floor(at));
    return radii[k] + (radii[k + 1] - radii[k]) * (at - k);
  }, segments, radial);
  // --- its barrel, from the croup to the breast ---
  body.add(tube([V(0, 1.2, -0.9), V(0, 1.24, -0.72), V(0, 1.2, -0.3), V(0, 1.15, 0.15), V(0, 1.19, 0.55), V(0, 1.22, 0.76)],
    [0.08, 0.31, 0.33, 0.335, 0.31, 0.12], 34, 20), M.hide, root, [0, 0, 0], [0, 0, 0], [0.92, 1, 1]);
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
      body.add(shapes.cylinder(0.05, 0.052, 0.2, 12), M.sock, root, [x, 0.2, z]);
      body.add(shapes.cylinder(0.055, 0.078, 0.1, 14), M.dark, root, [x, 0.05, z + 0.015]);
    }
  }
  // --- its neck, crest and mane ---
  body.add(tube([V(0, -0.34, -0.16), V(0, -0.02, 0.05), V(0, 0.36, 0.27), V(0, 0.64, 0.42)], [0.27, 0.215, 0.135, 0.095], 24, 16),
    M.hide, neck, [0, 0, 0], [0, 0, 0], [0.72, 1, 1]);
  const strand = mulberry(seed);
  for (let k = 0; k < 26; k++) {
    const t = k / 25;
    const at = V(0, 0.02 + t * 0.7, -0.16 + t * 0.42);
    const down = 0.16 + strand() * 0.09;
    body.add(taperTube([at, V(0.075, at.y - down * 0.35, at.z + 0.01), V(0.125 - t * 0.03, at.y - down, at.z + 0.03 * strand())],
      (s) => 0.028 * (1 - s * 0.75), 6, 6), M.dark, neck);
  }
  // --- its head: long, its cheeks deep, its muzzle dark ---
  body.add(tube([V(0, 0.05, -0.06), V(0, 0.02, 0.06), V(0, -0.1, 0.22), V(0, -0.22, 0.38), V(0, -0.27, 0.46)],
    [0.07, 0.122, 0.1, 0.07, 0.035], 24, 16), M.hide, head, [0, 0, 0], [0, 0, 0], [0.8, 1, 1]);
  body.add(shapes.sphere(0.1, 16, 12).scale(0.72, 1, 1), M.hide, head, [0, -0.05, 0.06]);
  body.add(shapes.sphere(0.073, 16, 12).scale(0.92, 0.95, 1.05), M.muzzle, head, [0, -0.23, 0.4]);
  if (blaze) body.add(shapes.sphere(0.03, 12, 10).scale(0.75, 4.4, 0.5), M.white, head, [0, -0.005, 0.245], [-0.9, 0, 0]);
  for (const side of [-1, 1]) {
    body.add(shapes.sphere(0.021, 12, 10), M.eye, head, [side * 0.082, 0.015, 0.085]);
    body.add(shapes.sphere(0.013, 8, 6), M.eye, head, [side * 0.037, -0.22, 0.462]);
    body.add(shapes.cone(0.03, 0.12, 8).scale(1, 1, 0.55), M.hide, ears[side < 0 ? 0 : 1], [0, 0.05, 0], [0.1, 0, side * -0.12]);
  }
  for (let k = 0; k < 7; k++) {
    body.add(taperTube([V((k - 3) * 0.012, 0.12, -0.02), V((k - 3) * 0.016, 0.115, 0.07), V((k - 3) * 0.014, 0.0, 0.155)],
      (s) => 0.017 * (1 - s * 0.8), 6, 6), M.dark, head);
  }
  // (its halter)
  body.add(shapes.torus(0.083, 0.008, 6, 20), M.dark, head, [0, -0.13, 0.26], [0.75, 0, 0], [0.84, 1.03, 1]);
  body.add(shapes.torus(0.112, 0.008, 6, 20), M.dark, head, [0, 0.005, 0.015], [0.2, 0, 0], [0.82, 1.12, 1]);
  // --- its tail ---
  for (let k = 0; k < 9; k++) {
    const angle = (TAU * k) / 9;
    const x = Math.cos(angle) * 0.035, z = Math.sin(angle) * 0.025;
    body.add(taperTube([V(x * 0.4, 0, 0), V(x, -0.16, -0.1 + z), V(x * 1.7, -0.5, -0.11 + z), V(x * 1.2, -0.86, -0.06 + z)],
      (s) => 0.032 * (1 - s * 0.7), 10, 6), M.dark, tail);
  }
  body.build();

  const rest = seed * 1.7;
  let turn = 0, nod = 0;
  return {
    root,
    update(dt, t, hero) {
      const slow = Math.sin(t * 0.23 + rest) + 0.6 * Math.sin(t * 0.61 + rest * 2);
      const dx = hero.x - root.position.x, dz = hero.z - root.position.z;
      const off = Math.atan2(dx, dz) - root.rotation.y;
      const side = Math.atan2(Math.sin(off), Math.cos(off));
      const near = Math.hypot(dx, dz) < 5 && Math.abs(side) < 1.2;
      turn = damp(turn, near ? clamp(side, -0.55, 0.55) : slow * 0.2, 2, dt);
      nod = damp(nod, near ? 0.05 : 0.1 * Math.sin(t * 0.37 + rest), 2, dt);
      // (a shake of the head now and then)
      const shake = Math.max(0, Math.sin(t * 0.29 + rest * 3) - 0.965) / 0.035;
      neck.rotation.set(0.12 + nod, turn * 0.6, 0);
      head.rotation.set(0.1 + nod * 0.8, turn * 0.4, Math.sin(t * 16) * 0.13 * shake);
      ears.forEach((ear, k) => {
        const flick = Math.max(0, Math.sin(t * (0.8 + k * 0.23) + rest * (k + 1)) - 0.9) / 0.1;
        ear.rotation.set(near ? 0.18 : -0.12, (k ? -1 : 1) * flick * 0.8, (k ? -1 : 1) * 0.12);
      });
      tail.rotation.set(0.1, 0, 0.1 * Math.sin(t * 1.1 + rest) + 0.3 * Math.max(0, Math.sin(t * 0.5 + rest)) * Math.sin(t * 5.2));
      root.scale.y = 1 + 0.004 * Math.sin(t * 1.5 + rest);
    },
  };
}

/** The horses in their stalls. */
export function buildHorses(parent: Node): Horse[] {
  return STALLS.flatMap((stall, k) => {
    if (!stall.coat) return [];
    const horse = buildHorse(stall.coat, k + 3);
    horse.root.name = `horse ${stall.name}`;
    horse.root.position.set(PLACES.stable[0] + 1.5, 0, stall.z);
    horse.root.rotation.y = -Math.PI / 2;
    parent.add(horse.root);
    return [horse];
  });
}
