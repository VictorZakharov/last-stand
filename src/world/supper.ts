import { HOUSES } from '../data/houses';
import type { Home } from '../data/neighbours';
import { LitMaterial, Node, Vec3, mergeGeometries } from '../engine/api/index.ts';
import { sphere, torus } from '../engine/api/shapes/index.ts';
import { part } from '../entities/models/rig';
import { lathe } from '../entities/models/shapes';
import { current, HANDLE, SOUP_X, SOUP_Y, spoonPath, stirring } from './stew';

/** Same turned spoon in the bowl and in either cook's grip. Keep it in
 * metres even when the child takes over from the adult. */
export function ladle(parent: Node) {
  const wood = new LitMaterial({ color: 0x95522a, roughness: 0.46 });
  const handle = part(lathe([[0, -0.167], [0.006, -0.166], [0.009, -0.13], [0.009, 0.049],
    [0.012, 0.064], [0.012, 0.077], [0.008, 0.082], [0, 0.083]], 12), wood, parent);
  const bowl = lathe([[0, -0.011], [0.014, -0.009], [0.022, 0], [0.024, 0.004], [0.023, 0.007],
    [0.02, 0.004], [0.013, -0.003], [0, -0.006]], 18).scale(1, 1, 1.79).rotateX(Math.PI / 2);
  part(bowl, wood, handle, 0, -HANDLE, 0);
  const rings = [0.056, 0.066].map(y => torus(0.0112, 0.0013, 5, 14).rotateX(Math.PI / 2).translate(0, y, 0));
  part(mergeGeometries(rings), new LitMaterial({ color: 0x502d1b }), handle);
  return handle;
}

/** One set of ingredients per room. The spoon in the hand takes the place
 * of the one at rest on the lip, including when the room first loads. */
export function supper(group: Node, home?: Home) {
  const root = new Node();
  group.add(root);
  if (home) {
    const side = home === 'apiary' || home === 'pottery' ? 1 : -1;
    root.position.set(-side * (HOUSES[home].half[0] - 0.968), 0, side * SOUP_X);
    root.rotation.y = -side * Math.PI / 2;
  }
  const parked = ladle(root);
  const path = spoonPath(0, 12, false);
  parked.rotation.x = path.pitch;
  parked.position.set(path.x, path.y, path.z).addScaledVector(
    new Vec3(0, 1, 0).applyQuaternion(parked.quaternion), HANDLE);
  const float = new Node();
  float.position.y = SOUP_Y;
  root.add(float);
  // Keep the spoon lane clear. Pieces ride the slower outer current.
  const garnish = (colour: number, count: number, offset: number, width: number) => {
    const bits = [];
    for (let i = 0; i < count; i++) {
      const a = offset + 2 * Math.PI * i / count + 0.14 * Math.sin(i * 43);
      const r = 0.106 + 0.012 * Math.cos(i * 17 + offset);
      bits.push(sphere(1, 8, 5).scale(width, 0.004, width * 0.62).rotateY(a * 1.8)
        .translate(r * Math.sin(a), -0.0007, r * Math.cos(a)));
    }
    part(mergeGeometries(bits), new LitMaterial({ color: colour, roughness: 0.42 }), float);
  };
  garnish(0x64813b, 11, 0.12, 0.009);
  garnish(0xd46821, 7, 0.43, 0.011);
  garnish(0xf8cb78, 13, 0.67, 0.005);
  const wake = part(torus(0.029, 0.0015, 5, 22, 4.08).rotateX(Math.PI / 2),
    new LitMaterial({ color: 0xf4b562, roughness: 0.23 }), root);
  function update(t?: number, duration = 12) {
    parked.visible = t === undefined;
    float.rotation.y = current(t ?? 0, duration);
    wake.visible = false;
    if (t === undefined) return;
    const { strength, across, away } = stirring(t, duration);
    if (strength < 0.005) return;
    wake.visible = true;
    wake.position.set(across * 0.052, SOUP_Y - 0.0016 + strength * 0.0014, -0.026 + away * 0.029);
    wake.rotation.y = Math.atan2(across, away);
    wake.scale.set(0.84, 1, 1.12);
  }
  update();
  return { root, update };
}
