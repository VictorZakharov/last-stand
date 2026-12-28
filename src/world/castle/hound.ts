// Barley, the Marshal's old hound, who minds her seat till she's back (data/castleKeep.ts): he lies before the dais with
// his chin on his paws, breathing, his ears and the end of his tail stirring in his sleep; as the hero comes near he lifts
// his head to look who it is, and his tail beats the floor.
import { fur, pbrMaterialMaps } from '../../core/textures';
import { KEEP_PLACES } from '../../data/castleKeep';
import { LitMaterial, Node, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { Sculpt } from '../../entities/models/shapes';
import type { Obstacle } from '../../types';
import { clamp, damp, lerp } from '../../util';
import { bedOf, bodyOf, COAT, headOf, overBack, tinted, tube, type Tint } from './houndShape';
import type { CastleMats } from './mats';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** how near he's looked up at from (m) */
const NOTICED = 3.6;

export interface Hound { root: Node; update(dt: number, t: number, hero: { x: number; z: number }): void }

/** Him on his blanket, lying at his root and looking along +z. */
export function* buildHound(parent: Node, mats: CastleMats, obstacles: Obstacle[]): Generator<void, Hound> {
  const material = (color: number, roughness: number): LitMaterial => new LitMaterial({ color, roughness });
  const M = {
    coat: new LitMaterial({ ...pbrMaterialMaps(fur(), [5, 7], 0.7), map: null, color: 0xffffff, vertexColors: true, roughness: 0.95 }),
    dark: material(0x1c1310, 0.42), wet: material(0x3b2416, 0.2), collar: material(0x27466e, 0.85), brass: material(0xc09852, 0.45),
    glint: material(0xf2eee4, 0.5),
  };
  const place = new Node();
  place.name = 'Barley';
  place.position.set(KEEP_PLACES.hound[0], 0, KEEP_PLACES.hound[1]);
  place.rotation.y = -0.45;
  parent.add(place);
  yield;
  bedOf(place, mats);
  yield;
  const root = new Node();
  root.position.y = 0.024;
  place.add(root);
  const trunk = new Node(), neck = new Node(), head = new Node(), tail = new Node(), tip = new Node();
  neck.position.set(0, 0.25, 0.36);
  head.position.set(0, 0.06, 0.24);
  head.scale.setScalar(1.16);
  tail.position.set(0.04, 0.12, -0.52);
  tip.position.set(0.17, -0.09, -0.13);
  root.add(trunk, neck, tail);
  neck.add(head);
  tail.add(tip);
  const ears = [-1, 1].map((side) => {
    const ear = new Node();
    ear.position.set(side * 0.066, 0.062, -0.012);
    head.add(ear);
    return ear;
  });
  const eyes = new Node();
  head.add(eyes);
  eyes.position.y = 0.034;
  const sculpt = new Sculpt().shareCorners();
  const coated = (part: Geometry, tint: Tint, on: Node): void => { sculpt.add(tinted(part, tint), M.coat, on); };
  yield* bodyOf(coated, sculpt, M.dark, trunk);
  yield;
  // --- his neck, its loose skin in a fold under the collar ---
  // (its root sunk between his shoulders, in the saddle's brown there)
  coated(tube([V(0, -0.13, -0.19), V(0, -0.065, -0.09), V(0, 0.0, 0.07), V(0, 0.056, 0.23)], [0.07, 0.135, 0.117, 0.088], 22, 24),
    (at) => overBack(-0.06)(at).lerp(COAT.saddle, 0.8 * clamp((0.05 - at.z) * 9, 0, 1) * clamp((at.y + 0.08) * 12, 0, 1)), neck);
  coated(shapes.sphere(1, 16, 11).scale(0.07, 0.05, 0.12).rotateX(-0.35).translate(0, -0.075, 0.12), () => COAT.belly, neck);
  sculpt.add(shapes.torus(0.108, 0.0145, 8, 30), M.collar, neck, [0, 0.024, 0.12], [-0.35, 0, 0]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const a = 0.42 + i * 0.52;
      sculpt.add(shapes.sphere(0.0085, 8, 6), M.brass, neck, [side * 0.121 * Math.sin(a), 0.024 + 0.115 * Math.cos(a), 0.12 - 0.041 * Math.cos(a)]);
    }
  }
  sculpt.add(shapes.torus(0.018, 0.004, 6, 14), M.brass, neck, [0, -0.1, 0.165]);
  sculpt.add(shapes.cylinder(0.024, 0.024, 0.006, 16).rotateX(Math.PI / 2), M.brass, neck, [0, -0.126, 0.17]);
  yield;
  yield* headOf(coated, sculpt, M, head, eyes, ears);
  yield;
  // (his tail brought round on the blanket, white at its end)
  coated(tube([V(0, 0.01, 0.03), V(0.05, -0.045, -0.09), V(0.17, -0.09, -0.13)], [0.045, 0.031, 0.024], 14, 12), () => COAT.back, tail);
  coated(tube([V(0, 0, 0), V(0.11, 0, -0.005), V(0.185, 0, 0.09), V(0.2, 0.004, 0.2)], [0.024, 0.021, 0.017, 0.005], 16, 10),
    (at) => COAT.back.clone().lerp(COAT.white, clamp((at.z - 0.07) * 14, 0, 1)), tip);
  yield* sculpt.buildSteps();
  obstacles.push({ x: place.position.x, z: place.position.z, r: 0.42, h: 0.45 });

  let up = 0, turn = 0;
  return {
    root,
    update(dt, t, hero) {
      const dx = hero.x - place.position.x, dz = hero.z - place.position.z;
      const near = Math.hypot(dx, dz) < NOTICED;
      const off = Math.atan2(dx, dz) - place.rotation.y;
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
        // (lying, they spread on the blanket either side of his cheeks)
        ear.rotation.set(-0.1 * up, 0, (k ? 1 : -1) * (lerp(0.62, 0.16, up) + 0.4 * twitch));
      });
      const wag = up * Math.sin(t * 8.5);
      tail.rotation.set(0.12 * up, 0.35 * wag, 0);
      tip.rotation.set(0, 0.3 * wag + 0.05 * Math.sin(t * 0.8), 0);
    },
  };
}
