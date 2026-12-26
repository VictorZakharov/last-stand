// Barley, the Marshal's old hound, who minds her seat till she's back (data/castleKeep.ts): he lies before the dais with
// his chin on his paws, breathing, his ears and the end of his tail stirring in his sleep; as the hero comes near he lifts
// his head to look who it is, and his tail beats the floor.
import { LitMaterial, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { KEEP_PLACES } from '../../data/castleKeep';
import type { Obstacle } from '../../types';
import { Sculpt, taperTube } from '../../entities/models/shapes';
import { clamp, damp, lerp } from '../../util';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const COAT = { back: 0x8a6438, belly: 0xb8935e, grey: 0xb9ab98, dark: 0x2a1d14 };
/** how near he's looked up at from (m) */
const NOTICED = 3.6;

export interface Hound { root: Node; update(dt: number, t: number, hero: { x: number; z: number }): void }

/** Him, lying on the floor at his root and looking along +z. */
export function buildHound(parent: Node, obstacles: Obstacle[]): Hound {
  const material = (color: number, roughness = 0.88): LitMaterial => new LitMaterial({ color, roughness });
  const M = { back: material(COAT.back), belly: material(COAT.belly), grey: material(COAT.grey), dark: material(COAT.dark, 0.5),
    collar: material(0x27466e), brass: material(0xc09852, 0.4) };
  const root = new Node();
  root.name = 'Barley';
  root.position.set(KEEP_PLACES.hound[0], 0, KEEP_PLACES.hound[1]);
  root.rotation.y = -0.45;
  parent.add(root);
  const trunk = new Node(), neck = new Node(), head = new Node(), tail = new Node(), tip = new Node();
  neck.position.set(0, 0.25, 0.36);
  head.position.set(0, 0.06, 0.24);
  tail.position.set(0.04, 0.12, -0.5);
  tip.position.set(0.15, -0.045, -0.24);
  root.add(trunk, neck, tail);
  neck.add(head);
  tail.add(tip);
  const ears = [-1, 1].map((side) => {
    const ear = new Node();
    ear.position.set(side * 0.062, 0.05, -0.01);
    head.add(ear);
    return ear;
  });
  const sculpt = new Sculpt().shareCorners();
  const eyes = new Node();
  head.add(eyes);
  eyes.position.y = 0.032;
  const tube = (points: Vec3[], radii: number[], segments = 18, radial = 12) => taperTube(points, (t) => {
    const at = clamp(t, 0, 1) * (radii.length - 1);
    const k = Math.min(radii.length - 2, Math.floor(at));
    return lerp(radii[k], radii[k + 1], at - k);
  }, segments, radial);
  // --- his trunk, settled on the floor, his hips rolled a little to one side ---
  sculpt.add(tube([V(0.02, 0.15, -0.52), V(0.02, 0.17, -0.36), V(0, 0.17, -0.08), V(0, 0.2, 0.2), V(0, 0.23, 0.4)],
    [0.06, 0.155, 0.15, 0.17, 0.1], 26, 18), M.back, trunk);
  sculpt.add(shapes.sphere(0.13, 16, 12).scale(0.95, 0.6, 1.7), M.belly, trunk, [0, 0.085, 0.02]);
  for (const side of [-1, 1]) {
    // (the hind legs folded under him, the forelegs out before him)
    sculpt.add(shapes.sphere(0.13, 16, 12).scale(0.6, 0.95, 1.2), M.back, trunk, [side * 0.13, 0.13, -0.34], [0.3, 0, 0]);
    sculpt.add(tube([V(side * 0.17, 0.08, -0.36), V(side * 0.19, 0.045, -0.22), V(side * 0.18, 0.035, -0.06)], [0.055, 0.04, 0.036], 10, 10),
      M.belly, trunk);
    sculpt.add(shapes.sphere(0.1, 14, 10).scale(0.62, 1.1, 0.9), M.back, trunk, [side * 0.12, 0.16, 0.28]);
    sculpt.add(tube([V(side * 0.125, 0.09, 0.25), V(side * 0.12, 0.045, 0.4), V(side * 0.1, 0.036, 0.6)], [0.052, 0.04, 0.036], 12, 10),
      M.belly, trunk);
    sculpt.add(shapes.sphere(0.045, 12, 8).scale(1, 0.72, 1.35), M.grey, trunk, [side * 0.1, 0.034, 0.64]);
    for (let toe = -1; toe <= 1; toe++) {
      sculpt.add(shapes.sphere(0.018, 8, 6).scale(0.82, 1, 1.35), M.grey, trunk,
        [side * 0.1 + toe * 0.023, 0.022, 0.69 - Math.abs(toe) * 0.006]);
    }
  }
  // --- his neck and his head, grey about the muzzle ---
  sculpt.add(tube([V(0, -0.05, -0.08), V(0, 0.0, 0.08), V(0, 0.05, 0.22)], [0.13, 0.1, 0.075], 12, 14), M.back, neck);
  sculpt.add(shapes.torus(0.093, 0.014, 6, 20), M.collar, neck, [0, 0.022, 0.12], [-0.35, 0, 0]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const a = 0.48 + i * 0.52;
      sculpt.add(shapes.sphere(0.008, 7, 5), M.brass, neck,
        [side * 0.106 * Math.sin(a), 0.022 + 0.1 * Math.cos(a), 0.12 - 0.036 * Math.cos(a)]);
    }
  }
  sculpt.add(shapes.torus(0.018, 0.004, 5, 10), M.brass, neck, [0, -0.085, 0.15]);
  sculpt.add(shapes.cylinder(0.024, 0.024, 0.006, 10).rotateX(Math.PI / 2), M.brass, neck, [0, -0.11, 0.154]);
  sculpt.add(shapes.sphere(0.087, 18, 14).scale(0.9, 0.86, 1.1), M.back, head, [0, 0.012, 0.03]);
  sculpt.add(tube([V(0, -0.005, 0.07), V(0, -0.022, 0.15), V(0, -0.03, 0.225)], [0.062, 0.045, 0.034], 10, 12), M.grey, head);
  sculpt.add(shapes.sphere(0.019, 10, 8).scale(1.1, 0.8, 0.8), M.dark, head, [0, -0.012, 0.255]);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      sculpt.add(shapes.sphere(0.003, 5, 3), M.dark, head, [side * (0.039 + k * 0.005), -0.04 + k * 0.006, 0.239 - 0.007 * k]);
    }
    sculpt.add(shapes.sphere(0.014, 10, 8), M.dark, eyes, [side * 0.042, 0, 0.103]);
    sculpt.add(shapes.sphere(0.003, 6, 4), M.grey, eyes, [side * 0.046, 0.005, 0.115]);
    sculpt.add(shapes.sphere(0.034, 10, 7).scale(0.76, 0.85, 1.4), M.grey, head, [side * 0.019, -0.039, 0.206]);
    sculpt.add(shapes.sphere(0.02, 10, 6).scale(1, 0.45, 0.8), M.grey, head, [side * 0.042, 0.049, 0.097]);
    sculpt.add(shapes.sphere(0.06, 12, 8).scale(0.3, 1.25, 0.75), M.back, ears[side < 0 ? 0 : 1], [side * 0.022, -0.055, 0]);
  }
  sculpt.add(tube([V(0, 0, 0), V(0.05, -0.05, -0.12), V(0.15, -0.045, -0.24)], [0.034, 0.028, 0.02], 10, 8), M.back, tail);
  sculpt.add(tube([V(0, 0, 0), V(0.1, 0, -0.06), V(0.2, 0.0, -0.03)], [0.02, 0.016, 0.006], 8, 8), M.grey, tip);
  sculpt.build();
  obstacles.push({ x: root.position.x, z: root.position.z, r: 0.42, h: 0.45 });

  let up = 0, turn = 0;
  return {
    root,
    update(dt, t, hero) {
      const dx = hero.x - root.position.x, dz = hero.z - root.position.z;
      const near = Math.hypot(dx, dz) < NOTICED;
      const off = Math.atan2(dx, dz) - root.rotation.y;
      up = damp(up, near ? 1 : 0, 2.4, dt);
      turn = damp(turn, near ? clamp(Math.atan2(Math.sin(off), Math.cos(off)), -1.1, 1.1) : 0.12, 2.4, dt);
      const blink = clamp((Math.sin(t * 1.18) - 0.981) * 54, 0, 1);
      eyes.scale.y = 0.1 + up * 0.9 * (1 - blink);
      const breath = Math.sin(t * 1.5);
      const sniff = up * 0.045 * Math.sin(13 * t) * Math.max(0, Math.sin(t * 1.38)) ** 3;
      trunk.scale.set(1 + 0.014 * breath, 1 + 0.02 * breath, 1);
      // (his chin on his paws, or his head up)
      neck.rotation.set(lerp(0.63, -0.42, up), turn * 0.55, 0);
      head.rotation.set(lerp(-0.59, 0.3, up) + sniff, turn * 0.45, 0.16 * up * Math.max(0, Math.sin(t * 0.6)));
      ears.forEach((ear, k) => {
        const twitch = Math.max(0, Math.sin(t * (0.5 + k * 0.17) + k * 2) - 0.96) / 0.04;
        ear.rotation.set(-0.1 * up, 0, (k ? 1 : -1) * (0.1 + 0.4 * twitch + 0.12 * up));
      });
      const wag = up * Math.sin(t * 8.5);
      tail.rotation.set(0.12 * up, 0.35 * wag, 0);
      tip.rotation.set(0, 0.3 * wag + 0.05 * Math.sin(t * 0.8), 0);
    },
  };
}
