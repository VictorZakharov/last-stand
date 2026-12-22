// The Hollow Colossus's body (a boss variant of the Cinder Brute, on its rig and moving as it does): pale stone split by
// violet cracks, forged pauldrons, a harness and a belt of chains, a crystal crown, crystals erupting from its back and a
// ring of shards orbiting it.
import { Color, LitMaterial, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { createKit } from '../../core/materials';
import { cracks, grunge, pbrMaterialMaps } from '../../core/textures';
import { mulberry } from '../../util';
import { joint } from './rig';
import type { BruteRig } from './sculpts/brute/rig';
import { Sculpt, horn, limb, organic, taperTube } from './shapes';

const C = { skin: 0x44444e, crack: 0x9a40ff, crackI: 2.2, horn: 0xcfc6b0, metal: 0x4a4a58, crystal: 0xb070ff };
const V = (x: number, y: number, z: number) => new Vec3(x, y, z);

export interface ColossusBody { heat: LitMaterial; crystal: LitMaterial; orbitRing: Node; orbiters: Node[] }

export function colossusBody(kit: ReturnType<typeof createKit>, { j, jaw, chains }: BruteRig): ColossusBody {
  const g = pbrMaterialMaps(grunge(), 2, 1);
  const skin = kit.std({
    color: C.skin, roughness: 0.82, map: g.map, normalMap: g.normalMap, normalScale: new Vec2(2.2, 2.2),
    emissive: new Color(C.crack), emissiveMap: cracks(8), emissiveIntensity: C.crackI,
  });
  const rock = kit.std({ color: C.skin, roughness: 0.9, map: g.map, normalMap: g.normalMap, normalScale: new Vec2(2.5, 2.5), flatShading: true });
  const horny = kit.std({ color: C.horn, roughness: 0.45, metalness: 0.1, normalMap: g.normalMap });
  const iron = kit.std({ color: C.metal, metalness: 0.85, roughness: 0.5, roughnessMap: g.roughnessMap, normalMap: g.normalMap, normalScale: new Vec2(0.8, 0.8) });
  const rivet = kit.std({ color: 0x8a7a60, metalness: 1, roughness: 0.35 });
  const leather = kit.std({ color: 0x2a1c14, roughness: 0.75, normalMap: g.normalMap });
  const heat = kit.glow(C.crack, 4);
  const eye = kit.glow(C.crack, 8);
  const P = j.P, S = new Sculpt('brute-colossus').glow(heat).glow(eye);
  const r = mulberry(9);
  const lim = (len: number, r0: number, r1: number, b = 0, at = 0.35) => organic(limb(len, r0, r1, b, at, 14), r0 * 0.14, 9, len * 10);
  const boulder = (sx: number, sy: number, sz: number, seed: number) => organic(shapes.icosahedron(1, 2), 0.18, 1.6, seed).scale(sx, sy, sz);
  const rivets = (parent: Node, pts: [number, number, number][]) => { for (const p of pts) S.add(shapes.sphere(0.014, 6, 4), rivet, parent, p); };

  // --- legs: pillars of stone, iron knee guards, broad clawed feet
  // thighs and upper arms run on past the knee and elbow and follow the lower limb there, so the joint bends smoothly
  S.skinPair(lim(P.thighL + 0.07, 0.14, 0.11, 0.3, 0.28), skin, j.thighL, j.kneeL, j.thighR, j.kneeR, P.thighL - 0.14, P.thighL);
  S.pair(lim(P.shinL, 0.11, 0.09, 0.35, 0.25), skin, j.kneeL, j.kneeR);
  S.pair(shapes.sphere(0.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), iron, j.kneeL, j.kneeR, [0, 0.0, 0.05], [Math.PI / 2, 0, 0], [1, 0.7, 1]);
  S.pair(boulder(0.1, 0.06, 0.16, 4), rock, j.ankleL, j.ankleR, [0, -0.04, 0.06]);
  for (const x of [-0.06, 0, 0.06]) S.pair(horn(0.07, 0.022, 0.8, V(1, 0, 0), V(0, -0.2, 1)), horny, j.ankleL, j.ankleR, [x, -0.05, 0.18]);

  // --- hips: a belt of chains and a forged loin plate with a skull boss
  S.add(boulder(0.26, 0.13, 0.2, 5), skin, j.hips, [0, 0.03, 0]);
  S.add(shapes.cylinder(0.29, 0.31, 0.1, 18), leather, j.spine, [0, 0.0, 0]);
  S.add(shapes.cylinder(0.2, 0.23, 0.32, 10, 1, true, -0.9, 1.8).translate(0, -0.16, 0), iron, j.hips, [0, 0.02, 0.0], [0.12, 0, 0]);
  S.add(shapes.cylinder(0.2, 0.23, 0.28, 10, 1, true, -0.9, 1.8).translate(0, -0.14, 0), iron, j.hips, [0, 0.02, 0.0], [-0.12, Math.PI, 0]);
  S.add(organic(shapes.sphere(1, 12, 10), 0.08, 5, 6), horny, j.spine, [0, 0.0, 0.3], [0, 0, 0], [0.07, 0.075, 0.05]);
  S.pair(shapes.sphere(0.018, 8, 6), heat, j.spine, null, [0.025, 0.01, 0.345]);
  for (let i = 0; i < 7; i++) {
    const a = -1.4 + i * 0.47;
    S.add(shapes.torus(0.025, 0.008, 5, 10), iron, j.spine, [Math.sin(a) * 0.31, -0.05 - (i % 2) * 0.04, Math.cos(a) * 0.31], [0, a, i % 2 ? Math.PI / 2 : 0], [1, 1.4, 1]);
  }

  // --- torso: a barrel chest of plates of stone, split over a molten heart; crags along the back
  S.add(boulder(0.3, 0.26, 0.24, 7), skin, j.spine, [0, 0.2, 0]);
  S.add(boulder(0.44, 0.26, 0.3, 8), skin, j.chest, [0, 0.12, -0.04]);
  S.pair(boulder(0.2, 0.14, 0.12, 9), skin, j.chest, null, [0.16, 0.12, 0.2]);
  S.add(shapes.sphere(0.075, 16, 12), heat, j.chest, [0, 0.12, 0.26]);
  S.add(organic(shapes.torus(0.085, 0.035, 8, 14), 0.012, 30, 16), rock, j.chest, [0, 0.12, 0.27]);
  S.add(boulder(0.24, 0.16, 0.14, 10), skin, j.chest, [0, 0.42, -0.16]);
  for (let i = 0; i < 7; i++) {
    const x = (r() - 0.5) * 0.4, y = 0.2 + r() * 0.35;
    S.add(organic(shapes.cone(0.07 + r() * 0.04, 0.25 + r() * 0.2, 6, 2), 0.02, 12, i), rock, j.chest, [x, y, -0.26 - r() * 0.04], [-1.1 - r() * 0.4, r(), x * 1.5]);
  }
  // a harness across the chest, with an iron ring over the heart
  S.add(taperTube([V(0.36, 0.42, -0.1), V(0.2, 0.36, 0.2), V(0, 0.22, 0.29), V(-0.22, 0.02, 0.24), V(-0.3, -0.08, 0.05)], () => 0.028, 16, 6), leather, j.chest);
  S.add(shapes.torus(0.06, 0.016, 6, 16), iron, j.chest, [0, 0.22, 0.3], [0.1, 0, 0]);

  // --- head: low between the shoulders; heavy brow, burning eyes, tusks, ridged horns
  S.add(boulder(0.15, 0.14, 0.15, 11), skin, j.head, [0, 0.07, 0.05]);
  S.add(boulder(0.16, 0.05, 0.08, 12), rock, j.head, [0, 0.13, 0.15], [0.3, 0, 0]);
  S.pair(shapes.sphere(0.024, 10, 8), eye, j.head, null, [0.055, 0.095, 0.195], [0, 0, 0], [1.3, 0.7, 0.8]);
  S.add(boulder(0.12, 0.05, 0.12, 13), skin, jaw, [0, -0.03, 0.08]);
  S.add(shapes.sphere(1, 10, 6), heat, jaw, [0, 0.0, 0.13], [0, 0, 0], [0.07, 0.015, 0.05]);
  S.pair(horn(0.16, 0.024, 1.4, V(1, 0, 0), V(0.15, 1, 0.3)), horny, jaw, null, [0.075, -0.01, 0.16]);
  S.pair(horn(0.42, 0.05, 1.9, V(0, 0, -1), V(1, 0.35, 0.15), 6), horny, j.head, null, [0.13, 0.12, 0.02]);

  // --- shoulders: forged pauldrons in three lames, spiked on the left; a crag of rock on the right
  for (let i = 0; i < 3; i++) {
    const s = 1 - i * 0.12;
    S.add(shapes.sphere(0.2 * s, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), iron, j.shoulderL, [0.02 + i * 0.03, 0.06 - i * 0.07, 0], [0, 0, -0.45 - i * 0.2]);
  }
  rivets(j.shoulderL, [[0.1, 0.17, 0.1], [0.1, 0.17, -0.1], [0.18, 0.08, 0.12], [0.18, 0.08, -0.12]]);
  for (let i = 0; i < 3; i++) S.add(horn(0.26 - i * 0.05, 0.035, -0.4, V(0, 0, 1), V(0.6, 1, (i - 1) * 0.4)), horny, j.shoulderL, [0.06, 0.16, (i - 1) * 0.08]);
  S.add(boulder(0.2, 0.17, 0.2, 14), rock, j.shoulderR, [-0.04, 0.08, 0]);
  for (let i = 0; i < 3; i++) S.add(organic(shapes.cone(0.06, 0.26 - i * 0.05, 5, 2), 0.02, 12, 20 + i), rock, j.shoulderR, [-0.06 - i * 0.03, 0.2, (i - 1) * 0.07], [(i - 1) * 0.3, 0, 0.4 + i * 0.15]);

  // --- arms: forearms bigger than the upper arm, fists like boulders with iron knuckles, shackles
  S.skinPair(lim(P.upperL + 0.08, 0.13, 0.1, 0.35, 0.3), skin, j.shoulderL, j.elbowL, j.shoulderR, j.elbowR, P.upperL - 0.16, P.upperL);
  S.pair(lim(P.foreL, 0.13, 0.12, 0.4, 0.3), skin, j.elbowL, j.elbowR);
  S.pair(shapes.cylinder(0.135, 0.14, 0.12, 14), iron, j.elbowL, j.elbowR, [0, -P.foreL + 0.08, 0]);
  S.pair(shapes.torus(0.14, 0.02, 6, 16).rotateX(Math.PI / 2), rivet, j.elbowL, j.elbowR, [0, -P.foreL + 0.08, 0]);
  S.pair(boulder(0.17, 0.16, 0.16, 15), skin, j.handL, j.handR, [0, -0.1, 0.02]);
  for (let i = 0; i < 4; i++) S.pair(shapes.cone(0.03, 0.1, 5), iron, j.handL, j.handR, [(i - 1.5) * 0.07, -0.2, 0.12], [1.2, 0, 0]);
  for (const list of chains) list.forEach((link, i) => {
    S.add(shapes.torus(0.03, 0.01, 5, 10), iron, link, [0, -0.038, 0], [0, i % 2 ? Math.PI / 2 : 0, 0], [0.8, 1.4, 1]);
  });

  // --- the Colossus: a crystal crown, crystals erupting from its back, a ring of orbiting shards
  const orbiters: Node[] = [];
  const crystal = kit.phys({ color: C.crystal, emissive: C.crystal, emissiveIntensity: 2.2, roughness: 0.1, clearcoat: 1, flatShading: true });
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI - Math.PI / 2;
    S.add(shapes.octahedron(0.05, 0).scale(0.6, i === 3 ? 4.2 : 3 - Math.abs(i - 3) * 0.3, 0.6), crystal, j.head, [Math.sin(a) * 0.15, 0.2, Math.cos(a) * 0.06 + 0.02], [0, 0, -Math.sin(a) * 0.5]);
  }
  for (let i = 0; i < 11; i++) {
    S.add(shapes.octahedron(0.08, 0).scale(0.6, 2.2 + r() * 2.3, 0.6), crystal, j.chest, [(r() - 0.5) * 0.55, 0.15 + r() * 0.4, -0.25], [-0.5 - r() * 0.8, r() * 3, (r() - 0.5) * 0.8]);
  }
  S.pair(shapes.octahedron(0.07, 0).scale(0.6, 3, 0.6), crystal, j.shoulderL, j.shoulderR, [0.05, 0.25, -0.05], [0, 0, -0.3]);
  const ring = joint(j.root, 0, 1.4, 0);
  for (let i = 0; i < 6; i++) {
    const o = joint(ring);
    o.rotation.y = (i / 6) * Math.PI * 2;
    const shard = joint(o, 0.95, 0, 0);
    S.add(shapes.octahedron(0.09, 0).scale(0.6, 1.8, 0.6), crystal, shard);
    orbiters.push(shard);
  }
  S.glow(crystal);
  S.build();
  return { heat, crystal, orbitRing: ring, orbiters };
}
