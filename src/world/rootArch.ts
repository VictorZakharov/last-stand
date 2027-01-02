// The village face of the Thornwood's root arch. The branches carry openwork lanterns, with a climbing
// vine below each and the forest's glowcaps in the grass. All local to the gate, +z towards the road.
import {
  CatmullRom3, Color, DoubleSide, floats, Geometry, LitMaterial, mergeGeometries, Mesh, Node, Vec2, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { seeThrough } from '../core/seeThrough';
import { taperTube } from '../entities/models/shapes';
import { mulberry, TAU } from '../util';

/** A folded blade from its stalk to its tip, with a pale midrib. */
function blade(): Geometry {
  const leaf = shapes.plane(1, 1, 2, 4);
  const p = leaf.attributes.position;
  const c = new Color(0x8bbc38), tint = floats(p.count * 3, 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), t = p.getY(i) + 0.5;
    const width = 0.01 + 0.52 * Math.sin(Math.PI * t);
    p.setXYZ(i, x * width, t, 0.32 * t * t + Math.abs(x) * width * 0.35);
    const k = (0.35 + t) * (x === 0 ? 1.45 : 0.74);
    tint.setXYZ(i, c.r * k, c.g * k, c.b * k);
  }
  leaf.setAttribute('color', tint);
  leaf.computeVertexNormals();
  return leaf;
}

export function dressRootArch(grove: Node, out: number): (day: number, night: number) => void {
  const g = new Node();
  g.position.z = -out;
  grove.add(g);
  const rng = mulberry(831);
  // One batch of coloured surfaces and one for each glow. No lights or extra maps.
  const surface = seeThrough(new LitMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.83 }), 'prop');
  const amber = seeThrough(new LitMaterial({ color: 0xe58d32, emissive: 0xffa339, emissiveIntensity: 0 }), 'prop');
  const glow = seeThrough(new LitMaterial({ color: 0x0c2a24, emissive: 0x2affc8, emissiveIntensity: 0 }), 'prop');
  const bronze = 0xa2783d, twig = 0x80512e;
  const leaf = blade();

  function add(geo: Geometry, finish: number | LitMaterial, at: Vec3): Mesh {
    if (typeof finish === 'number' && !geo.attributes.color) {
      const c = new Color(finish);
      const p = geo.attributes.position, tint = floats(p.count * 3, 3);
      for (let i = 0; i < p.count; i++) tint.setXYZ(i, c.r, c.g, c.b);
      geo.setAttribute('color', tint);
    }
    const mesh = new Mesh(geo, typeof finish === 'number' ? surface : finish);
    mesh.position.copy(at);
    mesh.castShadow = mesh.receiveShadow = mesh.material === surface;
    g.add(mesh);
    return mesh;
  }

  // Only the rolled rim, gills and freckles glow. A luminous dome lost its shape in daylight.
  const gills = shapes.lathe([new Vec2(0, 0), new Vec2(0.86, -0.09), new Vec2(1, 0), new Vec2(0.95, 0.1)], 10);
  const freckles = Array.from({ length: 5 }, (_, i) => shapes.sphere(i % 2 ? 0.075 : 0.12, 5, 3)
    .scale(1, 0.56, 1).rotateZ(-0.5).translate(0.57, 0.42, 0).rotateY(i * TAU / 5));
  const luminous = mergeGeometries([gills, ...freckles]);
  const dome = shapes.lathe([new Vec2(0.95, 0.1), new Vec2(0.76, 0.32), new Vec2(0.41, 0.52), new Vec2(0, 0.59)], 10);
  for (const s of [-1, 1]) {
    const point = (x: number, y: number, z: number) => new Vec3(s * x, y, z);
    // A leafy shoot climbs in and out of the bark, ending in a crook clear of the portal.
    const high = s < 0 ? 3.64 : 3.38;
    const shoot = [
      point(3.28, 0.1, 0.51), point(3.06, 0.87, 0.79), point(2.42, 1.53, 0.6),
      point(2.26, 2.06, 0.47), point(2.63, 2.67, 0.5), point(2.94, high - 0.29, 0.53),
      point(3.4, high, 0.71), point(3.86, high - 0.05, 0.89), point(3.97, high - 0.27, 0.9),
      point(3.79, high - 0.38, 0.9), point(3.68, high - 0.24, 0.9), point(3.8, high - 0.18, 0.9),
    ];
    add(taperTube(shoot, t => 0.078 - 0.055 * t, 48, 6), twig, new Vec3());
    const vine = new CatmullRom3(shoot);
    for (let i = 0; i < 32; i++) {
      const at = vine.getPointAt(0.06 + (i + rng() * 0.4) * 0.024);
      const size = 0.24 + rng() * 0.28;
      const sprig = add(leaf, surface, at);
      sprig.scale.setScalar(size);
      sprig.rotation.set(0.26 + rng() * 0.6, rng() - 0.5, (i % 2 ? 1 : -1) * (0.72 + rng() * 1.18));
    }

    // The ribs follow the glass, meeting at the neck and the pointed drop below.
    const centre = point(3.79, high - 0.95, 0.9);
    const profile = [[0.01, -0.36], [0.15, -0.2], [0.21, -0.04], [0.19, 0.12], [0.07, 0.26]];
    add(shapes.lathe(profile.map(([r, y]) => new Vec2(r, y)), 12), amber, centre);
    for (let k = 0; k < 6; k++) {
      const a = k * TAU / 6;
      const rib = profile.map(([r, y]) => new Vec3(Math.sin(a) * r, y, Math.cos(a) * r));
      add(shapes.tube(new CatmullRom3(rib), 8, 0.019, 4), bronze, centre);
    }
    add(shapes.cylinder(0.019, 0.028, 0.26, 6), bronze, point(3.79, high - 0.49, 0.9));
    add(shapes.cylinder(0.04, 0.2, 0.16, 8), bronze, point(3.79, high - 0.69, 0.9));
    add(shapes.sphere(0.063, 7, 4), bronze, point(3.79, high - 1.3, 0.9));

    // A loose cluster at the foot of each trunk, and a smaller one beside the stones.
    for (const [x, z, h] of [[2.85, 1.23, s < 0 ? 0.88 : 0.69], [3.76, s < 0 ? 3.55 : 2.64, 0.54]]) {
      for (const [dx, dz, scale] of [[0, 0, 1], [-0.35, 0.18, 0.7], [0.25, 0.23, 0.54]]) {
        const top = h * scale, r = 0.39 * top;
        const stem = add(shapes.cylinder(r * 0.15, r * 0.26, top + 0.06, 6), 0xe1cda1, point(x + dx, top / 2, z + dz));
        const tilt = (rng() - 0.5) * 0.4;
        stem.rotation.z = tilt;
        const tip = new Vec3(-Math.sin(tilt), Math.cos(tilt), 0).multiplyScalar(top / 2).add(stem.position);
        for (const part of [add(dome, 0x47c9b5, tip), add(luminous, glow, tip)]) {
          part.scale.setScalar(r);
          part.rotation.z = tilt;
        }
      }
    }
  }
  return (_day, night) => {
    amber.emissiveIntensity = 0.84 * night;
    glow.emissiveIntensity = 0.55 * night;
  };
}
